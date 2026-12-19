
const Flight = require("../models/flight");
const Booking = require("../models/booking");

// ======================================
// 1. ADD NEW FLIGHT
// ======================================
const addFlight = async (req, res) => {
  try {
    const {
      airline,
      flightNumber,
      source,
      destination,
      departureTime,
      arrivalTime,
      price,
      totalSeats,
      availableSeats,
      duration
    } = req.body;

    if (
      !airline ||
      !flightNumber ||
      !source ||
      !destination ||
      !departureTime ||
      !arrivalTime ||
      price == null ||
      totalSeats == null ||
      availableSeats == null ||
      duration == null
    ) {
      return res.status(400).json({
        success: false,
        message: "All flight details are required"
      });
    }

    const flight = await Flight.create({
      airline,
      flightNumber,
      source,
      destination,
      departureTime,
      arrivalTime,
      price,
      totalSeats,
      availableSeats,
      duration
    });

    return res.status(201).json({
      success: true,
      message: "Flight added successfully",
      flight
    });

  } catch (error) {
    console.error("Add Flight Error:", error);

    return res.status(error.code === 11000 ? 409 : 400).json({
      success: false,
      message: error.code === 11000
        ? "Flight number already exists"
        : error.message
    });
  }
};

// ======================================
// 2. SEARCH FLIGHTS
// ======================================
const searchFlights = async (req, res) => {
  try {
    const { source, destination, date } = req.query;

    if (!source || !destination || !date) {
      return res.status(400).json({
        success: false,
        message: "Source, destination and date are required"
      });
    }

    const startDate = new Date(`${date}T00:00:00.000Z`);
    const endDate = new Date(`${date}T23:59:59.999Z`);

    if (
      Number.isNaN(startDate.getTime()) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      startDate.toISOString().slice(0, 10) !== date
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid date. Use YYYY-MM-DD"
      });
    }

    const flights = await Flight.find({
      source: { $regex: `^${source.trim()}$`, $options: "i" },
      destination: {
        $regex: `^${destination.trim()}$`,
        $options: "i"
      },
      departureTime: {
        $gte: startDate,
        $lte: endDate
      },
      availableSeats: { $gt: 0 },
      status: "scheduled"
    }).sort({ price: 1 });

    return res.status(200).json({
      success: true,
      count: flights.length,
      flights
    });

  } catch (error) {
    console.error("Flight Search Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search flights"
    });
  }
};

// ======================================
// 3. GET AVAILABLE SEATS
// ======================================
const getAvailableSeats = async (req, res) => {
  try {
    const { flightId } = req.params;

    const flight = await Flight.findById(flightId);

    if (!flight) {
      return res.status(404).json({
        success: false,
        message: "Flight not found"
      });
    }

    const bookings = await Booking.find({
      flight: flightId,
      bookingStatus: "confirmed"
    }).select("passengers.seatNumber");

    const bookedSeats = bookings.flatMap(booking =>
      booking.passengers.map(passenger =>
        passenger.seatNumber.trim().toUpperCase()
      )
    );

    return res.status(200).json({
      success: true,
      flightNumber: flight.flightNumber,
      totalSeats: flight.totalSeats,
      availableSeats: flight.availableSeats,
      bookedSeats,
      message: "Seat details fetched successfully"
    });

  } catch (error) {
    console.error("Seat Fetch Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch seat details"
    });
  }
};

// ======================================
// 4. GENERATE FLIGHT SEATS
// ======================================
const generateSeats = async (req, res) => {
  try {
    const { flightId } = req.params;

    const flight = await Flight.findById(flightId);

    if (!flight) {
      return res.status(404).json({
        success: false,
        message: "Flight not found"
      });
    }

    if (flight.seats.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Seats are already generated for this flight"
      });
    }

    const seats = [];
    const rows = Math.ceil(flight.totalSeats / 6);
    const columns = ["A", "B", "C", "D", "E", "F"];

    for (let row = 1; row <= rows; row++) {
      for (const column of columns) {
        if (seats.length < flight.totalSeats) {
          seats.push({
            seatNumber: `${row}${column}`,
            status: "available"
          });
        }
      }
    }

    flight.seats = seats;
    flight.availableSeats = seats.length;

    await flight.save();

    return res.status(200).json({
      success: true,
      message: "Flight seats generated successfully",
      totalSeats: flight.seats.length,
      seats: flight.seats
    });

  } catch (error) {
    console.error("Generate Seats Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to generate seats"
    });
  }
};

// ======================================
// 5. SYNCHRONIZE SEAT INVENTORY
// ======================================
const syncSeatInventory = async (req, res) => {
  try {
    const { flightId } = req.params;

    const flight = await Flight.findById(flightId);

    if (!flight) {
      return res.status(404).json({
        success: false,
        message: "Flight not found"
      });
    }

    if (flight.seats.length !== flight.totalSeats) {
      return res.status(400).json({
        success: false,
        message: "Generate all flight seats before synchronization"
      });
    }

    const bookings = await Booking.find({
      flight: flightId,
      bookingStatus: "confirmed"
    }).select("pnr passengers.seatNumber");

    const bookedSeatNumbers = bookings.flatMap(booking =>
      booking.passengers.map(passenger =>
        passenger.seatNumber.trim().toUpperCase()
      )
    );

    if (new Set(bookedSeatNumbers).size !== bookedSeatNumbers.length) {
      return res.status(409).json({
        success: false,
        message: "Duplicate seat found in confirmed bookings"
      });
    }

    const inventorySeats = new Set(
      flight.seats.map(seat => seat.seatNumber.toUpperCase())
    );

    const invalidSeats = bookedSeatNumbers.filter(
      seat => !inventorySeats.has(seat)
    );

    if (invalidSeats.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Some booked seats are missing from inventory",
        invalidSeats
      });
    }

    const bookedSet = new Set(bookedSeatNumbers);

    flight.seats.forEach(seat => {
      seat.status = bookedSet.has(
        seat.seatNumber.toUpperCase()
      ) ? "booked" : "available";
    });

    flight.availableSeats = flight.seats.filter(
      seat => seat.status === "available"
    ).length;

    await flight.save();

    return res.status(200).json({
      success: true,
      message: "Seat inventory synchronized successfully",
      flightNumber: flight.flightNumber,
      totalSeats: flight.totalSeats,
      availableSeats: flight.availableSeats,
      bookedSeats: bookedSeatNumbers.length
    });

  } catch (error) {
    console.error("Seat Sync Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to synchronize seat inventory"
    });
  }
};

// ======================================
// EXPORT ALL FLIGHT CONTROLLERS
// ======================================
module.exports = {
  addFlight,
  searchFlights,
  getAvailableSeats,
  generateSeats,
  syncSeatInventory
};
