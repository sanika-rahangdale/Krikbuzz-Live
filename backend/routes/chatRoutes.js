
const express = require("express");
const router = express.Router();

const {
    createChatMessage,
    getChatMessages
} = require("../controllers/chatController");

const { protect } = require("../middleware/authMiddleware");

// Debug imported functions
console.log("Chat route check:", {
    protect: typeof protect,
    createChatMessage: typeof createChatMessage,
    getChatMessages: typeof getChatMessages
});

// Send chat message
router.post("/", protect, createChatMessage);

// Get chat history
router.get("/:matchId", protect, getChatMessages);

module.exports = router;


