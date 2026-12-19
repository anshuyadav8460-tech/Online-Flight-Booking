
const Razorpay = require("razorpay");
const Booking = require("../models/booking");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const PDFDocument = require("pdfkit");

// ======================================
// RAZORPAY INSTANCE
// ======================================
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

// ======================================
// EMAIL TRANSPORTER
// ======================================
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// ======================================
// GENERATE PDF TICKET
// ======================================
function generateTicketPDF(booking) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 45 });
      const buffers = [];

      doc.on("data", buffer => buffers.push(buffer));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", reject);

      const flight = booking.flight || {};

      doc.fontSize(24)
        .fillColor("#2563eb")
        .text("FLIGHT TICKET", { align: "center" });

      doc.moveDown();
      doc.fontSize(12).fillColor("#222");

      doc.text(`PNR: ${booking.pnr}`);
      doc.text(`Airline: ${flight.airline || "N/A"}`);
      doc.text(`Flight Number: ${flight.flightNumber || "N/A"}`);
      doc.text(`From: ${flight.source || "N/A"}`);
      doc.text(`To: ${flight.destination || "N/A"}`);

      doc.text(
        `Departure: ${
          flight.departureTime
            ? new Date(flight.departureTime).toLocaleString()
            : "N/A"
        }`
      );

      doc.text(
        `Arrival: ${
          flight.arrivalTime
            ? new Date(flight.arrivalTime).toLocaleString()
            : "N/A"
        }`
      );

      doc.moveDown();
      doc.fontSize(16).fillColor("#2563eb")
        .text("Passenger Details");

      doc.moveDown(0.5);
      doc.fontSize(11).fillColor("#222");

      (booking.passengers || []).forEach((passenger, index) => {
        doc.text(
          `${index + 1}. ${passenger.name} | Age: ${passenger.age} | Gender: ${passenger.gender} | Seat: ${passenger.seatNumber}`
        );
      });

      doc.moveDown();
      doc.fontSize(12).fillColor("green")
        .text("Payment Status: PAID");

      doc.text("Booking Status: CONFIRMED");
      doc.text(`Total Amount: INR ${booking.totalAmount}`);

      doc.moveDown(2);
      doc.fontSize(10).fillColor("#555")
        .text("Thank you for booking with us!", {
          align: "center"
        });

      doc.end();

    } catch (error) {
      reject(error);
    }
  });
}

// ======================================
// SEND TICKET EMAIL
// ======================================
async function sendTicketEmail(booking) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    throw new Error("Email credentials are not configured");
  }

  const user = booking.user;

  if (!user || !user.email) {
    throw new Error("Registered user email not found");
  }

  const pdfBuffer = await generateTicketPDF(booking);

  await transporter.sendMail({
    from: `"Flight Booking" <${process.env.EMAIL_USER}>`,
    to: user.email,
    subject: `Flight Booking Confirmed - ${booking.pnr}`,
    text: `
Hello ${user.name || "Passenger"},

Your flight booking has been confirmed successfully.

PNR: ${booking.pnr}
Airline: ${booking.flight?.airline || "N/A"}
Flight: ${booking.flight?.flightNumber || "N/A"}
From: ${booking.flight?.source || "N/A"}
To: ${booking.flight?.destination || "N/A"}
Total Amount: INR ${booking.totalAmount}

Your flight ticket is attached as a PDF.

Thank you for booking with us!
    `,
    attachments: [
      {
        filename: `Flight-Ticket-${booking.pnr}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf"
      }
    ]
  });

  return true;
}

// ======================================
// 1. CREATE PAYMENT ORDER
// ======================================
const createOrder = async (req, res) => {
  try {
    const { bookingId } = req.body;

    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: "Booking ID is required"
      });
    }

    if (
      !process.env.RAZORPAY_KEY_ID ||
      !process.env.RAZORPAY_KEY_SECRET
    ) {
      return res.status(500).json({
        success: false,
        message: "Razorpay credentials are not configured"
      });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      user: req.user._id
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    if (booking.bookingStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This booking has been cancelled"
      });
    }

    if (booking.paymentStatus === "paid") {
      return res.status(400).json({
        success: false,
        message: "Booking is already paid"
      });
    }

    if (booking.bookingStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Booking is not awaiting payment"
      });
    }

    const amount = Math.round(
      Number(booking.totalAmount) * 100
    );

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking amount"
      });
    }

    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: booking.pnr
    });

    booking.razorpayOrderId = order.id;
    await booking.save();

    return res.status(201).json({
      success: true,
      message: "Payment order created successfully",
      order
    });

  } catch (error) {
    console.error("Create Order Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create payment order"
    });
  }
};

// ======================================
// 2. VERIFY PAYMENT + SEND EMAIL
// ======================================
const verifyPayment = async (req, res) => {
  try {
    const {
      bookingId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;

    if (
      !bookingId ||
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        message: "All payment details are required"
      });
    }

    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Razorpay secret is not configured"
      });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      user: req.user._id
    }).populate("user", "name email")
      .populate("flight");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    if (booking.bookingStatus === "cancelled") {
      return res.status(400).json({
        success: false,
        message: "This booking has been cancelled"
      });
    }

    if (booking.paymentStatus === "paid") {
      return res.status(200).json({
        success: true,
        message: "Payment was already verified",
        booking,
        emailSent: false
      });
    }

    if (booking.bookingStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Booking is not awaiting payment"
      });
    }

    if (booking.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({
        success: false,
        message: "Invalid Razorpay order ID"
      });
    }

    // Verify signature
    const generatedSignature = crypto
      .createHmac(
        "sha256",
        process.env.RAZORPAY_KEY_SECRET
      )
      .update(
        razorpay_order_id + "|" + razorpay_payment_id
      )
      .digest("hex");

    const generatedBuffer = Buffer.from(
      generatedSignature,
      "hex"
    );

    const receivedBuffer = Buffer.from(
      razorpay_signature,
      "hex"
    );

    if (
      generatedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(
        generatedBuffer,
        receivedBuffer
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment signature verification failed"
      });
    }

    // Fetch actual payment
    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    const expectedAmount = Math.round(
      Number(booking.totalAmount) * 100
    );

    if (
      payment.order_id !== razorpay_order_id ||
      payment.amount !== expectedAmount ||
      payment.currency !== "INR"
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment details do not match booking"
      });
    }

    if (payment.status !== "captured") {
      return res.status(400).json({
        success: false,
        message: "Payment has not been captured yet"
      });
    }

    // Confirm booking
    booking.paymentStatus = "paid";
    booking.bookingStatus = "confirmed";

    await booking.save();

    // Send confirmation email separately
    let emailSent = false;

    try {
      await sendTicketEmail(booking);
      emailSent = true;
      console.log("Ticket email sent to:", booking.user.email);
    } catch (emailError) {
      console.error("Ticket Email Error:", emailError.message);
    }

    return res.status(200).json({
      success: true,
      message: "Payment verified and booking confirmed successfully.",
      emailSent,
      booking
    });

  } catch (error) {
    console.error("Verify Payment Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify payment"
    });
  }
};

// ======================================
// EXPORT CONTROLLERS
// ======================================
module.exports = {
  createOrder,
  verifyPayment
};
