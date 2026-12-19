
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    pnr: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    flight: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Flight",
      required: true
    },

    passengers: [
      {
        name: {
          type: String,
          required: true,
          trim: true
        },

        age: {
          type: Number,
          required: true,
          min: 1
        },

        gender: {
          type: String,
          enum: ["Male", "Female", "Other"],
          required: true
        },

        seatNumber: {
          type: String,
          required: true,
          uppercase: true,
          trim: true
        }
      }
    ],

    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending"
    },

    razorpayOrderId: {
      type: String,
      default: null
    },

    bookingStatus: {
      type: String,
      enum: ["pending", "confirmed", "cancelled"],
      default: "pending"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Booking", bookingSchema);
