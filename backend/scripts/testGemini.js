
require("dotenv").config();

const getGeminiClient = require("../config/gemini");

const testGemini = async () => {
    try {
        const ai = await getGeminiClient();

        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents: "Reply with exactly: GEMINI_OK"
        });

        console.log("Gemini Response:", response.text);

    } catch (error) {
        console.error("Gemini Test Failed:", error.message);
    }
};

testGemini();
