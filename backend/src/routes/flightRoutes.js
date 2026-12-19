
const express = require("express");
const router = express.Router();

const {
  addFlight,
  searchFlights,
  getAvailableSeats,
  generateSeats,
  syncSeatInventory
} = require("../controllers/flightController");

const protect = require("../middleware/authMiddleware");

router.post("/add", addFlight);
router.get("/search", searchFlights);
router.get("/:flightId/seats", getAvailableSeats);
router.post("/:flightId/generate-seats", protect, generateSeats);
router.post("/:flightId/sync-seats", protect, syncSeatInventory);

module.exports = router;
