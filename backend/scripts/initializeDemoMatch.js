
require("dotenv").config();

const mongoose = require("mongoose");
const Match = require("../models/Match");
const Ball = require("../models/Ball");

const initializeDemoMatch = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            dbName: "krikbuzz_live"
        });

        console.log("Connected to krikbuzz_live database");

        const match = await Match.findOne({
            name: "Krikbuzz Live Demo Match"
        });

        if (!match) {
            console.log("Demo match not found in krikbuzz_live!");
            return;
        }

        const lastBall = await Ball.findOne({
            match: match._id
        }).sort({ seq: -1 });

        match.currentInnings = 1;
        match.inningsStartSeq = lastBall ? lastBall.seq : 0;
        match.status = "live";

        await match.save();

        console.log("Demo match initialized successfully!");
        console.log("Current innings:", match.currentInnings);
        console.log("Innings start sequence:", match.inningsStartSeq);

    } catch (error) {
        console.error("Initialization error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
};

initializeDemoMatch();

