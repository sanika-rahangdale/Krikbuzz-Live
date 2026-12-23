
const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");
const http = require("http");

const connectDB = require("./config/db");
const { setupWebSocket } = require("./config/websocket");
const startSimulator = require("./scripts/ballSimulator");

const authRoutes = require("./routes/authRoutes");
const matchRoutes = require("./routes/matchRoutes");
const ballRoutes = require("./routes/ballRoutes");
const predictionRoutes = require("./routes/predictionRoutes");
const chatRoutes = require("./routes/chatRoutes");
const matchAIRoutes = require("./routes/matchAIRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", ballRoutes);
app.use("/api/predictions", predictionRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/ai", matchAIRoutes);

// Health Check API
app.get("/api/health", (req, res) => {
    res.status(200).json({
        status: "ok"
    });
});

// Create HTTP Server
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

// Start Server
const startServer = async () => {
    try {
        await connectDB();

        setupWebSocket(server);
        startSimulator();

        server.listen(PORT, () => {
            console.log(`Krikbuzz API running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();



