require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const API_KEY = process.env.GEMINI_API_KEY;

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'"]
    }
  }
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Please wait a minute and try again." }
});
app.use("/api/", apiLimiter);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 7 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.mimetype)) return cb(new Error("Please upload a JPG, PNG, or WEBP image."));
    cb(null, true);
  }
});

function requireKey(_req, res, next) {
  if (!API_KEY || API_KEY === "PASTE_YOUR_KEY_HERE") {
    return res.status(503).json({
      error: "AI API key is not configured. Add GEMINI_API_KEY to your private .env file and restart the server."
    });
  }
  next();
}

async function callGemini(parts, systemInstruction) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(API_KEY)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts }],
      generationConfig: { temperature: 0.35, maxOutputTokens: 900 }
    })
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || `AI provider returned HTTP ${response.status}`;
    const err = new Error(message);
    err.status = response.status === 429 ? 429 : 502;
    throw err;
  }
  const text = data?.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("\n").trim();

  if (!text) throw new Error("The AI did not return a response. Please try another question or clearer photo.");
  return text;
}

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "SMART ROOT AI",
    aiConfigured: Boolean(API_KEY && API_KEY !== "PASTE_YOUR_KEY_HERE"),
    model: MODEL,
    features: ["farmer-assistant", "leaf-photo-analysis"]
  });
});

app.post("/api/chat", requireKey, async (req, res) => {
  try {
    const question = String(req.body?.message || "").trim();
    const language = req.body?.language === "hi" ? "Hindi" : "English";
    if (!question || question.length > 1500) {
      return res.status(400).json({ error: "Enter a question of 1–1500 characters." });
    }

    const system = `You are SMART ROOT AI, an educational farmer-support assistant for India, with special focus on Tulsi (Ocimum tenuiflorum) and sustainable cultivation. Reply in ${language}. Be clear, practical, respectful, and beginner-friendly. Ask for missing details when needed. Distinguish general guidance from confirmed diagnosis. Do not invent product prices, official recommendations, or guaranteed cures. Avoid prescribing chemical pesticide doses. Prefer preventive, low-risk practices and recommend the local Krishi Vigyan Kendra (KVK), state agriculture department, or qualified agronomist for serious/uncertain problems. Never claim to have read live sensor data. If the question is outside farming, briefly redirect to farming topics.`;
    const answer = await callGemini([{ text: question }], system);
    res.json({ answer, model: MODEL });
  } catch (error) {
    console.error("Chat error:", error.message);
    res.status(error.status || 500).json({ error: error.message || "Assistant is temporarily unavailable." });
  }
});

app.post("/api/diagnose", requireKey, upload.single("leaf"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Choose a leaf photo first." });
    const crop = String(req.body?.crop || "Tulsi").slice(0, 80);
    const notes = String(req.body?.notes || "").slice(0, 500);
    const language = req.body?.language === "hi" ? "Hindi" : "English";

    const prompt = `Review this plant photograph for an educational first-look assessment.
Crop reported by user: ${crop}
User observations: ${notes || "Not provided"}
Respond in ${language} using these headings:
1. What is visible in the photo
2. Possible issue(s) (say "uncertain" if evidence is weak)
3. Confidence: use only Low / Moderate / High as a qualitative visual-confidence label, NOT a calibrated probability
4. Other possible causes to consider
5. Safe immediate steps
6. What extra photo or information would help
7. When to contact a local agricultural expert / KVK

Important limits: Do not claim laboratory certainty. Do not invent a disease if the image is unclear. Leaf appearance alone may not distinguish disease from nutrient, water, pest, or environmental stress. Do not prescribe pesticide products or chemical doses. This is an AI visual screening aid, not a certified diagnosis.`;

    const answer = await callGemini([
      { text: prompt },
      { inline_data: { mime_type: req.file.mimetype, data: req.file.buffer.toString("base64") } }
    ], "You are a cautious plant-health image screening assistant. Only describe what can reasonably be inferred from the supplied image. Never present uncertain visual guesses as confirmed diagnoses.");
    res.json({ answer, crop, model: MODEL, disclaimer: "AI visual screening only; not a confirmed agricultural diagnosis." });
  } catch (error) {
    console.error("Diagnosis error:", error.message);
    res.status(error.status || 500).json({ error: error.message || "Photo analysis failed. Please try a clearer image." });
  }
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "Image is too large. Maximum size is 7 MB." });
  }
  res.status(400).json({ error: err.message || "Invalid request." });
});

app.listen(PORT, () => {
  console.log(`SMART ROOT AI running at http://localhost:${PORT}`);
});
