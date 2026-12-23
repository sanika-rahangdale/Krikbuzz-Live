
const mongoose = require("mongoose");
const Ball = require("../models/Ball");
const Match = require("../models/Match");

// Get ball history for a match
const getMatchBalls = async (req, res) => {
    try {
        const { id } = req.params;

        const since = Number(req.query.since ?? 0);

        if (!Number.isSafeInteger(since) || since < 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid sequence number"
            });
        }

        let match;

        // Support public demo match ID
        if (id === "demo") {
            match = await Match.findOne({
                name: "Krikbuzz Live Demo Match"
            });
        } else if (mongoose.Types.ObjectId.isValid(id)) {
            match = await Match.findById(id);
        } else {
            match = null;
        }

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found"
            });
        }

        // Fetch every ball after the requested sequence
        const balls = await Ball.find({
            match: match._id,
            seq: { $gt: since }
        })
            .sort({ seq: 1 })
            .lean();

        res.status(200).json({
            success: true,
            count: balls.length,
            balls
        });

    } catch (error) {
        console.error("Get Match Balls Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch ball history"
        });
    }
};

module.exports = {
    getMatchBalls
};
