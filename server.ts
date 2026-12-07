import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import { cleanExtractedResumeText } from "./src/utils/documentTextExtractor.js";
import { dbStore } from "./src/server/databaseStore.js";
import { scrapeLiveJobs } from "./src/server/liveJobScraper.js";
import {
  buildStructuredOutreachBundle,
  normalizeOutreachPayload
} from "./src/utils/outreachGenerator.js";
import { buildSkillBubbleChartData } from "./src/utils/skillBubbleChartData.js";
import { buildSkillIndustryHeatmapData } from "./src/utils/skillHeatmapData.js";
import { buildJobSearchHistoryEntry } from "./src/utils/skillDemandTrends.ts";
import { processResumeDocumentUpload } from "./src/server/resumeProcessingService.ts";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  isValidEmailFormat,
  SESSION_COOKIE_NAME,
  parseCookieHeader,
  buildSessionCookie,
  buildClearSessionCookie,
  isTrustedCookieOrigin,
  verifyFirebaseIdToken,
} from "./src/server/authSecurity.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-4-hydrogen";
if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET?.trim()) {
  throw new Error("SESSION_SECRET must be configured in production");
}

let FIREBASE_WEB_API_KEY = "";
try {
  const fbCfgPath = path.join(__dirname, "firebase-applet-config.json");
  if (fs.existsSync(fbCfgPath)) {
    const parsedCfg = JSON.parse(fs.readFileSync(fbCfgPath, "utf-8"));
    FIREBASE_WEB_API_KEY = String(parsedCfg?.apiKey || "").trim();
  }
} catch {
  FIREBASE_WEB_API_KEY = "";
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function getBearerToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    return token || null;
  }
  return null;
}

