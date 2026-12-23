
const mongoose = require("mongoose");
const Prediction = require("../models/Prediction");
const Match = require("../models/Match");
const Ball = require("../models/Ball");

// Support both demo ID and MongoDB ObjectId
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

// Submit prediction
const createPrediction = async (req, res) => {
    try {
        const { matchId, predictedRuns, predictedWickets } = req.body;

        if (
            !matchId ||
            predictedRuns === undefined ||
            predictedWickets === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Required fields are missing"
            });
        }

        if (
            !Number.isInteger(predictedRuns) ||
            predictedRuns < 0 ||
            predictedRuns > 36 ||
            !Number.isInteger(predictedWickets) ||
            predictedWickets < 0 ||
            predictedWickets > 10
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid runs or wickets prediction"
            });
        }

        const match = await findMatchById(matchId);

        if (!match) {
            return res.status(404).json({
                success: false,
                message: "Match not found"
            });
        }

        if (match.status !== "live") {
            return res.status(400).json({
                success: false,
                message: "Match is not live"
            });
        }

        const userId = req.user?._id || req.user?.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        const cycleStartSeq = match.inningsStartSeq || 0;

        const lastBall = await Ball.findOne({
            match: match._id,
            seq: { $gt: cycleStartSeq }
        }).sort({ seq: -1 });

        const nextOver = lastBall ? lastBall.over + 1 : 0;

        const prediction = await Prediction.create({
            user: userId,
            match: match._id,
            innings: match.currentInnings,
            over: nextOver,
            cycleStartSeq,
            predictedRuns,
            predictedWickets
        });

        return res.status(201).json({
            success: true,
            message: "Prediction submitted successfully",
            prediction
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Already predicted this over"
            });
        }

        console.error("Prediction Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to submit prediction"
        });
    }
};

// Get my predictions
const getMyPredictions = async (req, res) => {
    try {
        const userId = req.user?._id || req.user?.id;

        const predictions = await Prediction.find({
            user: userId
        })
            .populate("match", "name teamA teamB")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: predictions.length,
            predictions
        });

    } catch (error) {
        console.error("Fetch Predictions Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch predictions"
        });
    }
};

// Automatically settle completed overs
const settleCompletedPredictions = async (
    matchId,
    innings,
    currentOver,
    currentSeq,
    cycleStartSeq = 0
) => {
    try {
        const pendingPredictions = await Prediction.find({
            match: matchId,
            innings,
            cycleStartSeq,
            over: { $lt: currentOver },
            status: "pending"
        });

        let settledCount = 0;

        for (const prediction of pendingPredictions) {
            const result = await Ball.aggregate([
                {
                    $match: {
                        match: prediction.match,
                        innings: prediction.innings,
                        over: prediction.over,
                        seq: {
                            $gt: prediction.cycleStartSeq,
                            $lt: currentSeq
                        }
                    }
                },
                {
                    $group: {
                        _id: null,
                        actualRuns: {
                            $sum: {
                                $add: [
                                    { $ifNull: ["$runs", 0] },
                                    { $ifNull: ["$extras", 0] }
                                ]
                            }
                        },
                        actualWickets: {
                            $sum: {
                                $cond: ["$wicket", 1, 0]
                            }
                        },
                        totalBalls: { $sum: 1 }
                    }
                }
            ]);

            if (!result.length || result[0].totalBalls === 0) {
                continue;
            }

            const actualRuns = result[0].actualRuns;
            const actualWickets = result[0].actualWickets;

            const runsCorrect =
                prediction.predictedRuns === actualRuns;

            const wicketsCorrect =
                prediction.predictedWickets === actualWickets;

            let points = 0;

            if (runsCorrect && wicketsCorrect) {
                points = 25;
            } else if (runsCorrect || wicketsCorrect) {
                points = 10;
            }

            const updated = await Prediction.findOneAndUpdate(
                {
                    _id: prediction._id,
                    status: "pending"
                },
                {
                    $set: {
                        actualRuns,
                        actualWickets,
                        points,
                        status: "settled",
                        settledAt: new Date()
                    }
                },
                { new: true }
            );

            if (updated) {
                settledCount++;
            }
        }

        return {
            success: true,
            settledCount
        };

    } catch (error) {
        console.error("Settlement Error:", error.message);

        return {
            success: false,
            message: error.message
        };
    }
};

// Get leaderboard
const getLeaderboard = async (req, res) => {
    try {
        const { matchId } = req.query;

        const matchFilter = {
            status: "settled"
        };

        if (matchId) {
            const match = await findMatchById(matchId);

            if (!match) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid matchId"
                });
            }

            matchFilter.match = match._id;
        }

        const leaderboard = await Prediction.aggregate([
            { $match: matchFilter },
            {
                $group: {
                    _id: "$user",
                    totalPoints: { $sum: "$points" },
                    totalPredictions: { $sum: 1 },
                    correctRuns: {
                        $sum: {
                            $cond: [
                                { $eq: ["$predictedRuns", "$actualRuns"] },
                                1,
                                0
                            ]
                        }
                    },
                    correctWickets: {
                        $sum: {
                            $cond: [
                                { $eq: ["$predictedWickets", "$actualWickets"] },
                                1,
                                0
                            ]
                        }
                    },
                    exactPredictions: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ["$predictedRuns", "$actualRuns"] },
                                        { $eq: ["$predictedWickets", "$actualWickets"] }
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    }
                }
            },
            {
                $sort: {
                    totalPoints: -1,
                    exactPredictions: -1,
                    totalPredictions: -1
                }
            },
            {
                $lookup: {
                    from: "users",
                    localField: "_id",
                    foreignField: "_id",
                    as: "user"
                }
            },
            { $unwind: "$user" },
            {
                $project: {
                    _id: 0,
                    userId: "$user._id",
                    name: "$user.name",
                    totalPoints: 1,
                    totalPredictions: 1,
                    correctRuns: 1,
                    correctWickets: 1,
                    exactPredictions: 1
                }
            }
        ]);

        const rankedLeaderboard = leaderboard.map(
            (player, index) => ({
                rank: index + 1,
                ...player
            })
        );

        return res.status(200).json({
            success: true,
            count: rankedLeaderboard.length,
            leaderboard: rankedLeaderboard
        });

    } catch (error) {
        console.error("Leaderboard Error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch leaderboard"
        });
    }
};

module.exports = {
    createPrediction,
    getMyPredictions,
    settleCompletedPredictions,
    getLeaderboard
};


