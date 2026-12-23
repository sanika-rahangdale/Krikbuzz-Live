

const getGeminiClient = require("../config/gemini");
const Ball = require("../models/Ball");
const Match = require("../models/Match");

const generateMatchCommentary = async (matchId) => {
    const match = await Match.findById(matchId);

    if (!match) {
        throw new Error("Match not found.");
    }

    const balls = await Ball.find({
        match: matchId,
        innings: match.currentInnings
    })
        .sort({ seq: -1 })
        .limit(12)
        .lean();

    const recentBalls = balls.reverse();

    const allBalls = await Ball.find({
        match: matchId,
        innings: match.currentInnings
    }).lean();

    const totalRuns = allBalls.reduce(
        (sum, ball) => sum + ball.runs + ball.extras,
        0
    );

    const totalWickets = allBalls.filter(
        ball => ball.wicket
    ).length;

    const totalBalls = allBalls.length;

    const completedOvers = Math.floor(totalBalls / 6);
    const remainingBalls = totalBalls % 6;

    const recentRuns = recentBalls.reduce(
        (sum, ball) => sum + ball.runs + ball.extras,
        0
    );

    const recentWickets = recentBalls.filter(
        ball => ball.wicket
    ).length;

    const matchData = {
        match: match.name,
        teams: [match.teamA, match.teamB],
        status: match.status,
        innings: match.currentInnings,
        score: `${totalRuns}/${totalWickets}`,
        overs: `${completedOvers}.${remainingBalls}`,
        recentRuns,
        recentWickets,
        recentDeliveries: recentBalls.map(ball => ({
            over: ball.over,
            ball: ball.ball,
            runs: ball.runs,
            extras: ball.extras,
            wicket: ball.wicket,
            commentary: ball.commentary
        }))
    };

    const ai = await getGeminiClient();

    const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: `
You are Krikbuzz's professional cricket commentator.

Use ONLY this verified database data:

${JSON.stringify(matchData)}

STRICT RULES:
1. Use the exact score and overs supplied.
2. Never invent batsman or bowler names.
3. Never invent boundaries, sixes or wickets.
4. Do not describe runs as boundaries unless the data confirms them.
5. Do not invent match events or player performances.
6. If information is insufficient, say so.
7. Write exciting but factually accurate commentary.
8. Write only 2 short sentences.

Generate live cricket commentary now.
`,
        config: {
            temperature: 0.2
        }
    });

    return response.text?.trim() ||
        "Live commentary is currently unavailable.";
};

module.exports = { generateMatchCommentary };
