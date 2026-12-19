
const mongoose = require("mongoose");

// Individual seat schema
const seatSchema = new mongoose.Schema(
  {
    seatNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true
    },
    status: {
      type: String,
      enum: ["available", "booked"],
      default: "available"
    }
  },
  { _id: false }
);

// Flight schema
const flightSchema = new mongoose.Schema(
  {
    airline: {
      type: String,
      required: true,
      trim: true
    },

    flightNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    source: {
      type: String,
      required: true,
      trim: true
    },

    destination: {
      type: String,
      required: true,
      trim: true
    },

    departureTime: {
      type: Date,
      required: true
    },

    arrivalTime: {
      type: Date,
      required: true
    },

    price: {
      type: Number,
      required: true,
      min: 0
    },

    totalSeats: {
      type: Number,
      required: true,
      min: 1
    },

    availableSeats: {
      type: Number,
      required: true,
      min: 0
    },

    seats: {
      type: [seatSchema],
      default: []
    },

    duration: {
      type: Number,
      required: true,
      min: 1
    },

    status: {
      type: String,
      enum: ["scheduled", "cancelled", "completed"],
      default: "scheduled"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Flight", flightSchema);
