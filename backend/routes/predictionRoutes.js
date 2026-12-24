
const express = require("express");
const router = express.Router();

const {
    createPrediction,
    getMyPredictions,
    getLeaderboard
} = require("../controllers/predictionController");

const { protect } = require("../middleware/authMiddleware");

// Old API: Submit prediction
router.post("/", protect, createPrediction);

// Old API: Get logged-in user's predictions
router.get("/my", protect, getMyPredictions);

// Old API: Get leaderboard
router.get("/leaderboard", protect, getLeaderboard);

module.exports = router;


