
const Booking = require("../models/booking");
const Flight = require("../models/flight");
const mongoose = require("mongoose");
const crypto = require("crypto");

// ======================================
// GENERATE UNIQUE PNR
// ======================================
const generatePNR = () => {
  return "FL" + crypto.randomBytes(4).toString("hex").toUpperCase();
};

// ======================================
// 1. CREATE BOOKING
// ======================================
const createBooking = async (req, res) => {
  let session;

  try {
    const { flightId, passengers } = req.body;

    if (
      !flightId ||
      !mongoose.Types.ObjectId.isValid(flightId) ||
      !Array.isArray(passengers) ||
      passengers.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid Flight ID and passenger details are required"
      });
    }

    for (const passenger of passengers) {
      if (
        typeof passenger.name !== "string" ||
        !passenger.name.trim() ||
        !Number.isInteger(Number(passenger.age)) ||
        Number(passenger.age) < 1 ||
        !["Male", "Female", "Other"].includes(passenger.gender) ||
        typeof passenger.seatNumber !== "string" ||
        !passenger.seatNumber.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid passenger details"
        });
      }
    }

    const seats = passengers.map(passenger =>
      passenger.seatNumber.trim().toUpperCase()
    );

    if (new Set(seats).size !== seats.length) {
      return res.status(400).json({
        success: false,
        message: "Duplicate seat numbers are not allowed"
      });
    }

    session = await mongoose.startSession();

    let createdBooking;

    await session.withTransaction(async () => {
      const flight = await Flight.findOne({
        _id: flightId,
        status: "scheduled"
      }).session(session);

      if (!flight) {
        throw new Error("Flight not found or unavailable");
      }

      if (flight.seats.length !== flight.totalSeats) {
        throw new Error("Flight seat inventory is not ready");
      }

      for (const seatNumber of seats) {
        const seat = flight.seats.find(
          s => s.seatNumber.toUpperCase() === seatNumber
        );

        if (!seat) {
          throw new Error(`Invalid seat number: ${seatNumber}`);
        }

        if (seat.status !== "available") {
          throw new Error(`Seat ${seatNumber} is already booked`);
        }
      }

      if (flight.availableSeats < passengers.length) {
        throw new Error("Not enough seats available");
      }

      // Reserve selected seats
      flight.seats.forEach(seat => {
        if (seats.includes(seat.seatNumber.toUpperCase())) {
          seat.status = "booked";
        }
      });

      flight.availableSeats = flight.seats.filter(
        seat => seat.status === "available"
      ).length;

      await flight.save({ session });

      const totalAmount = flight.price * passengers.length;

      const bookingData = {
        pnr: generatePNR(),
        user: req.user._id,
        flight: flight._id,

        passengers: passengers.map((passenger, index) => ({
          name: passenger.name.trim(),
          age: Number(passenger.age),
          gender: passenger.gender,
          seatNumber: seats[index]
        })),

        totalAmount,

        // Payment is not completed yet
        paymentStatus: "pending",
        bookingStatus: "pending"
      };

      const bookings = await Booking.create(
        [bookingData],
        { session }
      );

      createdBooking = bookings[0];
    });

    return res.status(201).json({
      success: true,
      message: "Booking created. Please complete payment to confirm your ticket.",
      booking: createdBooking
    });

  } catch (error) {
    console.error("Booking Error:", error);

    const clientErrors = [
      "Flight not found or unavailable",
      "Flight seat inventory is not ready",
      "Not enough seats available"
    ];

    const isClientError =
      clientErrors.includes(error.message) ||
      error.message.startsWith("Seat ") ||
      error.message.startsWith("Invalid seat");

    return res.status(isClientError ? 409 : 500).json({
      success: false,
      message: isClientError
        ? error.message
        : "Unable to create booking"
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

// ======================================
// 2. GET MY BOOKINGS
// ======================================
const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({
      user: req.user._id
    })
      .populate("flight")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings
    });

  } catch (error) {
    console.error("Get Bookings Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch bookings"
    });
  }
};

// ======================================
// 3. CANCEL UNPAID BOOKING
// ======================================
const cancelBooking = async (req, res) => {
  let session;

  try {
    const { bookingId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    session = await mongoose.startSession();

    let cancelledBooking;

    await session.withTransaction(async () => {
      const booking = await Booking.findOne({
        _id: bookingId,
        user: req.user._id
      }).session(session);

      if (!booking) {
        throw new Error("Booking not found");
      }

      if (booking.bookingStatus === "cancelled") {
        throw new Error("Booking is already cancelled");
      }

      // Do not cancel paid bookings without a refund workflow
      if (booking.paymentStatus === "paid") {
        throw new Error(
          "This booking is already paid. Refund processing is required for cancellation."
        );
      }

      const flight = await Flight.findById(
        booking.flight
      ).session(session);

      if (!flight) {
        throw new Error("Flight not found");
      }

      const bookedSeats = booking.passengers.map(passenger =>
        passenger.seatNumber.trim().toUpperCase()
      );

      for (const seatNumber of bookedSeats) {
        const seat = flight.seats.find(
          s => s.seatNumber.toUpperCase() === seatNumber
        );

        if (!seat || seat.status !== "booked") {
          throw new Error(
            `Seat inventory mismatch for ${seatNumber}`
          );
        }
      }

      // Release reserved seats
      flight.seats.forEach(seat => {
        if (bookedSeats.includes(seat.seatNumber.toUpperCase())) {
          seat.status = "available";
        }
      });

      flight.availableSeats = flight.seats.filter(
        seat => seat.status === "available"
      ).length;

      booking.bookingStatus = "cancelled";

      await flight.save({ session });
      await booking.save({ session });

      cancelledBooking = booking;
    });

    return res.status(200).json({
      success: true,
      message: "Unpaid booking cancelled and seats released successfully",
      pnr: cancelledBooking.pnr,
      bookingStatus: cancelledBooking.bookingStatus
    });

  } catch (error) {
    console.error("Cancel Booking Error:", error);

    const statusCode =
      error.message === "Booking not found" ? 404 :
      error.message === "Booking is already cancelled" ? 400 :
      error.message.startsWith("Seat inventory mismatch") ? 409 :
      error.message === "Flight not found" ? 404 :
      error.message.startsWith("This booking is already paid") ? 400 : 500;

    return res.status(statusCode).json({
      success: false,
      message: error.message
    });

  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

// ======================================
// EXPORT CONTROLLERS
// ======================================
module.exports = {
  createBooking,
  getMyBookings,
  cancelBooking
};
