
const Match = require("../models/Match");
const Ball = require("../models/Ball");

const { broadcastBall } = require("../config/websocket");

const {
    settleCompletedPredictions
} = require("../controllers/predictionController");

let simulatorStarted = false;
let generatingBall = false;

const MAX_OVERS = 20;
const BALLS_PER_OVER = 6;
const MAX_BALLS = MAX_OVERS * BALLS_PER_OVER;

// Synchronize and atomically reserve the next sequence.
const reserveNextSequence = async (match) => {
    const latestBall = await Ball.findOne({
        match: match._id
    })
        .sort({ seq: -1 })
        .select("seq")
        .lean();

    const latestSeq = latestBall ? latestBall.seq : 0;

    await Match.updateOne(
        { _id: match._id },
        {
            $max: {
                nextBallSeq: latestSeq + 1
            }
        }
    );

    const updatedMatch = await Match.findOneAndUpdate(
        { _id: match._id },
        { $inc: { nextBallSeq: 1 } },
        { returnDocument: "before" }
    ).select("nextBallSeq");

    if (!updatedMatch) {
        throw new Error("Unable to reserve ball sequence");
    }

    return updatedMatch.nextBallSeq;
};

const generateBall = async () => {
    if (generatingBall) {
        return { busy: true };
    }

    generatingBall = true;

    try {
        const match = await Match.findOne({
            name: "Krikbuzz Live Demo Match"
        });

        if (!match) {
            throw new Error("Live demo match not found");
        }

        if (match.status !== "live") {
            match.status = "live";
            await match.save();
        }

        const lastMatchBall = await Ball.findOne({
            match: match._id
        }).sort({ seq: -1 });

        const lastSeq = lastMatchBall ? lastMatchBall.seq : 0;
        const cycleStartSeq = match.inningsStartSeq || 0;

        const inningsBallCount = await Ball.countDocuments({
            match: match._id,
            seq: { $gt: cycleStartSeq }
        });

        // Complete innings and settle its final over.
        if (inningsBallCount >= MAX_BALLS) {
            const completedInnings = match.currentInnings;

            const settlement = await settleCompletedPredictions(
                match._id,
                completedInnings,
                MAX_OVERS,
                lastSeq + 1,
                cycleStartSeq
            );

            // Do not change innings if settlement fails.
            if (!settlement?.success) {
                throw new Error(
                    "Final prediction settlement failed. Retrying before innings transition."
                );
            }

            console.log(
                `Final innings settlement completed: ` +
                `${settlement.settledCount} predictions`
            );

            match.currentInnings =
                completedInnings === 1 ? 2 : 1;

            match.inningsStartSeq = lastSeq;

            await match.save();

            console.log(
                `Innings ${completedInnings} completed. ` +
                `Innings ${match.currentInnings} started!`
            );

            return { inningsChanged: true };
        }

        const lastBall = await Ball.findOne({
            match: match._id,
            seq: { $gt: cycleStartSeq }
        }).sort({ seq: -1 });

        const seq = await reserveNextSequence(match);

        let over = 0;
        let ball = 1;

        if (lastBall) {
            if (lastBall.ball >= BALLS_PER_OVER) {
                over = lastBall.over + 1;
                ball = 1;
            } else {
                over = lastBall.over;
                ball = lastBall.ball + 1;
            }
        }

        const runs = Math.floor(Math.random() * 7);

        const newBall = await Ball.create({
            match: match._id,
            seq,
            innings: match.currentInnings,
            over,
            ball,
            batsman: "Indian Batsman",
            bowler: "Australian Bowler",
            runs,
            extras: 0,
            wicket: false,
            commentary: `${runs} runs scored!`
        });

        await broadcastBall(match._id.toString(), newBall);

        console.log(
            `Innings ${match.currentInnings} | ` +
            `Ball ${over}.${ball} | Runs: ${runs} | Seq: ${seq}`
        );

        // Settle predictions when the next over starts.
        if (ball === 1 && over > 0) {
            const settlement = await settleCompletedPredictions(
                match._id,
                match.currentInnings,
                over,
                seq,
                cycleStartSeq
            );

            if (!settlement?.success) {
                console.error(
                    "Prediction settlement failed:",
                    settlement?.message || "Unknown error"
                );
            } else {
                console.log(
                    `Prediction settlement completed: ` +
                    `${settlement.settledCount} predictions`
                );
            }
        }

        return {
            success: true,
            ball: newBall
        };

    } catch (error) {
        console.error("Ball simulation error:", error.message);

        return {
            error: error.message
        };

    } finally {
        generatingBall = false;
    }
};

const startSimulator = () => {
    if (simulatorStarted) return;

    simulatorStarted = true;

    console.log("Krikbuzz Always-Live Simulator Started!");

    const run = async () => {
        await generateBall();
        setTimeout(run, 3000);
    };

    run();
};

// Reuse the same generator for the protected admin endpoint.
startSimulator.generateBall = generateBall;

module.exports = startSimulator;






