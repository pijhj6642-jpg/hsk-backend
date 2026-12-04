import express from "express";
import cors from "cors";

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || "*" }));

const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

async function askJSON(system, user) {
  const r = await fetch(URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": process.env.GEMINI_API_KEY,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message || "Gemini " + r.status);
  const parts = data.candidates?.[0]?.content?.parts || [];
  const text = parts.map((p) => p.text || "").join("");
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

const ANALYZE = `คุณเป็นครูตรวจงานเขียนภาษาจีนตามมาตรฐาน HSK 3.0 อธิบายเป็นภาษาไทย ตอบเป็น JSON ล้วน:
{"total_score":0-100,
"scores":{"grammar":0-100,"vocabulary":0-100,"structure":0-100,"coherence":0-100},
"corrected_text":"บทความที่แก้แล้ว",
"errors":[{"original":"","corrected":"","explanation":""}],
"vocabulary_notes":[""],
"suggestions":[""]}`;

const EXERCISES = `คุณเป็นครูภาษาจีน สร้างแบบฝึกหัด 5 ข้อจากจุดอ่อนของผู้เรียน อธิบายเป็นภาษาไทย ตอบเป็น JSON ล้วน:
{"exercises":[{"type":"","question":"","answer":"","explanation":""}]}`;

function handler(prompt) {
  return async (req, res) => {
    try {
      const text = req.body.text || req.body.essay || req.body.content;
      const level = req.body.level || req.body.hsk_level || "HSK 4";
      if (!text || !text.trim()) {
        return res.status(400).json({ error: "กรุณาส่งข้อความ (text)" });
      }
      res.json(await askJSON(prompt, `ระดับ: ${level}\nบทความ:\n${text}`));
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "ไม่สำเร็จ", detail: err.message });
    }
  };
}

app.post("/api/analyze", handler(ANALYZE));
app.post("/api/exercises", handler(EXERCISES));
app.get("/", (_req, res) => res.json({ status: "ok", message: "HSK API is running" }));

app.listen(process.env.PORT || 3000, () => console.log("Server running"));
