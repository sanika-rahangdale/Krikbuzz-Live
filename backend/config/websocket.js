
const mongoose = require("mongoose");
const { WebSocketServer, WebSocket } = require("ws");

const Ball = require("../models/Ball");
const Match = require("../models/Match");

let wss;

// Find match using public demo ID or MongoDB ID
const findMatch = async (id) => {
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

const sendMessage = (client, message) => {
    if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(message));
    }
};

// Send ball with top-level sequence
const sendBall = (client, ball) => {
    sendMessage(client, {
        type: "ball",
        seq: ball.seq,
        data: ball
    });
};

// Calculate scoreboard for the current innings cycle
const calculateScoreboard = async (matchId) => {
    const match = await Match.findById(matchId);

    if (!match) {
        throw new Error("Match not found");
    }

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
                runs: {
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
        runs: 0,
        wickets: 0,
        totalBalls: 0
    };

    const completedOvers = Math.floor(score.totalBalls / 6);
    const remainingBalls = score.totalBalls % 6;

    const runRate = score.totalBalls > 0
        ? Number(
            (score.runs / (score.totalBalls / 6)).toFixed(2)
        )
        : 0;

    return {
        runs: score.runs,
        wickets: score.wickets,
        totalBalls: score.totalBalls,
        overs: `${completedOvers}.${remainingBalls}`,
        runRate
    };
};

// Start WebSocket Server
const setupWebSocket = (server) => {
    wss = new WebSocketServer({
        server,
        path: "/ws"
    });

    wss.on("connection", async (ws, req) => {
        try {
            const url = new URL(req.url, "http://localhost");

            const requestedMatchId =
                url.searchParams.get("matchId");

            const sinceValue = Number(
                url.searchParams.get("since") || 0
            );

            if (
                !requestedMatchId ||
                !Number.isSafeInteger(sinceValue) ||
                sinceValue < 0
            ) {
                ws.close(1008, "Invalid matchId or since value");
                return;
            }

            const match = await findMatch(requestedMatchId);

            if (!match) {
                ws.close(1008, "Match not found");
                return;
            }

            const matchId = match._id.toString();

            ws.matchId = matchId;
            ws.lastSeq = sinceValue;
            ws.replaying = true;
            ws.pendingBalls = [];

            console.log(
                `WebSocket connected: ${requestedMatchId}`
            );

            // Replay all missed balls in sequence order.
            // Keep complete history for reconnect support.
            const oldBalls = await Ball.find({
                match: match._id,
                seq: {
                    $gt: sinceValue
                }
            }).sort({
                seq: 1
            });

            for (const ball of oldBalls) {
                if (ws.readyState !== WebSocket.OPEN) {
                    return;
                }

                if (ball.seq > ws.lastSeq) {
                    sendBall(ws, ball);
                    ws.lastSeq = ball.seq;
                }
            }

            // Deliver balls generated during replay.
            ws.pendingBalls.sort(
                (a, b) => a.seq - b.seq
            );

            for (const ball of ws.pendingBalls) {
                if (
                    ws.readyState === WebSocket.OPEN &&
                    ball.seq > ws.lastSeq
                ) {
                    sendBall(ws, ball);
                    ws.lastSeq = ball.seq;
                }
            }

            ws.pendingBalls = [];
            ws.replaying = false;

            const scoreboard = await calculateScoreboard(
                match._id
            );

            sendMessage(ws, {
                type: "scoreboard",
                data: scoreboard
            });

            sendMessage(ws, {
                type: "connected",
                matchId: requestedMatchId,
                lastSeq: ws.lastSeq
            });

        } catch (error) {
            console.error(
                "WebSocket connection error:",
                error.message
            );

            ws.close(1011, "Server error");
        }
    });

    console.log("WebSocket Server Started!");
};

// Broadcast new ball and updated scoreboard
const broadcastBall = async (matchId, ball) => {
    if (!wss) return;

    const scoreboard = await calculateScoreboard(matchId);

    wss.clients.forEach((client) => {
        if (
            client.readyState === WebSocket.OPEN &&
            client.matchId === String(matchId)
        ) {
            if (client.replaying) {
                client.pendingBalls.push(ball);
            } else if (ball.seq > client.lastSeq) {
                sendBall(client, ball);

                client.lastSeq = ball.seq;

                sendMessage(client, {
                    type: "scoreboard",
                    data: scoreboard
                });
            }
        }
    });
};

// Broadcast new chat message
const broadcastChatMessage = (matchId, chatMessage) => {
    if (!wss) return;

    wss.clients.forEach((client) => {
        if (
            client.readyState === WebSocket.OPEN &&
            client.matchId === String(matchId)
        ) {
            sendMessage(client, {
                type: "chat",
                data: chatMessage
            });
        }
    });
};

module.exports = {
    setupWebSocket,
    broadcastBall,
    broadcastChatMessage
};

