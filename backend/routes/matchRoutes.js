
const express = require("express");
const router = express.Router();

const {
    getMatches,
    getMatchById,
    simulateMatch
} = require("../controllers/matchController");

const {
    protect,
    adminOnly
} = require("../middleware/authMiddleware");

// Get all matches
router.get("/", getMatches);

// Admin-only manual simulation
router.post("/:id/simulate", protect, adminOnly, simulateMatch);

// Get one match by ID
router.get("/:id", getMatchById);

module.exports = router;

