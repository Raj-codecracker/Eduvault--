import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ChatRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(4000),
      })
    )
    .max(20)
    .default([]),
  context: z
    .object({
      userRole: z.string().max(40),
      userName: z.string().max(120),
      department: z.string().max(120),
      enrollmentId: z.string().max(40).optional(),
      attendancePercent: z.number().optional(),
      gpa: z.number().optional(),
      pendingRequestsCount: z.number().optional(),
      recentRequests: z
        .array(
          z.object({
            requestCode: z.string(),
            serviceType: z.string(),
            status: z.string(),
            assignedRole: z.string(),
          })
        )
        .max(10)
        .default([]),
      pendingFeesTotal: z.number().optional(),
      documentCount: z.number().optional(),
      availableServices: z.array(z.string()).max(20).default([]),
    })
    .optional(),
});

const ClassifyDocSchema = z.object({
  fileName: z.string().min(1).max(200),
  title: z.string().max(200).optional(),
  textExcerpt: z.string().max(4000).optional(),
});

const InsightsRequestSchema = z.object({
  departmentSummary: z.array(
    z.object({
      department: z.string(),
      pendingRequests: z.number(),
      avgResolutionDays: z.number(),
      pendingVerifications: z.number(),
      openComplaints: z.number(),
    })
  ),
  topComplaintCategories: z.array(
    z.object({
      category: z.string(),
      count: z.number(),
    })
  ),
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use('/api', (req, res, next) => {
    const requestOrigin = req.headers.origin?.replace(/\/+$/, '');
    if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', requestOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'EduVault API' });
  });

  app.post('/api/ai/chat', async (req, res) => {
    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid chat request payload.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable live AI responses.',
      });
    }

    const { message, history, context } = parsed.data;

    const systemInstruction = [
      'You are the EduVault Institutional AI Assistant inside EduVault, a centralised student digital platform.',
      'Your role is strictly advisory and informational: explain institutional services, help students locate documents, clarify application steps, summarize authorized academic and request status context provided below, and guide users to the right module.',
      'CRITICAL GUARDRAILS: You cannot approve or reject service requests, modify grades/attendance, mark fees as paid, verify identity documents, or access records outside the authorized context supplied in this prompt.',
      'Be concise, structured, accurate, and polite. Use plain text or light bullet points.',
      context
        ? `Authorized User Context:\n${JSON.stringify(context, null, 2)}`
        : 'No extra user context supplied.',
    ].join('\n\n');

    const contents = [
      ...history.map((item) => ({
        role: item.role === 'user' ? 'user' : 'model',
        parts: [{ text: item.text }],
      })),
      { role: 'user', parts: [{ text: message }] },
    ];

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });

      return res.json({
        reply: response.text ?? 'I could not generate a response for that query.',
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Upstream AI error';
      console.error('EduVault AI chat error:', msg);
      return res.status(502).json({
        error: `AI Assistant request failed: ${msg}`,
      });
    }
  });

  app.post('/api/ai/classify-document', async (req, res) => {
    const parsed = ClassifyDocSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid document classification payload.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to use Smart Document Classification.',
      });
    }

    const { fileName, title, textExcerpt } = parsed.data;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze this student document upload metadata and suggest the best vault category, a concise summary, and any potential missing verification fields. Never claim the document is legally authentic—staff verification is always required.\nFile Name: ${fileName}\nTitle: ${title || 'Untitled'}\nExcerpt: ${textExcerpt || 'None provided'}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedCategory: {
                type: Type.STRING,
                enum: [
                  'Identity',
                  'Marksheet',
                  'Certificate',
                  'Fee Receipt',
                  'Admission',
                  'Internship',
                  'Other',
                ],
              },
              extractedSummary: { type: Type.STRING },
              missingFields: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              confidenceNote: { type: Type.STRING },
            },
            required: ['suggestedCategory', 'extractedSummary', 'missingFields', 'confidenceNote'],
          },
        },
      });

      const result = JSON.parse((response.text ?? '{}').trim());
      return res.json(result);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Classification failed';
      console.error('EduVault AI classify error:', msg);
      return res.status(502).json({ error: `Document classification failed: ${msg}` });
    }
  });

  app.post('/api/ai/insights', async (req, res) => {
    const parsed = InsightsRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid insights payload.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to generate AI Administrative Insights.',
      });
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Provide concise operational insights for university administrators based strictly on these aggregated department metrics:\n${JSON.stringify(parsed.data, null, 2)}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING },
              bottlenecks: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['executiveSummary', 'bottlenecks', 'recommendations'],
          },
        },
      });

      const result = JSON.parse((response.text ?? '{}').trim());
      return res.json(result);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Insights failed';
      console.error('EduVault AI insights error:', msg);
      return res.status(502).json({ error: `Insights generation failed: ${msg}` });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduVault server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EduVault server:', err);
  process.exit(1);
});
