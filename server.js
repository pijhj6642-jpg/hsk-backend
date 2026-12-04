import express from "express";
import cors from "cors";
import Anthropic from "@anthropic-ai/sdk";

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || "*" }));

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";

async function askJSON(system, user) {
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 3000,
    system: system + "\nตอบเป็น JSON ล้วนเท่านั้น ห้ามมีข้อความอื่นหรือ markdown",
    messages: [{ role: "user", content: user }],
  });
  const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  return JSON.parse(text.replace(/```json|```/g, "").trim());
}

app.post("/api/analyze", async (req, res) => {
  try {
    const text = req.body.text || req.body.essay || req.body.content;
    const level = req.body.level || req.body.hsk_level || "HSK 4";
    if (!text || !text.trim()) {
      return res.status(400).json({ error: "กรุณาส่งข้อความ (text)" });
    }
    const result = await askJSON(
      `คุณเป็นครูตรวจงานเขียนภาษาจีนตามมาตรฐาน HSK 3.0 อธิบายเป็นภาษาไทย
รูปแบบ JSON:
{
  "total_score": เลข 0-100,
  "scores": { "grammar": 0-100, "vocabulary": 0-100, "structure": 0-100, "coherence": 0-100 },
  "corrected_text": "บทความที่แก้แล้ว (ภาษาจีน)",
  "errors": [ { "original": "", "corrected": "", "explanation": "" } ],
  "vocabulary_notes": [""],
  "suggestions": [""]
}`,
      `ระดับเป้าหมาย: ${level}\nบทความ:\n${text}`
    );
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "วิเคราะห์ไม่สำเร็จ", detail: err.message });
  }
});

app.post("/api/exercises", async (req, res) => {
  try {
    const text = req.body.text || "";
    const level = req.body.level || req.body.hsk_level || "HSK 4";
    const result = await askJSON(
      `คุณเป็นครูภาษาจีน สร้างแบบฝึกหัดจากจุดอ่อนของผู้เรียน อธิบายเป็นภาษาไทย
รูปแบบ JSON:
{ "exercises": [ { "type": "", "question": "", "answer": "", "explanation": "" } ] }
สร้าง 5 ข้อ`,
      `ระดับ: ${level}\nบทความของผู้เรียน:\n${text}`
    );
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "สร้างแบบฝึกหัดไม่สำเร็จ", detail: err.message });
  }
});

app.get("/", (_req, res) => res.send("HSK API is running"));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
