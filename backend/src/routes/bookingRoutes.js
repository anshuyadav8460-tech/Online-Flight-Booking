
const express = require("express");
const router = express.Router();

const {
  createBooking,
  getMyBookings,
  cancelBooking
} = require("../controllers/bookingController");

const protect = require("../middleware/authMiddleware");

router.post("/", protect, createBooking);
router.get("/my-bookings", protect, getMyBookings);
router.patch("/cancel/:bookingId", protect, cancelBooking);

module.exports = router;