function getSessionToken(req: express.Request): { token: string | null; viaCookie: boolean } {
  const bearer = getBearerToken(req);
  if (bearer) {
    return { token: bearer, viaCookie: false };
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function isSecureCookieContext(req: express.Request): boolean {
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return req.secure || proto.includes("https");
}

function resolveRequestUserId(req: express.Request): string {
  const { token } = getSessionToken(req);
  if (token) {
    const verified = verifySessionToken(token);
    if (verified?.sub) {
      return verified.sub;
    }
  }
  throw new Error("Authenticated session required");
}

async function runGeminiResumeAnalysis(
  ai: GoogleGenAI,
  resumeText: string,
  filename: string,
  targetJobDescription = ""
) {
  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: `Analyze the following candidate resume strictly and authentically. Do NOT fabricate skills or experience not supported by the text.
Filename: ${filename}
${targetJobDescription ? `Target Job Description:\n${targetJobDescription}\n` : ""}
Candidate Resume Text:
"""
${String(resumeText).slice(0, 12000)}
"""`,
    config: {
      systemInstruction:
        "You are an expert technical recruiter and ATS parsing intelligence engine. Extract only authentic candidate details and skills actually present in the resume text. Score the resume honestly from 0-100 across skills, quantifiable STAR impact, cloud/devops readiness, layout/structure, and keyword richness. Identify 2 to 4 concrete weaknesses/gaps in the resume and provide actionable fixes. Also select one weak or unquantified bullet from the resume and rewrite it using the STAR method with concrete impact.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          candidateName: { type: Type.STRING },
          email: { type: Type.STRING },
          phone: { type: Type.STRING },
          experienceYears: { type: Type.NUMBER },
          targetRole: { type: Type.STRING },
          aiExecutiveDiagnostic: { type: Type.STRING },
          overallScore: { type: Type.INTEGER },
          scoreRating: { type: Type.STRING },
          scores: {
            type: Type.OBJECT,
            properties: {
              skills: { type: Type.INTEGER },
              impact: { type: Type.INTEGER },
              devops: { type: Type.INTEGER },
              layout: { type: Type.INTEGER },
              keywords: { type: Type.INTEGER },
            },
          },
          categorizedSkills: {
            type: Type.OBJECT,
            properties: {
              languages: { type: Type.ARRAY, items: { type: Type.STRING } },
              frameworks: { type: Type.ARRAY, items: { type: Type.STRING } },
              cloud_devops: { type: Type.ARRAY, items: { type: Type.STRING } },
              databases: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
          gaps: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                severity: { type: Type.STRING },
                category: { type: Type.STRING },
                description: { type: Type.STRING },
                recommendation: { type: Type.STRING },
              },
            },
          },
          sampleRewrite: {
            type: Type.OBJECT,
            properties: {
              before: { type: Type.STRING },
              after: { type: Type.STRING },
            },
          },
        },
      },
    },
  });

  const rawJson = (response.text ?? "{}").trim();
  return JSON.parse(rawJson);
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "15mb" }));

  // CSRF check for cookie-authenticated mutations
  app.use((req, res, next) => {
    const method = req.method.toUpperCase();
    if (
      ["POST", "PUT", "PATCH", "DELETE"].includes(method) &&
      req.path.startsWith("/api/")
    ) {
      const { token, viaCookie } = getSessionToken(req);
      if (token && viaCookie && !isTrustedCookieOrigin(req.headers)) {
        res.status(403).json({
          ok: false,
          error: "Blocked untrusted cross-origin state change.",
        });
        return;
      }
    }
    next();
  });

  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  app.use("/api", (req, res, next) => {
    if (["/health", "/ai/status", "/auth/login", "/auth/register", "/auth/firebase", "/auth/google", "/auth/me", "/auth/logout"].includes(req.path)) {
      return next();
    }
    const { token } = getSessionToken(req);
    if (!token || !verifySessionToken(token)?.sub) {
      res.status(401).json({ ok: false, error: "Authentication required" });
      return;
    }
    next();
  });

  // Health & AI availability check
  app.get("/api/ai/status", (_req, res) => {
    const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
    res.json({
      ok: true,
      aiConfigured: hasKey,
      databaseActive: true,
      model: GEMINI_MODEL,
    });
  });

  // ============================================================================
  // AUTH & USER SESSION DATABASE ENDPOINTS (Enforced Authentication)
  // ============================================================================
  app.get("/api/auth/me", (req, res) => {
    const { token } = getSessionToken(req);
    const verified = token ? verifySessionToken(token) : null;
    if (!verified || !verified.sub) {
      res.status(200).json({
        ok: false,
        authenticated: false,
      });
      return;
    }
    const summary = dbStore.getDashboardSummary(verified.sub);
    res.json({
      ok: true,
      token,
      user: summary.user,
      profile: summary.profile,
      preferences: summary.preferences,
      resumes: summary.resumes,
      statistics: summary.statistics,
      searchHistory: summary.searchHistory || [],
    });
  });

  app.post("/api/auth/logout", (req, res) => {
    res.setHeader(
      "Set-Cookie",
      buildClearSessionCookie({ secure: isSecureCookieContext(req) })
    );
    res.json({ ok: true });
  });

  app.post("/api/auth/login", (req, res) => {
    const { email = "", password = "", rememberMe = true } = req.body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");

    if (!isValidEmailFormat(cleanEmail)) {
      res.status(400).json({ ok: false, error: "Please enter a valid email address." });
      return;
    }
    if (cleanPassword.length < 6) {
      res.status(400).json({ ok: false, error: "Password must be at least 6 characters long." });
      return;
    }

    const existing = dbStore.getUserAuthRecord(cleanEmail);
    if (!existing || !existing.passwordHash) {
      res.status(401).json({
        ok: false,
        error: "Invalid email or password. Create an account or continue with Google.",
      });
      return;
    }

    if (!verifyPassword(cleanPassword, existing.passwordHash)) {
      res.status(401).json({ ok: false, error: "Invalid email or password." });
      return;
    }

    const ttlSeconds = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
    const token = signSessionToken({
      sub: existing.id,
      email: cleanEmail,
      provider: "password",
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    });
    res.setHeader(
      "Set-Cookie",
      buildSessionCookie(token, {
        rememberMe: Boolean(rememberMe),
        secure: isSecureCookieContext(req),
      })
    );
    const summary = dbStore.getDashboardSummary(existing.id);
    res.json({
      ok: true,
      token,
      user: summary.user,
      profile: summary.profile,
      preferences: summary.preferences,
      resumes: summary.resumes,
      statistics: summary.statistics,
      searchHistory: summary.searchHistory || [],
    });
  });

  app.post("/api/auth/register", (req, res) => {
    const {
      email = "",
      password = "",
      name = "",
      profileData = {},
      rememberMe = true,
    } = req.body || {};
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    const cleanName = String(name || profileData?.name || "").trim();

    if (!isValidEmailFormat(cleanEmail)) {
      res.status(400).json({ ok: false, error: "Please provide a valid email address." });
      return;
    }
    if (cleanPassword.length < 6) {
      res.status(400).json({ ok: false, error: "Password must be at least 6 characters long." });
      return;
    }
    if (!cleanName) {
      res.status(400).json({ ok: false, error: "Please enter your full name." });
      return;
    }

    const existing = dbStore.getUserAuthRecord(cleanEmail);
    if (existing && existing.passwordHash) {
      res.status(409).json({
        ok: false,
        error: "An account with this email already exists. Please sign in instead.",
      });
      return;
    }

    const ensured = dbStore.ensureUserRecord(cleanEmail, cleanEmail, cleanName);
    const passwordHash = hashPassword(cleanPassword);
    dbStore.setUserPasswordHash(ensured.userId, passwordHash);

    if (profileData && typeof profileData === "object") {
      dbStore.updateProfile(ensured.userId, {
        ...profileData,
        name: cleanName,
        email: cleanEmail,
      });
    }
    const ttlSeconds = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
    const token = signSessionToken({
      sub: ensured.userId,
      email: cleanEmail,
      provider: "password",
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    });
    res.setHeader(
      "Set-Cookie",
      buildSessionCookie(token, {
        rememberMe: Boolean(rememberMe),
        secure: isSecureCookieContext(req),
      })
    );
    const summary = dbStore.getDashboardSummary(ensured.userId);
    res.json({
      ok: true,
      token,
      user: summary.user,
      profile: summary.profile,
      preferences: summary.preferences,
      resumes: summary.resumes,
      statistics: summary.statistics,
      searchHistory: summary.searchHistory || [],
    });
  });

  const handleFirebaseSessionSync = async (req: express.Request, res: express.Response) => {
    const {
      idToken = "",
      name = "",
      profileData = null,
      rememberMe = true,
      provider = "firebase",
    } = req.body || {};

    if (!idToken || typeof idToken !== "string") {
      res.status(401).json({
        ok: false,
        error: "A verified Firebase session token is required.",
      });
      return;
    }

    const verified = await verifyFirebaseIdToken(idToken, FIREBASE_WEB_API_KEY);
    if (!verified || !isValidEmailFormat(verified.email)) {
      res.status(401).json({
        ok: false,
        error: "Could not verify your Firebase authentication token. Please sign in again.",
      });
      return;
    }

    const cleanName =
      String(name || verified.name || "").trim() ||
      verified.email
        .split("@")[0]
        .replace(/[._-]/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const ensured = dbStore.ensureUserRecord(verified.email, verified.email, cleanName);
    dbStore.setUserAuthProvider(
      ensured.userId,
      String(provider || "firebase"),
      verified.uid
    );

    if (profileData && typeof profileData === "object") {
      dbStore.updateProfile(ensured.userId, {
        ...profileData,
        name: cleanName,
        email: verified.email,
      });
    }

    const ttlSeconds = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
    const token = signSessionToken({
      sub: ensured.userId,
      email: verified.email,
      provider: String(provider || "firebase"),
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    });
    res.setHeader(
      "Set-Cookie",
      buildSessionCookie(token, {
        rememberMe: Boolean(rememberMe),
        secure: isSecureCookieContext(req),
      })
    );
    const summary = dbStore.getDashboardSummary(ensured.userId);
    res.json({
      ok: true,
      token,
      user: summary.user,
      profile: summary.profile,
      preferences: summary.preferences,
      resumes: summary.resumes,
      statistics: summary.statistics,
      searchHistory: summary.searchHistory || [],
    });
  };

  app.post("/api/auth/firebase", handleFirebaseSessionSync);
  app.post("/api/auth/google", handleFirebaseSessionSync);

  // ============================================================================
  // REAL-TIME DASHBOARD SUMMARY, METRICS, SKILL EXTRACTIONS & CHARTS API
  // ============================================================================
  app.get("/api/dashboard/summary", (req, res) => {
    const userId = resolveRequestUserId(req);
    const resumeId = typeof req.query.resumeId === "string" ? req.query.resumeId : null;
    const customJdText = typeof req.query.customJdText === "string" ? req.query.customJdText : "";
    const filterMode = typeof req.query.filterMode === "string" ? req.query.filterMode : "extracted";

    const summary = dbStore.getDashboardSummary(userId, {
      resumeId,
      customJdText,
      filterMode,
    });
    res.json(summary);
  });

  app.get("/api/resumes", (req, res) => {
    const userId = resolveRequestUserId(req);
    const summary = dbStore.getDashboardSummary(userId);
    res.json({
      ok: true,
      userId: summary.userId,
      resumes: summary.resumes,
      activeResume: summary.activeResume,
      statistics: summary.statistics,
      profile: summary.profile,
      matchedJobs: summary.matchedJobs,
      lastSyncedAt: summary.lastSyncedAt,
    });
  });

  // Persist a pre-analyzed or edited resume record directly into the user's database
  app.post("/api/resumes", (req, res) => {
    const userId = resolveRequestUserId(req);
    const { resume } = req.body || {};
    if (!resume || typeof resume !== "object") {
      res.status(400).json({ ok: false, error: "Valid resume object is required." });
      return;
    }
    const saved = dbStore.analyzeAndSaveResume(userId, {
      rawText: resume.rawText || "",
      filename: resume.filename || "resume.pdf",
      tags: resume.tags || ["Draft"],
      existingRecord: resume,
    });
    res.json({
      ok: true,
      ...saved,
      lastSyncedAt: new Date().toISOString(),
    });
  });

  // Real-time Server-Side Resume Analysis + Skill Extraction + Database Persistence
  app.post("/api/resumes/analyze", async (req, res) => {
    const userId = resolveRequestUserId(req);
    const {
      resumeText = "",
      filename = "resume.pdf",
      tags = ["Targeted", "Draft"],
      targetJobDescription = "",
    } = req.body || {};

    if (!resumeText || String(resumeText).trim().length < 10) {
      res.status(400).json({ ok: false, error: "Please provide valid resume text for analysis." });
      return;
    }

    let aiAnalysis = null;
    const ai = getGeminiClient();
    if (ai) {
      try {
        aiAnalysis = await Promise.race([
          runGeminiResumeAnalysis(
            ai,
            String(resumeText),
            String(filename),
            String(targetJobDescription)
          ),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 2200)),
        ]);
      } catch {
        aiAnalysis = null;
      }
    }

    const saved = dbStore.analyzeAndSaveResume(userId, {
      rawText: String(resumeText),
      filename: String(filename),
      tags: Array.isArray(tags) ? tags : ["Targeted", "Draft"],
      aiAnalysis,
      aiModel: aiAnalysis ? GEMINI_MODEL : null,
    });

    res.json({
      ok: true,
      aiPowered: Boolean(aiAnalysis),
      ...saved,
      lastSyncedAt: new Date().toISOString(),
    });
  });

  // Dedicated Backend Resume Text Extraction Service (PDF / DOCX -> Validated Text & Document Metadata)
  app.post("/api/resumes/extract-text", async (req, res) => {
    const { token } = getSessionToken(req);
    const verified = token ? verifySessionToken(token) : null;
    if (!verified || !verified.sub) {
      res.status(401).json({
        ok: false,
        error: "Please sign in to upload and extract text from resumes.",
      });
      return;
    }

    const { filename = "resume.pdf", mimeType = "", base64Data = "" } = req.body || {};
    const ai = getGeminiClient();

    try {
      const extraction = await processResumeDocumentUpload(
        { filename, mimeType, base64Data },
        {
          pdfOcrFallback: ai
            ? async (cleanPdfBase64: string) => {
                const geminiExtract = await Promise.race([
                  ai.models.generateContent({
                    model: GEMINI_MODEL,
                    contents: [
                      {
                        inlineData: {
                          mimeType: "application/pdf",
                          data: cleanPdfBase64,
                        },
                      },
                      "Extract the complete, exact plain text of this resume document preserving reading order, line breaks, candidate name, contact info, skills, experience bullets, projects, and education. Output only the extracted plain resume text with no markdown fences or commentary.",
                    ],
                  }),
                  new Promise<null>((resolve) => setTimeout(() => resolve(null), 20000)),
                ]);
                return geminiExtract?.text ?? null;
              }
            : undefined,
        }
      );

      if (!extraction.ok) {
        res.status(extraction.statusCode).json({
          ok: false,
          error: extraction.error,
        });
        return;
      }

      res.json(extraction);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to extract text from resume document.";
      res.status(500).json({ ok: false, error: msg });
    }
  });

  // Direct PDF / DOCX Upload -> Validated Text Extraction & Structured Resume Analysis -> Database Persistence
  app.post("/api/resumes/upload-file", async (req, res) => {
    const { token } = getSessionToken(req);
    const verified = token ? verifySessionToken(token) : null;
    if (!verified || !verified.sub) {
      res.status(401).json({
        ok: false,
        error: "Please sign in to upload and analyze resumes.",
      });
      return;
    }
    const userId = verified.sub;
    const {
      filename = "resume.pdf",
      mimeType = "",
      base64Data = "",
      tags = ["Targeted", "Draft"],
      targetJobDescription = "",
    } = req.body || {};

    try {
      const ai = getGeminiClient();
      const extraction = await processResumeDocumentUpload(
        { filename, mimeType, base64Data },
        {
          pdfOcrFallback: ai
            ? async (cleanPdfBase64: string) => {
                const geminiExtract = await Promise.race([
                  ai.models.generateContent({
                    model: GEMINI_MODEL,
                    contents: [
                      {
                        inlineData: {
                          mimeType: "application/pdf",
                          data: cleanPdfBase64,
                        },
                      },
                      "Extract the complete, exact plain text of this resume document preserving reading order, line breaks, candidate name, contact info, skills, experience bullets, projects, and education. Output only the extracted plain resume text with no markdown fences or commentary.",
                    ],
                  }),
                  new Promise<null>((resolve) => setTimeout(() => resolve(null), 20000)),
                ]);
                return geminiExtract?.text ?? null;
              }
            : undefined,
        }
      );

      if (!extraction.ok) {
        res.status(extraction.statusCode).json({
          ok: false,
          error: extraction.error,
        });
        return;
      }

      const extractedText = extraction.text;
      let aiAnalysis = null;

      // Run Gemini structured resume analysis on extracted PDF/DOCX text
      if (ai) {
        try {
          aiAnalysis = await Promise.race([
            runGeminiResumeAnalysis(
              ai,
              extractedText,
              extraction.filename,
              String(targetJobDescription)
            ),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 12000)),
          ]);
        } catch {
          aiAnalysis = null;
        }
      }

      const saved = dbStore.analyzeAndSaveResume(userId, {
        rawText: extractedText,
        filename: extraction.filename,
        tags: Array.isArray(tags) ? tags : ["Targeted", "Draft"],
        aiAnalysis,
        aiModel: aiAnalysis ? GEMINI_MODEL : null,
      });

      res.json({
        ok: true,
        aiPowered: Boolean(aiAnalysis),
        model: aiAnalysis ? GEMINI_MODEL : null,
        extractedText,
        extractionMeta: {
          filename: extraction.filename,
          format: extraction.format,
          byteLength: extraction.byteLength,
          charCount: extraction.charCount,
          wordCount: extraction.wordCount,
          lineCount: extraction.lineCount,
          sectionsDetected: extraction.sectionsDetected,
          previewLines: extraction.previewLines,
          extractionMethod: extraction.extractionMethod,
          processingMs: extraction.processingMs,
        },
        ...saved,
        lastSyncedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to parse and analyze resume file";
      res.status(500).json({ ok: false, error: msg });
    }
  });

  // Toggle or update tags on a resume in the database
  app.post("/api/resumes/:id/tags", (req, res) => {
    const userId = resolveRequestUserId(req);
    const resumeId = req.params.id;
    const { tagLabel = "Targeted" } = req.body || {};
    const result = dbStore.toggleResumeTag(userId, resumeId, String(tagLabel));
    res.json({
      ok: true,
      ...result,
      lastSyncedAt: new Date().toISOString(),
    });
  });

  app.put("/api/resumes/:id/tags", (req, res) => {
    const userId = resolveRequestUserId(req);
    const resumeId = req.params.id;
    const { tags = [] } = req.body || {};
    const result = dbStore.updateResumeTags(userId, resumeId, Array.isArray(tags) ? tags : []);
    res.json({
      ok: true,
      ...result,
      lastSyncedAt: new Date().toISOString(),
    });
  });

  // Save a chronological rewrite version in the database
  app.post("/api/resumes/:id/version", (req, res) => {
    const userId = resolveRequestUserId(req);
    const resumeId = req.params.id;
    const result = dbStore.saveResumeRewriteVersion(userId, resumeId, req.body || {});
    res.json({
      ok: true,
      ...result,
      lastSyncedAt: new Date().toISOString(),
    });
  });

  // Restore a historical resume version in the database
  app.post("/api/resumes/:id/restore", (req, res) => {
    const userId = resolveRequestUserId(req);
    const resumeId = req.params.id;
    const result = dbStore.restoreResumeVersion(userId, resumeId);
    res.json({
      ok: true,
      ...result,
      lastSyncedAt: new Date().toISOString(),
    });
  });

  // Delete a resume from the database
  app.delete("/api/resumes/:id", (req, res) => {
    const userId = resolveRequestUserId(req);
    const resumeId = req.params.id;
    const result = dbStore.deleteResume(userId, resumeId);
    res.json({
      ok: true,
      ...result,
      lastSyncedAt: new Date().toISOString(),
    });
  });

  // Real-time D3 Chart Data Endpoints backed by Database Resumes
  app.post("/api/charts/skill-bubbles", (req, res) => {
    const userId = resolveRequestUserId(req);
    const { resumeId = null, customJdText = "", filterMode = "extracted", activeResume = null } = req.body || {};
    const userResumes = dbStore.getUserResumes(userId);
    const targetResume =
      (resumeId && userResumes.find((r: { id?: string }) => r.id === resumeId)) ||
      activeResume ||
      userResumes[0] ||
      null;

    const skillBubbleData = buildSkillBubbleChartData(targetResume, customJdText, filterMode);
    res.json({
      ok: true,
      skillBubbleData,
      lastSyncedAt: new Date().toISOString(),
    });
  });

  app.post("/api/charts/skill-heatmap", (req, res) => {
    const userId = resolveRequestUserId(req);
    const { resumeId = null, activeResume = null } = req.body || {};
    const userResumes = dbStore.getUserResumes(userId);
    const targetResume =
      (resumeId && userResumes.find((r: { id?: string }) => r.id === resumeId)) ||
      activeResume ||
      userResumes[0] ||
      null;

    const skillHeatmapData = buildSkillIndustryHeatmapData(targetResume, userResumes, "all");
    res.json({
      ok: true,
      skillHeatmapData,
      lastSyncedAt: new Date().toISOString(),
    });
  });

  // ============================================================================
  // LIVE MULTI-SOURCE LINKEDIN & TECH JOB SCRAPER + USER-SCOPED SKILL MATCHING
  // ============================================================================
  app.get("/api/jobs", async (req, res) => {
    const userId = resolveRequestUserId(req);
    const role = typeof req.query.role === "string" && req.query.role.trim()
      ? req.query.role.trim()
      : dbStore.ensureUserRecord(userId).profile?.target_role &&
        dbStore.ensureUserRecord(userId).profile.target_role !== "Awaiting Resume Upload"
      ? dbStore.ensureUserRecord(userId).profile.target_role
      : "Software Engineer";
    const location = typeof req.query.location === "string" && req.query.location.trim()
      ? req.query.location.trim()
      : "India";
    const count = Math.min(40, Math.max(10, Number(req.query.count) || 20));
    const page = Math.max(0, Number(req.query.page) || 0);

    const userResumes = dbStore.getUserResumes(userId);
    const activeResume = userResumes[0] || null;
    const userSkills = Array.isArray(activeResume?.skills?.all)
      ? activeResume.skills.all
      : dbStore.ensureUserRecord(userId).profile?.skills || [];
    const savedSet = new Set(
      dbStore.getSavedJobs(userId).map((j: { id?: string; job_id?: string }) => j.id || j.job_id)
    );

    const scraped = await scrapeLiveJobs({
      role,
      location,
      count,
      page,
      userSkills,
      savedJobIds: savedSet,
      fallbackBenchmarks: [],
    });

    res.json({
      ok: true,
      jobs: scraped.jobs,
      page: scraped.page,
      hasMore: scraped.hasMore,
      totalScraped: scraped.totalScraped,
      liveSourcesActive: scraped.liveSourcesActive,
      sourceBreakdown: scraped.sourceBreakdown,
      query: scraped.query,
    });
  });

  app.post("/api/jobs/search", async (req, res) => {
    const userId = resolveRequestUserId(req);
    const { role = "Software Engineer", location = "India", count = 20, page = 0 } = req.body || {};

    const userResumes = dbStore.getUserResumes(userId);
    const activeResume = userResumes[0] || null;
    const userSkills = Array.isArray(activeResume?.skills?.all)
      ? activeResume.skills.all
      : dbStore.ensureUserRecord(userId).profile?.skills || [];
    const savedSet = new Set(
      dbStore.getSavedJobs(userId).map((j: { id?: string; job_id?: string }) => j.id || j.job_id)
    );

    const scraped = await scrapeLiveJobs({
      role: String(role || "Software Engineer"),
      location: String(location || "India"),
      count: Math.min(40, Math.max(10, Number(count) || 20)),
      page: Math.max(0, Number(page) || 0),
      userSkills,
      savedJobIds: savedSet,
      fallbackBenchmarks: [],
    });

    let searchHistory = dbStore.getJobSearchHistory(userId);
    if (Number(page) === 0 && Array.isArray(scraped.jobs) && scraped.jobs.length > 0) {
      const historyEntry = buildJobSearchHistoryEntry(
        String(role || "Software Engineer"),
        String(location || "India"),
        scraped.jobs,
        userSkills
      );
      searchHistory = dbStore.recordJobSearchHistory(userId, historyEntry);
    }

    res.json({
      ok: true,
      jobs: scraped.jobs,
      page: scraped.page,
      hasMore: scraped.hasMore,
      totalScraped: scraped.totalScraped,
      liveSourcesActive: scraped.liveSourcesActive,
      sourceBreakdown: scraped.sourceBreakdown,
      query: scraped.query,
      searchHistory,
    });
  });

  app.get("/api/jobs/search-history", (req, res) => {
    const userId = resolveRequestUserId(req);
    const searchHistory = dbStore.getJobSearchHistory(userId);
    res.json({
      ok: true,
      searchHistory,
    });
  });

  app.get("/api/jobs/saved", (req, res) => {
    const userId = resolveRequestUserId(req);
    res.json({ ok: true, savedJobs: dbStore.getSavedJobs(userId) });
  });

  app.post("/api/jobs/saved/toggle", (req, res) => {
    const userId = resolveRequestUserId(req);
    const { job, jobId } = req.body || {};
    const result = dbStore.toggleSaveJob(userId, job || jobId);
    res.json(result);
  });

  app.get("/api/applications", (req, res) => {
    const userId = resolveRequestUserId(req);
    res.json({ ok: true, applications: dbStore.getApplications(userId) });
  });

  app.post("/api/applications", (req, res) => {
    const userId = resolveRequestUserId(req);
    const created = dbStore.createApplication(userId, req.body || {});
    res.json({ ok: true, application: created });
  });

  app.patch("/api/applications/:id", (req, res) => {
    const userId = resolveRequestUserId(req);
    const updated = dbStore.updateApplicationStatus(userId, req.params.id, req.body?.status || "Applied");
    res.json({ ok: true, application: updated });
  });

  app.delete("/api/applications/:id", (req, res) => {
    const userId = resolveRequestUserId(req);
    const result = dbStore.deleteApplication(userId, req.params.id);
    res.json(result);
  });

  app.put("/api/profile", (req, res) => {
    const userId = resolveRequestUserId(req);
    const profile = dbStore.updateProfile(userId, req.body || {});
    res.json({ ok: true, profile });
  });

  app.put("/api/preferences", (req, res) => {
    const userId = resolveRequestUserId(req);
    const preferences = dbStore.updatePreferences(userId, req.body || {});
    res.json({ ok: true, preferences });
  });

  // ============================================================================
  // DOCUMENT PARSING & AI ENDPOINTS
  // ============================================================================
  app.post("/api/parse-document", async (req, res) => {
    const { filename = "resume.pdf", mimeType = "", base64Data = "" } = req.body || {};
    if (!base64Data) {
      res.status(400).json({ ok: false, text: "", error: "No document data provided." });
      return;
    }

    const lowerName = String(filename).toLowerCase();
    if (lowerName.endsWith(".pdf") || lowerName.endsWith(".docx")) {
      const ai = getGeminiClient();
      const extraction = await processResumeDocumentUpload(
        { filename, mimeType, base64Data },
        {
          pdfOcrFallback: ai
            ? async (cleanPdfBase64: string) => {
                const geminiRes = await Promise.race([
                  ai.models.generateContent({
                    model: GEMINI_MODEL,
                    contents: [
                      {
                        inlineData: {
                          mimeType: "application/pdf",
                          data: cleanPdfBase64,
                        },
                      },
                      "Extract the complete, exact plain text of this resume document preserving reading order, line breaks, contact info, skills, experience bullets, projects, and education. Output only the extracted plain resume text with no markdown fences or commentary.",
                    ],
                  }),
                  new Promise<null>((resolve) => setTimeout(() => resolve(null), 20000)),
                ]);
                return geminiRes?.text ?? null;
              }
            : undefined,
        }
      );

      if (!extraction.ok) {
        res.status(extraction.statusCode).json({
          ok: false,
          text: "",
          error: extraction.error,
        });
        return;
      }

      res.json(extraction);
      return;
    }

    try {
      const buffer = Buffer.from(String(base64Data), "base64");
      if (buffer.byteLength > 10 * 1024 * 1024) {
        res.status(413).json({ ok: false, text: "", error: "Document exceeds 10 MB size limit." });
        return;
      }
      const extractedText = cleanExtractedResumeText(buffer.toString("utf-8"));
      res.json({
        ok: Boolean(extractedText && extractedText.trim().length > 0),
        filename,
        text: extractedText,
        charCount: extractedText.length,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to parse document";
      res.status(500).json({ ok: false, text: "", error: msg });
    }
  });

  app.post("/api/ai/analyze-resume", async (req, res) => {
    const { resumeText = "", filename = "resume.pdf", targetJobDescription = "" } = req.body || {};
    if (!resumeText || String(resumeText).trim().length < 15) {
      res.status(400).json({ error: "Please provide valid resume text for AI analysis." });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(200).json({
        ok: false,
        error: "GEMINI_API_KEY is not configured in Settings > Secrets.",
        fallback: true,
      });
      return;
    }

    try {
      const parsed = await runGeminiResumeAnalysis(
        ai,
        String(resumeText),
        String(filename),
        String(targetJobDescription)
      );
      res.json({
        ok: true,
        aiPowered: true,
        model: GEMINI_MODEL,
        analysis: parsed,
      });
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : "AI resume analysis failed";
      res.status(200).json({ ok: false, error: errMsg, fallback: true });
    }
  });

  app.post("/api/ai/fix-resume", async (req, res) => {
    const {
      resumeText = "",
      candidateName = "Candidate",
      targetRole = "Software Engineer",
      gaps = [],
      missingKeywords = [],
    } = req.body || {};

    if (!resumeText || String(resumeText).trim().length < 10) {
      res.status(400).json({ error: "Resume text is required for AI optimization." });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(200).json({
        ok: false,
        error: "GEMINI_API_KEY is not configured in Settings > Secrets.",
        fallback: true,
      });
      return;
    }

    try {
      const gapTitles = Array.isArray(gaps)
        ? gaps
            .map(
              (g: { title?: string; recommendation?: string }) =>
                `${g.title || ""}: ${g.recommendation || ""}`
            )
            .join("\n- ")
        : "";
      const kwList = Array.isArray(missingKeywords) ? missingKeywords.slice(0, 8).join(", ") : "";

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Optimize and rewrite this candidate's resume to fix its ATS and impact weaknesses while keeping the candidate's real identity, companies, and timeline authentic.
Candidate: ${candidateName}
Target Role: ${targetRole}
Identified Weaknesses to Fix:
- ${gapTitles || "Strengthen passive bullets with measurable STAR outcomes and clear section headers."}
${kwList ? `Relevant Role Keywords to Integrate Naturally (if applicable): ${kwList}` : ""}

Original Resume Text:
"""
${String(resumeText).slice(0, 12000)}
"""`,
        config: {
          systemInstruction:
            "You are an elite executive resume writer and ATS optimization specialist. Rewrite the resume so it has clean ATS section headers (PROFESSIONAL SUMMARY, TECHNICAL SKILLS, PROFESSIONAL EXPERIENCE, EDUCATION), strong action verbs, and quantified STAR-method bullet points. Preserve the candidate's real name, contact info, employers, and core background. Return JSON with the full optimized resume text, a summary of improvements made, and 3 key bullet upgrades.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              optimizedResumeText: { type: Type.STRING },
              improvementSummary: { type: Type.STRING },
              addedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              bulletUpgrades: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    before: { type: Type.STRING },
                    after: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const rawJson = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson);
      res.json({
        ok: true,
        aiPowered: true,
        model: GEMINI_MODEL,
        result: parsed,
      });
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : "AI resume optimization failed";
      res.status(200).json({ ok: false, error: errMsg, fallback: true });
    }
  });

  app.post("/api/ai/cover-letter", async (req, res) => {
    const {
      resumeText = "",
      candidateName = "Candidate",
      targetRole = "Software Engineer",
      companyName = "Target Company",
      hiringManager = "Hiring Team",
      jdText = "",
      tone = "technical",
      skills = [],
    } = req.body || {};

    const ai = getGeminiClient();
    if (!ai) {
      res.status(200).json({
        ok: false,
        error: "GEMINI_API_KEY is not configured in Settings > Secrets.",
        fallback: true,
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Write a highly personalized, authentic cover letter for ${candidateName} applying for the ${targetRole} position at ${companyName} (addressed to ${hiringManager}).
Desired Tone: ${tone}
Candidate Verified Skills: ${Array.isArray(skills) ? skills.join(", ") : ""}
Candidate Resume Summary/Text:
"""
${String(resumeText).slice(0, 6000)}
"""
Target Job Description:
"""
${String(jdText).slice(0, 6000)}
"""`,
        config: {
          systemInstruction:
            "You are a senior career strategist. Write a compelling, non-generic 3-4 paragraph cover letter connecting the candidate's actual technical achievements and skills to the company's job description. Return JSON containing subjectLine, coverLetterText, and matchedHighlights.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subjectLine: { type: Type.STRING },
              coverLetterText: { type: Type.STRING },
              matchedHighlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const rawJson = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson);
      res.json({
        ok: true,
        aiPowered: true,
        model: GEMINI_MODEL,
        result: parsed,
      });
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : "AI cover letter generation failed";
      res.status(200).json({ ok: false, error: errMsg, fallback: true });
    }
  });

  // Full Multi-Channel Outreach & Cover Letter Generator (Cold Email, LinkedIn Note, LinkedIn DM, Cover Letter)
  app.post("/api/ai/outreach", async (req, res) => {
    const userId = resolveRequestUserId(req);
    const userResumes = dbStore.getUserResumes(userId);
    const latestResume = userResumes[0] || null;
    const payload = req.body || {};
    const ctx = normalizeOutreachPayload(payload, latestResume);

    let aiOverrides = null;
    const ai = getGeminiClient();
    if (ai) {
      try {
        const aiRes = await Promise.race([
          ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: `Generate a complete, authentic, company-specific recruiter outreach & cover letter bundle for the following candidate and opportunity:
Candidate Name: ${ctx.candidateName}
Candidate Email: ${ctx.candidateEmail || "Not provided"}
Candidate Phone: ${ctx.candidatePhone || "Not provided"}
Experience: ${ctx.experienceYears} years
Verified Skills: ${ctx.skills.join(", ") || "Software Engineering"}
${ctx.topBullets.length > 0 ? `Key Resume Achievements:\n- ${ctx.topBullets.join("\n- ")}` : ""}
Target Company: ${ctx.companyName}
Target Job Role: ${ctx.jobRole}
Recipient / Hiring Manager: ${ctx.hrName} (${ctx.hrRole})
Desired Tone: ${ctx.tone}
${ctx.jobDescription ? `Target Job Description:\n${ctx.jobDescription.slice(0, 4000)}` : ""}`,
            config: {
              systemInstruction:
                "You are an executive career strategist and recruiter copywriter. Generate 4 distinct, authentic, non-generic outreach artifacts grounded strictly in the candidate's real skills and target company: 1) email_subject (sharp, specific subject line), 2) email_body (concise 140-200 word cold email with clear value proposition and call to action), 3) linkedin_connection_note (MUST be strictly under 285 characters), 4) linkedin_follow_up (engaging 100-150 word LinkedIn InMail/DM), and 5) cover_letter (complete 4-paragraph ATS-ready cover letter with salutation and signature). Return strictly JSON matching the schema.",
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  email_subject: { type: Type.STRING },
                  email_body: { type: Type.STRING },
                  linkedin_connection_note: { type: Type.STRING },
                  linkedin_follow_up: { type: Type.STRING },
                  cover_letter: { type: Type.STRING },
                },
              },
            },
          }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
        ]);

        if (aiRes?.text) {
          const parsed = JSON.parse(aiRes.text.trim());
          if (parsed && (parsed.email_body || parsed.cover_letter)) {
            aiOverrides = parsed;
          }
        }
      } catch {
        aiOverrides = null;
      }
    }

    const bundle = buildStructuredOutreachBundle(payload, latestResume, aiOverrides);
    res.json(bundle);
  });

  // Mount Vite in development or static dist in production
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: "spa",
    });

    // HMR/WebSocket is disabled in this preview runtime. Serve a zero-WebSocket
    // /@vite/client shim so transformed CSS/JS modules keep full style injection
    // without opening a failing WebSocket connection or triggering unhandled rejections.
    app.get("/@vite/client", (_req, res) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.send(`const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*all}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`HireLogix Full-Stack AI & Database Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
