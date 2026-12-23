
const express = require("express");
const router = express.Router();

const {
    getCommentary,
    askMatchAI
} = require("../controllers/matchAIController");

const { protect } = require("../middleware/authMiddleware");

// Get AI match commentary
router.get("/commentary/:matchId", protect, getCommentary);

// Ask AI a match-related question
router.post("/ask", protect, askMatchAI);

module.exports = router;
