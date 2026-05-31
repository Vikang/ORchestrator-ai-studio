import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API endpoints
  app.get("/api/health", (req, res) => {
    res.json({ status: "healthy", timestamp: new Date().toISOString() });
  });

  app.post("/api/surgical/risk-assessment", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({
          error: "GEMINI_API_KEY is not configured. Please add your key in Settings > Secrets."
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const {
        patientName,
        procedureType,
        vitals,
        activeLayer,
        criticalStructures,
        plannedPath,
        autoNavigate,
      } = req.body;

      const prompt = `Perform a comprehensive automated clinical safety and precision risk assessment for an autonomous robotic surgeon operating with real-time computer vision guidance.

Patient ID / Profile: ${patientName}
Procedure Sector: ${procedureType}
Active Target Surgical Layer (Segmented by CV): ${activeLayer}

Current Patient Vitals:
- Heart Rate: ${vitals.heartRate} bpm
- Respiratory Rate: ${vitals.respiratoryRate}/min
- Blood Pressure: ${vitals.bloodPressure}
- SpO2: ${vitals.saturation}%
- Movement Perturbation Scale: ${vitals.motionJitter}/3.0 (indicates high-frequency patient displacement noise)

Detected Critical Tissue Structures (CV Bounding-Boxes / Contours Active):
${JSON.stringify(criticalStructures, null, 2)}

Planned Surgical Tool Trajectory Nodes (Path Planner):
${JSON.stringify(plannedPath, null, 2)}

Autonomous Real-time Collision Avoidance Autopilot: ${autoNavigate ? "ACTIVE" : "INACTIVE / MANUAL OVERRIDE"}

Provide a highly structured, expert clinical-technical surgical audit formatted in clean, professional Markdown. Use the following exact sections to keep it readable, clear, and actionable:

### 1. 🔍 Anatomical Site & Depth Profile
Briefly summarize the target incision sector and structural properties of the "${activeLayer}" layer.

### 2. ⚠️ Critical Structure Proximity & Risk Analysis
Examine the proximity of the planned surgical trajectory to the listed arteries, veins, or nerves. Group them clearly, assess their status, and list clearance warnings (e.g., Safe, Warning: High Margin Variance, Critical Proximity!). Highlight why neural and arterial bundles require maximum clearance.

### 3. 🌀 Motion Drift & CV Tracking Stability Index
Analyze how a motion jitter of ${vitals.motionJitter}/3.0 translates into pixel-to-millimeter offset error. Discuss how the real-time stabilization algorithm compensating for heartbeat pulse (${vitals.heartRate} bpm) and breath fluctuation (${vitals.respiratoryRate}/min) keeps tracking margins safe, and what drift risks remain.

### 4. 🛡️ Autonomous Safety & Path-Planning Directives
Deliver a 4-bullet safety protocol checklist with critical steps to optimize execution:
- Specific guidance on laser coagulation levels for vascular structures in proximity.
- Suggestion to relocate, activate, or adjust path nodes to maximize clear distance from high-risk nerves.
- Compensation frequency or sensor feedback updates to tighten path stabilization bounds.
- Conditions under which a full telemetry manual safety override must trigger automatically.

Ensure a highly scientific, reassuring, yet strict technical clinical tone. No fluffy marketing text. Keep explanations precise and scannable.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      res.json({ text: response.text });
    } catch (error: any) {
      console.error("Gemini API Error in Surgical Console:", error);
      res.status(500).json({
        error: error.message || "An unexpected error occurred during risk assessment.",
      });
    }
  });

  // Setup Vite development server or serve built assets
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server mounted.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Static production assets mounted from:", distPath);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
