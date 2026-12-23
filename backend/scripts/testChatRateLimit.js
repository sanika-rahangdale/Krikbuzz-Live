
const API_URL = "http://localhost:5000/api/chat";
const MATCH_ID = "6b28d1d9697eebc713b82f82";

const TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZiMjhjZjU3M2RhMjA1ZmRkZTQ1ZGY4OSIsInJvbGUiOiJmYW4iLCJpYXQiOjE3OTc5MzQwNDMsImV4cCI6MTc5ODUzODg0M30.d_thXSXQ51ThAx1YNh1nSXvW315Ei9xFOd3aqbsxt6I";

const runTest = async () => {
    if (TOKEN === "PASTE_YOUR_LOGIN_TOKEN_HERE") {
        console.log("Please paste your login token.");
        return;
    }

    console.log("Sending 6 requests simultaneously...");

    const requests = Array.from({ length: 6 }, (_, index) => {
        return fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${TOKEN}`
            },
            body: JSON.stringify({
                matchId: MATCH_ID,
                message: `Unique cricket rate test ${index + 1}`
            })
        })
        .then(async (response) => {
            const data = await response.json();

            return {
                request: index + 1,
                status: response.status,
                message: data.message
            };
        })
        .catch((error) => ({
            request: index + 1,
            status: "ERROR",
            message: error.message
        }));
    });

    const results = await Promise.all(requests);

    results.forEach((result) => {
        console.log(
            `Request ${result.request}: HTTP ${result.status} | ${result.message}`
        );
    });
};

runTest();

