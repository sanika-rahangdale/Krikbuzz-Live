
const mongoose = require("mongoose");
const Prediction = require("../models/Prediction");
const Match = require("../models/Match");
const Ball = require("../models/Ball");

// Support demo ID and MongoDB ObjectId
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

// Convert runs into prediction bucket
const getBucket = (runs) => {
    if (runs <= 5) return "0-5";
    if (runs <= 10) return "6-10";
    return "11+";
};

const bucketPosition = {
    "0-5": 0,
    "6-10": 1,
    "11+": 2
};

const MAX_BALLS_PER_OVER = 6;

// Submit prediction: supports both old and new APIs
const createPrediction = async (req, res) => {
    try {
        const matchId = req.params.id || req.body.matchId;

        const {
            innings,
            over,
            bucket,
            predictedRuns,
            predictedWickets
        } = req.body;

        if (!matchId) {
            return res.status(400).json({
                success: false,
                message: "Match ID is required"
            });
        }

        const userId = req.user?._id || req.user?.id;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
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

        const isBucketPrediction = bucket !== undefined;

        if (isBucketPrediction) {
            if (!["0-5", "6-10", "11+"].includes(bucket)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid bucket. Use 0-5, 6-10 or 11+"
                });
            }

            if (
                !Number.isInteger(innings) ||
                !Number.isInteger(over) ||
                innings < 1 ||
                over < 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Valid innings and over are required"
                });
            }

            if (innings !== match.currentInnings) {
                return res.status(400).json({
                    success: false,
                    message: "Prediction innings does not match current innings"
                });
            }
        } else {
            // Preserve old runs/wickets API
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
        }

        const cycleStartSeq = match.inningsStartSeq || 0;
        const currentInnings = match.currentInnings;

        // Find latest ball of current innings
        const lastBall = await Ball.findOne({
            match: match._id,
            innings: currentInnings,
            seq: { $gt: cycleStartSeq }
        }).sort({ seq: -1 });

        const nextOver = lastBall ? lastBall.over + 1 : 0;
        const targetOver = isBucketPrediction ? over : nextOver;

        if (targetOver !== nextOver) {
            return res.status(400).json({
                success: false,
                message: `Only the next upcoming over (${nextOver}) is open for prediction`
            });
        }

        const totalOvers = match.totalOvers || 20;

        if (targetOver >= totalOvers) {
            return res.status(400).json({
                success: false,
                message: "No upcoming over available"
            });
        }

        // Verify target over has not started
        const startedBall = await Ball.findOne({
            match: match._id,
            innings: currentInnings,
            over: targetOver,
            seq: { $gt: cycleStartSeq }
        });

        if (startedBall) {
            return res.status(400).json({
                success: false,
                message: "Prediction is locked. This over has already started"
            });
        }

        // Verify innings has not changed during validation
        const latestMatch = await Match.findById(match._id);

        if (
            !latestMatch ||
            latestMatch.status !== "live" ||
            latestMatch.currentInnings !== currentInnings ||
            (latestMatch.inningsStartSeq || 0) !== cycleStartSeq
        ) {
            return res.status(409).json({
                success: false,
                message: "Match innings changed. Please refresh and try again"
            });
        }

        const predictionData = {
            user: userId,
            match: match._id,
            innings: currentInnings,
            over: targetOver,
            cycleStartSeq
        };

        if (isBucketPrediction) {
            predictionData.bucket = bucket;
        } else {
            predictionData.predictedRuns = predictedRuns;
            predictionData.predictedWickets = predictedWickets;
        }

        const prediction = await Prediction.create(predictionData);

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

        console.error("Prediction Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to submit prediction"
        });
    }
};

// Get logged-in user's predictions
const getMyPredictions = async (req, res) => {
    try {
        const userId = req.user?._id || req.user?.id;

        const predictions = await Prediction.find({
            user: userId
        })
            .populate("match", "name teamA teamB status")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: predictions.length,
            predictions
        });

    } catch (error) {
        console.error("Fetch Predictions Error:", error);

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

            // Simulator produces six legal balls per over.
            // Do not settle incomplete or malformed overs.
            if (
                !result.length ||
                result[0].totalBalls !== MAX_BALLS_PER_OVER
            ) {
                continue;
            }

            const actualRuns = result[0].actualRuns;
            const actualWickets = result[0].actualWickets;

            let points = 0;

            if (prediction.bucket) {
                const actualBucket = getBucket(actualRuns);

                const distance = Math.abs(
                    bucketPosition[prediction.bucket] -
                    bucketPosition[actualBucket]
                );

                if (distance === 0) {
                    points = 10;
                } else if (distance === 1) {
                    points = 3;
                }
            } else {
                const runsCorrect =
                    prediction.predictedRuns === actualRuns;

                const wicketsCorrect =
                    prediction.predictedWickets === actualWickets;

                if (runsCorrect && wicketsCorrect) {
                    points = 25;
                } else if (runsCorrect || wicketsCorrect) {
                    points = 10;
                }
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

        console.log(
            `Prediction settlement completed: ${settledCount} predictions`
        );

        return {
            success: true,
            settledCount
        };

    } catch (error) {
        console.error("Settlement Error:", error);

        return {
            success: false,
            message: error.message
        };
    }
};

// Get leaderboard
const getLeaderboard = async (req, res) => {
    try {
        const matchId = req.params.id || req.query.matchId;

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

        const actualBucketExpression = {
            $switch: {
                branches: [
                    {
                        case: { $lte: ["$actualRuns", 5] },
                        then: "0-5"
                    },
                    {
                        case: { $lte: ["$actualRuns", 10] },
                        then: "6-10"
                    }
                ],
                default: "11+"
            }
        };

        const bucketCorrectExpression = {
            $and: [
                { $ne: [{ $ifNull: ["$bucket", null] }, null] },
                { $eq: ["$bucket", actualBucketExpression] }
            ]
        };

        const legacyExactExpression = {
            $and: [
                { $eq: [{ $ifNull: ["$bucket", null] }, null] },
                { $ne: [{ $ifNull: ["$predictedRuns", null] }, null] },
                { $ne: [{ $ifNull: ["$predictedWickets", null] }, null] },
                { $eq: ["$predictedRuns", "$actualRuns"] },
                { $eq: ["$predictedWickets", "$actualWickets"] }
            ]
        };

        const leaderboard = await Prediction.aggregate([
            {
                $match: matchFilter
            },
            {
                $group: {
                    _id: "$user",

                    totalPoints: {
                        $sum: "$points"
                    },

                    totalPredictions: {
                        $sum: 1
                    },

                    correctRuns: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $ne: [{ $ifNull: ["$predictedRuns", null] }, null] },
                                        { $eq: ["$predictedRuns", "$actualRuns"] }
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    },

                    correctWickets: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $ne: [{ $ifNull: ["$predictedWickets", null] }, null] },
                                        { $eq: ["$predictedWickets", "$actualWickets"] }
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    },

                    exactPredictions: {
                        $sum: {
                            $cond: [
                                {
                                    $or: [
                                        bucketCorrectExpression,
                                        legacyExactExpression
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    },

                    correctBuckets: {
                        $sum: {
                            $cond: [
                                bucketCorrectExpression,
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
                    correctBuckets: -1,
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
            {
                $unwind: "$user"
            },
            {
                $project: {
                    _id: 0,
                    userId: "$user._id",
                    name: "$user.name",
                    totalPoints: 1,
                    totalPredictions: 1,
                    correctRuns: 1,
                    correctWickets: 1,
                    exactPredictions: 1,
                    correctBuckets: 1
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
        console.error("Leaderboard Error:", error);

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



