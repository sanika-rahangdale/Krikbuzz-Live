
const mongoose = require("mongoose");
const Match = require("../models/Match");
const Ball = require("../models/Ball");

const simulator = require("../scripts/ballSimulator");

// Find match using demo alias or MongoDB ObjectId
const findMatchById = async (id) => {
    if (id === "demo") {
        return Match.findOne({
            name: "Krikbuzz Live Demo Match"
        });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return null;
    }

    return Match.findById(id);
};

// Calculate scoreboard for the current innings cycle
const getScoreboard = async (match) => {
    const result = await Ball.aggregate([
        {
            $match: {
                match: match._id,
                seq: {
                    $gt: match.inningsStartSeq || 0
                }
            }
        },
        {
            $group: {
                _id: null,
                totalRuns: {
                    $sum: {
                        $add: ["$runs", "$extras"]
                    }
                },
                wickets: {
                    $sum: {
                        $cond: ["$wicket", 1, 0]
                    }
                },
                totalBalls: {
                    $sum: 1
                }
            }
        }
    ]);

    const score = result[0] || {
        totalRuns: 0,
        wickets: 0,
        totalBalls: 0
    };

    const completedOvers = Math.floor(score.totalBalls / 6);
    const remainingBalls = score.totalBalls % 6;

    const overs = `${completedOvers}.${remainingBalls}`;

    const runRate = score.totalBalls > 0
        ? Number(
            (score.totalRuns / (score.totalBalls / 6)).toFixed(2)
        )
        : 0;

    return {
        runs: score.totalRuns,
        wickets: score.wickets,
        totalBalls: score.totalBalls,
        overs,
        runRate
    };
};

// Get all matches
const getMatches = async (req, res) => {
    try {
        const matches = await Match.find().sort({
            createdAt: -1
        });

        const matchesWithScore = await Promise.all(
            matches.map(async (match) => ({
                ...match.toObject(),
                scoreboard: await getScoreboard(match)
            }))
        );

        res.status(200).json({
            success: true,
            count: matches.length,
            matches: matchesWithScore
        });

    } catch (error) {
        console.error("Get Matches Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch matches"
        });
    }
};

// Get single match by ID or demo alias
const getMatchById = async (req, res) => {
    try {
        const match = await findMatchById(req.params.id);

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found"
            });
        }

        const scoreboard = await getScoreboard(match);

        res.status(200).json({
            success: true,
            match: {
                ...match.toObject(),
                publicId: "demo"
            },
            scoreboard
        });

    } catch (error) {
        console.error("Get Match Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch match"
        });
    }
};

// Admin-only manual ball simulation
const simulateMatch = async (req, res) => {
    try {
        const match = await findMatchById(req.params.id);

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found"
            });
        }

        const result = await simulator.generateBall();

        if (result?.busy) {
            return res.status(409).json({
                success: false,
                message: "A ball is already being generated. Try again shortly."
            });
        }

        if (result?.error) {
            return res.status(500).json({
                success: false,
                message: result.error
            });
        }

        if (result?.inningsChanged) {
            return res.status(200).json({
                success: true,
                message: "Innings changed successfully."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Ball simulated successfully.",
            ball: result.ball
        });

    } catch (error) {
        console.error("Manual Simulation Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to simulate ball."
        });
    }
};

module.exports = {
    getMatches,
    getMatchById,
    getScoreboard,
    findMatchById,
    simulateMatch
};
