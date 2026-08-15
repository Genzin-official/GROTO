import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));

  // Shared Gemini client instance
  let aiClient: GoogleGenAI | null = null;
  function getAI(): GoogleGenAI | null {
    if (!aiClient && process.env.GEMINI_API_KEY) {
      aiClient = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
    return aiClient;
  }

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: Date.now() });
  });

  // AI Object Contour & Segmentation Endpoint
  app.post("/api/ai-segment", async (req, res) => {
    try {
      const { imageBase64, prompt, points } = req.body;
      if (!imageBase64) {
        return res.status(400).json({ error: "Missing imageBase64 data" });
      }

      const ai = getAI();
      if (!ai) {
        return res.status(200).json({
          success: false,
          message: "GEMINI_API_KEY not configured. Using client-side smart edge detector.",
          polygon: null
        });
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");

      const pointDescriptions = points && points.length > 0 
        ? `The user placed positive focus markers near: ${JSON.stringify(points.map((p: any) => ({ x: Math.round(p.x * 100) + '%', y: Math.round(p.y * 100) + '%' })))}.`
        : "";

      const systemPrompt = `You are a professional rotoscoping and VFX matte specialist assisting in creating precise rotoscope Bezier/polygon masks.
Analyze the provided video frame. Identify the exact boundary contour of the requested object/person: "${prompt || 'main foreground subject or person'}". ${pointDescriptions}
Return an ordered list of 16 to 36 (x, y) normalized contour points forming a tight closed perimeter polygon tracing the exact silhouette of this subject.
Coordinates must be normalized from 0.000 to 1.000 (0,0 is top-left, 1,1 is bottom-right).
Return strictly valid JSON with this schema:
{
  "subjectName": "string",
  "confidence": number,
  "points": [
    {"x": number, "y": number}
  ],
  "boundingBox": {
    "minX": number,
    "minY": number,
    "maxX": number,
    "maxY": number
  }
}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.7-flash",
        contents: {
          parts: [
            {
              inlineData: {
                data: cleanBase64,
                mimeType: "image/jpeg",
              },
            },
            {
              text: systemPrompt,
            },
          ],
        },
        config: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      });

      const text = response.text || "{}";
      const parsed = JSON.parse(text);
      return res.json({ success: true, data: parsed });
    } catch (err: any) {
      console.error("AI Segmentation error:", err);
      return res.status(500).json({ error: err.message || "Failed to segment image" });
    }
  });

  // Vite middleware for development vs production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ResolveMask Studio Server running on http://localhost:${PORT}`);
  });
}

startServer();
