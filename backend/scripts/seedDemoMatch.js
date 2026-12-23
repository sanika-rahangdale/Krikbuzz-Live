
const dotenv = require("dotenv");
dotenv.config();

const connectDB = require("../config/db");
const Match = require("../models/Match");

const createDemoMatch = async () => {
    try {
        await connectDB();

        let match = await Match.findOne({
            name: "Krikbuzz Live Demo Match"
        });

        if (match) {
            console.log("Demo match already exists!");
            console.log("Match ID:", match._id);
        } else {
            match = await Match.create({
                name: "Krikbuzz Live Demo Match",
                teamA: "India",
                teamB: "Australia",
                status: "live",
                currentInnings: 1,
                totalOvers: 20
            });

            console.log("Demo match created successfully!");
            console.log("Match ID:", match._id);
        }

        process.exit(0);
    } catch (error) {
        console.error("Demo match creation failed:", error.message);
        process.exit(1);
    }
};

createDemoMatch();
