
const mongoose = require("mongoose");

const predictionSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        match: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Match",
            required: true
        },

        innings: {
            type: Number,
            required: true,
            min: 1
        },

        over: {
            type: Number,
            required: true,
            min: 0
        },

        // Identifies a particular innings cycle
        cycleStartSeq: {
            type: Number,
            required: true,
            default: 0,
            min: 0
        },

        // New bucket prediction system
        bucket: {
            type: String,
            enum: ["0-5", "6-10", "11+"],
            default: null
        },

        // Legacy prediction fields retained for compatibility
        predictedRuns: {
            type: Number,
            min: 0,
            max: 36,
            default: null
        },

        predictedWickets: {
            type: Number,
            min: 0,
            max: 10,
            default: null
        },

        actualRuns: {
            type: Number,
            default: null
        },

        actualWickets: {
            type: Number,
            default: null
        },

        points: {
            type: Number,
            default: 0
        },

        status: {
            type: String,
            enum: ["pending", "settled"],
            default: "pending"
        },

        settledAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// One prediction per user, match, innings cycle and over
predictionSchema.index(
    {
        user: 1,
        match: 1,
        innings: 1,
        cycleStartSeq: 1,
        over: 1
    },
    {
        unique: true
    }
);

module.exports = mongoose.model("Prediction", predictionSchema);
