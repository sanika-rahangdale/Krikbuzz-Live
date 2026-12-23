
const Match = require("../models/Match");
const Ball = require("../models/Ball");

const { broadcastBall } = require("../config/websocket");

const {
    settleCompletedPredictions
} = require("../controllers/predictionController");

let simulatorStarted = false;

const MAX_OVERS = 20;
const BALLS_PER_OVER = 6;
const MAX_BALLS = MAX_OVERS * BALLS_PER_OVER;

const generateBall = async () => {
    try {
        const match = await Match.findOne({
            name: "Krikbuzz Live Demo Match"
        });

        if (!match) {
            console.log("Live demo match not found!");
            return;
        }

        if (match.status !== "live") {
            match.status = "live";
            await match.save();
        }

        // Latest ball in complete match history
        const lastMatchBall = await Ball.findOne({
            match: match._id
        }).sort({ seq: -1 });

        const lastSeq = lastMatchBall ? lastMatchBall.seq : 0;

        const cycleStartSeq = match.inningsStartSeq || 0;

        // Count balls only in the current innings cycle
        const inningsBallCount = await Ball.countDocuments({
            match: match._id,
            seq: { $gt: cycleStartSeq }
        });

        // Switch innings after 20 overs
        if (inningsBallCount >= MAX_BALLS) {
            const completedInnings = match.currentInnings;

            match.currentInnings =
                completedInnings === 1 ? 2 : 1;

            match.inningsStartSeq = lastSeq;

            await match.save();

            console.log(
                `Innings ${completedInnings} completed. ` +
                `Innings ${match.currentInnings} started!`
            );

            return;
        }

        // Latest ball in current innings cycle
        const lastBall = await Ball.findOne({
            match: match._id,
            seq: { $gt: cycleStartSeq }
        }).sort({ seq: -1 });

        const seq = lastSeq + 1;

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

        // Settle completed over predictions
        // when the next over begins.
        if (ball === 1 && over > 0) {
            const settlement = await settleCompletedPredictions(
                match._id,
                match.currentInnings,
                over,
                seq,
                cycleStartSeq
            );

            if (settlement?.success) {
                console.log(
                    `Prediction settlement completed: ` +
                    `${settlement.settledCount} predictions`
                );
            }
        }

    } catch (error) {
        console.error(
            "Ball simulation error:",
            error.message
        );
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

module.exports = startSimulator;

