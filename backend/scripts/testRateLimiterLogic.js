
const checkChatRateLimit = require("../services/chatRateLimiter");

const userId = "test-user-123";
const matchId = "test-match-123";

console.log("Testing 5 messages per 10 seconds...\n");

for (let i = 1; i <= 6; i++) {
    const allowed = checkChatRateLimit(userId, matchId);

    console.log(
        `Attempt ${i}: ${allowed ? "ALLOWED" : "BLOCKED"}`
    );
}

console.log("\nExpected:");
console.log("Attempts 1–5: ALLOWED");
console.log("Attempt 6: BLOCKED");
