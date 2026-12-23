
require("dotenv").config();

const mongoose = require("mongoose");

const connectDB = require("../config/db");
const Match = require("../models/Match");
const Ball = require("../models/Ball");
const Prediction = require("../models/Prediction");
const ChatMessage = require("../models/ChatMessage");

const resetDemoMatch = async () => {
    try {
        await connectDB();

        const match = await Match.findOne({
            name: "Krikbuzz Live Demo Match"
        });

        if (!match) {
            console.log("Demo match not found!");
            return;
        }

        console.log("Resetting:", match.name);

        const matchId = match._id;

        const balls = await Ball.deleteMany({
            match: matchId
        });

        const predictions = await Prediction.deleteMany({
            match: matchId
        });

        const messages = await ChatMessage.deleteMany({
            match: matchId
        });

        match.currentInnings = 1;
        match.status = "live";
        match.totalOvers = 20;

        await match.save();

        console.log("Demo match reset successfully!");
        console.log("Deleted balls:", balls.deletedCount);
        console.log("Deleted predictions:", predictions.deletedCount);
        console.log("Deleted chat messages:", messages.deletedCount);
        console.log("New score: 0/0");
        console.log("New overs: 0.0");
        console.log("Users and accounts: Safe");

    } catch (error) {
        console.error("Reset failed:", error.message);
    } finally {
        await mongoose.disconnect();
    }
};

resetDemoMatch();
