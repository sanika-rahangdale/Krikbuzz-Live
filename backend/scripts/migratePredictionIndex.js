require("dotenv").config();

const mongoose = require("mongoose");
const Prediction = require("../models/Prediction");

const migratePredictionIndex = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            dbName: "krikbuzz_live"
        });

        console.log("MongoDB connected!");

        const indexes = await Prediction.collection.indexes();

        const oldIndex = indexes.find(
            (index) =>
                index.name === "user_1_match_1_innings_1_over_1"
        );

        if (oldIndex) {
            await Prediction.collection.dropIndex(oldIndex.name);
            console.log("Old prediction index removed!");
        } else {
            console.log("Old prediction index not found.");
        }

        await Prediction.collection.createIndex(
            {
                user: 1,
                match: 1,
                innings: 1,
                cycleStartSeq: 1,
                over: 1
            },
            {
                unique: true,
                name: "user_match_innings_cycle_over_unique"
            }
        );

        console.log("New prediction index created successfully!");

    } catch (error) {
        console.error("Migration error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
};

migratePredictionIndex();