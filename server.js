import "dotenv/config";
import express from "express";
import { GoogleGenAI } from "@google/genai";
import { createVoiceRouter } from "./skills/voice/router.js";

const app = express();
const PORT = process.env.PORT || 3000;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.use(express.json());
app.use(express.static("public"));
app.use("/skills", express.static("skills"));

const SYSTEM_PROMPT =
  "You are a helpful conversational assistant. " +
  "Detect the language of the user's message and respond in the same language. " +
  "If the user writes in Korean, respond in Korean. " +
  "If the user writes in English, respond in English. " +
  "Keep responses concise and natural.";

app.post("/api/chat", async (req, res) => {
  try {
    const { message, history } = req.body;

    if (!message) {
      return res.status(400).json({ error: "메시지가 비어있습니다." });
    }

    const contents = [];

    if (history && history.length > 0) {
      for (const turn of history) {
        contents.push({
          role: turn.role,
          parts: [{ text: turn.text }],
        });
      }
    }

    contents.push({
      role: "user",
      parts: [{ text: message }],
    });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
      },
    });

    const reply = response.text;
    res.json({ reply });
  } catch (err) {
    console.error("Gemini API error:", err);
    res.status(500).json({
      error: "AI 응답을 생성하는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    });
  }
});

app.use(createVoiceRouter({ voice: "ko-KR-SunHiNeural", rate: "+15%" }));

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
