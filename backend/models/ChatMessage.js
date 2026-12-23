
const mongoose = require("mongoose");

const chatMessageSchema = new mongoose.Schema(
    {
        match: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true
        },

        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: 300
        },

        moderated: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

chatMessageSchema.index({ match: 1, createdAt: -1 });

module.exports = mongoose.model("ChatMessage", chatMessageSchema);
