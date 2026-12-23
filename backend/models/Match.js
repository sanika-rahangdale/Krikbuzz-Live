
const mongoose = require("mongoose");

const matchSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true
        },

        teamA: {
            type: String,
            required: true
        },

        teamB: {
            type: String,
            required: true
        },

        status: {
            type: String,
            enum: ["upcoming", "live", "completed"],
            default: "upcoming"
        },

        currentInnings: {
            type: Number,
            default: 1
        },

        // Sequence number from which the current innings began
        inningsStartSeq: {
            type: Number,
            default: 0
        },

        totalOvers: {
            type: Number,
            default: 20
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Match", matchSchema);

