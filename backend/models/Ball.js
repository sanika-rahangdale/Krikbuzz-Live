
const mongoose = require("mongoose");

const ballSchema = new mongoose.Schema(
    {
        match: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true
        },

        seq: {
            type: Number,
            required: true
        },

        innings: {
            type: Number,
            default: 1
        },

        over: {
            type: Number,
            required: true
        },

        ball: {
            type: Number,
            required: true
        },

        batsman: {
            type: String,
            required: true
        },

        bowler: {
            type: String,
            required: true
        },

        runs: {
            type: Number,
            default: 0
        },

        extras: {
            type: Number,
            default: 0
        },

        wicket: {
            type: Boolean,
            default: false
        },

        commentary: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

// Every sequence number must be unique within a match
ballSchema.index({ match: 1, seq: 1 }, { unique: true });

module.exports = mongoose.model("Ball", ballSchema);
