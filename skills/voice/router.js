import { Router } from "express";
import { MsEdgeTTS } from "msedge-tts";

/**
 * @param {{ voice?: string, rate?: string }} [options]
 * @returns {Router}
 */
export function createVoiceRouter(options = {}) {
  const voice = options.voice || "ko-KR-SunHiNeural";
  const rate = options.rate || "+0%";
  const router = Router();

  router.post("/api/tts", async (req, res) => {
    try {
      const { text } = req.body;
      if (!text) return res.status(400).json({ error: "텍스트가 비어있습니다." });

      const tts = new MsEdgeTTS();
      await tts.setMetadata(voice, "audio-24khz-96kbitrate-mono-mp3");
      const { audioStream } = tts.toStream(text, { rate });

      const chunks = [];
      for await (const chunk of audioStream) {
        chunks.push(chunk);
      }

      res.set("Content-Type", "audio/mp3");
      res.send(Buffer.concat(chunks));
    } catch (err) {
      console.error("TTS error:", err);
      res.status(500).json({ error: "TTS 오류" });
    }
  });

  return router;
}
