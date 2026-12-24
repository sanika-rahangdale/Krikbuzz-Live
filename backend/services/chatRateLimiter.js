
const messageAttempts = new Map();

const checkChatRateLimit = (userId, matchId) => {
    const key = `${userId}_${matchId}`;
    const now = Date.now();
    const windowMs = 10000;

    const attempts = messageAttempts.get(key) || [];

    const recentAttempts = attempts.filter(
        (timestamp) => now - timestamp < windowMs
    );

    if (recentAttempts.length >= 5) {
        messageAttempts.set(key, recentAttempts);
        return false;
    }

    recentAttempts.push(now);
    messageAttempts.set(key, recentAttempts);

    return true;
};

module.exports = checkChatRateLimit;

