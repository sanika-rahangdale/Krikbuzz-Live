
const express = require("express");
const router = express.Router();

const {
    getMatches,
    getMatchById,
    simulateMatch
} = require("../controllers/matchController");

const {
    createPrediction,
    getLeaderboard
} = require("../controllers/predictionController");

const {
    protect,
    adminOnly
} = require("../middleware/authMiddleware");

// Get all matches
router.get("/", getMatches);

// Submit prediction for a match
router.post("/:id/predictions", protect, createPrediction);

// Get match leaderboard
router.get("/:id/leaderboard", protect, getLeaderboard);

// Admin-only manual simulation
router.post("/:id/simulate", protect, adminOnly, simulateMatch);

// Get one match by ID
router.get("/:id", getMatchById);

module.exports = router;


