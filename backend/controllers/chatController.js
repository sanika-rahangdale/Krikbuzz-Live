

const ChatMessage = require("../models/ChatMessage");
const Match = require("../models/Match");
const mongoose = require("mongoose");

const {
    broadcastChatMessage
} = require("../config/websocket");

const moderateChatMessage = require("../services/chatModeration");
const checkChatRateLimit = require("../services/chatRateLimiter");

// Find match using demo alias or MongoDB ObjectId
const findMatchById = async (matchId) => {
    if (matchId === "demo") {
        return await Match.findOne({
            name: "Krikbuzz Live Demo Match"
        });
    }

    if (!mongoose.Types.ObjectId.isValid(matchId)) {
        return null;
    }

    return await Match.findById(matchId);
};

// Send a chat message with AI moderation
const createChatMessage = async (req, res) => {
    try {
        const { matchId, message } = req.body;

        if (
            !matchId ||
            typeof message !== "string" ||
            !message.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Match ID and message are required."
            });
        }

        const cleanMessage = message.trim();

        if (cleanMessage.length > 300) {
            return res.status(400).json({
                success: false,
                message: "Message cannot exceed 300 characters."
            });
        }

        // Resolve demo alias to actual MongoDB match
        const match = await findMatchById(matchId);

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found."
            });
        }

        const actualMatchId = match._id;

        // Rate limit: 5 attempts per 10 seconds
        const allowed = checkChatRateLimit(
            req.user._id.toString(),
            actualMatchId.toString()
        );

        if (!allowed) {
            return res.status(429).json({
                success: false,
                message: "Maximum 5 messages allowed in 10 seconds."
            });
        }

        // AI moderation using Gemini
        let moderation;

        try {
            moderation = await moderateChatMessage(cleanMessage);
        } catch (moderationError) {
            console.error(
                "AI moderation failed:",
                moderationError.message
            );

            return res.status(503).json({
                success: false,
                message: "Chat moderation is temporarily unavailable. Please try again."
            });
        }

        // Block harmful messages
        if (!moderation.allowed) {
            return res.status(400).json({
                success: false,
                message: "Your message was blocked by AI moderation.",
                moderated: true
            });
        }

        // Save approved message with actual MongoDB ID
        const chatMessage = await ChatMessage.create({
            match: actualMatchId,
            user: req.user._id,
            name: req.user.name,
            message: cleanMessage,
            moderated: false
        });

        // Broadcast to connected fans
        broadcastChatMessage(
            actualMatchId.toString(),
            chatMessage.toObject()
        );

        return res.status(201).json({
            success: true,
            message: "Chat message sent successfully.",
            data: chatMessage
        });

    } catch (error) {
        console.error("Create chat message error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to send chat message."
        });
    }
};

// Get recent chat messages
const getChatMessages = async (req, res) => {
    try {
        const { matchId } = req.params;

        // Resolve demo alias
        const match = await findMatchById(matchId);

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found."
            });
        }

        const messages = await ChatMessage.find({
            match: match._id
        })
            .sort({ createdAt: -1 })
            .limit(50)
            .populate("user", "name")
            .lean();

        return res.status(200).json({
            success: true,
            count: messages.length,
            messages: messages.reverse()
        });

    } catch (error) {
        console.error("Get chat messages error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch chat messages."
        });
    }
};

module.exports = {
    createChatMessage,
    getChatMessages
};
