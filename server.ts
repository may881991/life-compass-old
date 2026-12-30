import express from 'express';
import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({limit: '2mb'}));

const MODEL_ID = 'gemini-helium';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
}

function getErrorStatus(err: unknown): {status: number; message: string} {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {status: 503, message: 'AI Coach service requires a GEMINI_API_KEY in Settings > Secrets.'};
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {status: 403, message: 'Invalid or unauthorized Gemini API key. Please check Settings > Secrets.'};
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {status: 429, message: 'Rate limit reached. Please pause briefly and try again.'};
  }
  return {status: 500, message: raw || 'Unable to reach AI Life Coach.'};
}

interface AuthorizedContextPayload {
  userName?: string;
  vision?: {statement?: string; mission?: string; coreValues?: string[]};
  goals?: Array<{title: string; category: string; horizon: string; progress: number; targetDate?: string; priority: string}>;
  tasks?: Array<{title: string; completed: boolean; priority: string; isTopPriority?: boolean; dueDate?: string}>;
  habits?: Array<{name: string; streak: number; completedToday: boolean; category: string}>;
  journalSummary?: Array<{date: string; type: string; mood: string; energy: number; excerpt: string}>;
  astrology?: {sunSign?: string; moonSign?: string; risingSign?: string; currentMoonPhase?: string; activeRetrogrades?: string[]};
}

function formatAuthorizedContext(ctx?: AuthorizedContextPayload): string {
  if (!ctx) return 'No workspace modules were authorized for this request.';
  const sections: string[] = [];

  if (ctx.userName) {
    sections.push(`User Name: ${ctx.userName}`);
  }
  if (ctx.vision) {
    sections.push(
      `[Authorized: Life Vision]\nVision: ${ctx.vision.statement || 'Not set'}\nMission: ${ctx.vision.mission || 'Not set'}\nCore Values: ${(ctx.vision.coreValues || []).join(', ') || 'Not set'}`
    );
  }
  if (ctx.goals && ctx.goals.length > 0) {
    const list = ctx.goals
      .slice(0, 12)
      .map((g) => `- ${g.title} (${g.category}, ${g.horizon}, ${g.progress}% complete, priority: ${g.priority}${g.targetDate ? `, due ${g.targetDate}` : ''})`)
      .join('\n');
    sections.push(`[Authorized: Active Goals]\n${list}`);
  }
  if (ctx.tasks && ctx.tasks.length > 0) {
    const list = ctx.tasks
      .slice(0, 15)
      .map((t) => `- [${t.completed ? 'Done' : 'Open'}] ${t.title} (priority: ${t.priority}${t.isTopPriority ? ', Top-3 Today' : ''}${t.dueDate ? `, due ${t.dueDate}` : ''})`)
      .join('\n');
    sections.push(`[Authorized: Tasks]\n${list}`);
  }
  if (ctx.habits && ctx.habits.length > 0) {
    const list = ctx.habits
      .slice(0, 12)
      .map((h) => `- ${h.name} (${h.category}, streak: ${h.streak} days, today: ${h.completedToday ? 'completed' : 'pending'})`)
      .join('\n');
    sections.push(`[Authorized: Habits]\n${list}`);
  }
  if (ctx.journalSummary && ctx.journalSummary.length > 0) {
    const list = ctx.journalSummary
      .slice(0, 5)
      .map((j) => `- ${j.date} (${j.type}, mood: ${j.mood}, energy: ${j.energy}/5): ${j.excerpt}`)
      .join('\n');
    sections.push(`[Authorized: Recent Journal Context]\n${list}`);
  }
  if (ctx.astrology) {
    sections.push(
      `[Authorized: Interpretive Astrology Themes]\nSun: ${ctx.astrology.sunSign || 'Unspecified'}, Moon: ${ctx.astrology.moonSign || 'Unspecified'}, Rising: ${ctx.astrology.risingSign || 'Unspecified'}\nCurrent Moon Phase: ${ctx.astrology.currentMoonPhase || 'Unspecified'}\nActive Retrogrades: ${(ctx.astrology.activeRetrogrades || []).join(', ') || 'None'}`
    );
  }

  return sections.length > 0 ? sections.join('\n\n') : 'No workspace modules were authorized for this request.';
}

const COACH_SYSTEM_BASE = `You are the LIFE COMPASS AI Life Coach — a calm, thoughtful, practical personal planning and self-development partner.
Core principles:
1. Use ONLY the user-authorized workspace context provided below. Never invent private data that was not shared.
2. Focus on clarity, realistic next steps, habit sustainability, and self-awareness.
3. Never make deterministic predictions about the future, medical/legal/financial diagnoses, or high-impact personal life decisions on behalf of the user. Frame astrology strictly as reflective metaphor and personal contemplation, never scientific prediction.
4. Keep advice concise, grounded, warm, and structured with clear actionable steps.`;

app.get('/api/health', (_req, res) => {
  res.json({ok: true, service: 'life-compass-api'});
});

// Multi-turn streaming AI Life Coach chat
app.post('/api/coach/chat', async (req, res) => {
  try {
    const {messages, authorizedContext} = req.body as {
      messages?: Array<{role: 'user' | 'assistant'; content: string}>;
      authorizedContext?: AuthorizedContextPayload;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({error: 'Messages array is required.'});
      return;
    }

    const ai = getGeminiClient();
    const contextBlock = formatAuthorizedContext(authorizedContext);
    const systemInstruction = `${COACH_SYSTEM_BASE}\n\nUSER-AUTHORIZED CONTEXT:\n${contextBlock}`;

    const recentMessages = messages.slice(-14);
    const input = recentMessages.map((msg) =>
      msg.role === 'user'
        ? {type: 'user_input' as const, content: [{type: 'text' as const, text: String(msg.content || '').slice(0, 4000)}]}
        : {type: 'model_output' as const, content: [{type: 'text' as const, text: String(msg.content || '').slice(0, 4000)}]}
    );

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const stream = await ai.interactions.create({
      model: MODEL_ID,
      input,
      system_instruction: systemInstruction,
      generation_config: {thinking_level: 'low'},
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({text: event.delta.text})}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({done: true})}\n\n`);
    res.end();
  } catch (err) {
    const {status, message} = getErrorStatus(err);
    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({error: message})}\n\n`);
      res.end();
    } else {
      res.status(status).json({error: message});
    }
  }
});

// Structured Goal Breakdown into Project + Milestones + Tasks
app.post('/api/coach/breakdown', async (req, res) => {
  try {
    const {goalTitle, goalDescription, category, targetDate, horizon} = req.body as {
      goalTitle?: string;
      goalDescription?: string;
      category?: string;
      targetDate?: string;
      horizon?: string;
    };

    if (!goalTitle?.trim()) {
      res.status(400).json({error: 'Goal title is required.'});
      return;
    }

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: MODEL_ID,
      system_instruction: `${COACH_SYSTEM_BASE}\nBreak the user's goal into a realistic, focused project plan with 3 milestones and 5 concrete, achievable tasks.`,
      input: `Goal: ${goalTitle}\nCategory: ${category || 'Personal Development'}\nHorizon: ${horizon || 'Quarterly'}\nTarget Date: ${targetDate || 'Flexible'}\nDescription: ${goalDescription || 'None provided'}`,
      generation_config: {thinking_level: 'low'},
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            projectTitle: {type: 'string', description: 'Concise action-oriented project title'},
            projectSummary: {type: 'string', description: '1-2 sentence execution strategy'},
            milestones: {
              type: 'array',
              items: {type: 'string'},
              description: '3 sequential milestone titles',
            },
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: {type: 'string'},
                  priority: {type: 'string', enum: ['High', 'Medium', 'Low']},
                  effortMinutes: {type: 'integer'},
                },
                required: ['title', 'priority', 'effortMinutes'],
              },
              description: '5 concrete next-step tasks',
            },
            reflectionPrompt: {type: 'string', description: 'One clarifying question to help the user stay grounded'},
          },
          required: ['projectTitle', 'projectSummary', 'milestones', 'tasks', 'reflectionPrompt'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const {status, message} = getErrorStatus(err);
    res.status(status).json({error: message});
  }
});

// Daily Top-3 Priorities & One Important Step Recommendation
app.post('/api/coach/daily-plan', async (req, res) => {
  try {
    const {authorizedContext, energyLevel} = req.body as {
      authorizedContext?: AuthorizedContextPayload;
      energyLevel?: number;
    };

    const ai = getGeminiClient();
    const contextBlock = formatAuthorizedContext(authorizedContext);

    const interaction = await ai.interactions.create({
      model: MODEL_ID,
      system_instruction: `${COACH_SYSTEM_BASE}\nRecommend a calm, realistic daily focus with AT MOST 3 main priorities and 1 single 'One Important Step' that moves the needle without overwhelm.`,
      input: `Current self-reported energy: ${energyLevel || 3}/5.\n\nAuthorized context:\n${contextBlock}`,
      generation_config: {thinking_level: 'low'},
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            dailyIntention: {type: 'string', description: 'One calm sentence setting today’s tone'},
            oneImportantStep: {type: 'string', description: 'The single highest-leverage 20-45 min action today'},
            recommendedPriorities: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: {type: 'string'},
                  reason: {type: 'string'},
                  effortMinutes: {type: 'integer'},
                },
                required: ['title', 'reason', 'effortMinutes'],
              },
              description: 'Up to 3 realistic priorities for today',
            },
            pacingNote: {type: 'string', description: 'Brief compassionate pacing note matched to energy'},
          },
          required: ['dailyIntention', 'oneImportantStep', 'recommendedPriorities', 'pacingNote'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const {status, message} = getErrorStatus(err);
    res.status(status).json({error: message});
  }
});

// Weekly Progress Review Synthesis
app.post('/api/coach/weekly-review', async (req, res) => {
  try {
    const {authorizedContext} = req.body as {authorizedContext?: AuthorizedContextPayload};
    const ai = getGeminiClient();
    const contextBlock = formatAuthorizedContext(authorizedContext);

    const interaction = await ai.interactions.create({
      model: MODEL_ID,
      system_instruction: `${COACH_SYSTEM_BASE}\nSynthesize a grounded weekly progress review from the authorized workspace data. Celebrate real effort, note gentle course corrections, and offer 3 reflective journaling questions.`,
      input: `Please prepare my weekly review using this authorized context:\n${contextBlock}`,
      generation_config: {thinking_level: 'low'},
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: {type: 'string'},
            wins: {type: 'array', items: {type: 'string'}},
            adjustments: {type: 'array', items: {type: 'string'}},
            habitSuggestion: {type: 'string'},
            reflectionPrompts: {type: 'array', items: {type: 'string'}},
          },
          required: ['headline', 'wins', 'adjustments', 'habitSuggestion', 'reflectionPrompts'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const {status, message} = getErrorStatus(err);
    res.status(status).json({error: message});
  }
});

// Interpretive Astrology Reflection
app.post('/api/coach/astrology-insight', async (req, res) => {
  try {
    const {sunSign, moonSign, risingSign, moonPhase, illumination, activeRetrogrades, transitHighlights} = req.body as {
      sunSign?: string;
      moonSign?: string;
      risingSign?: string;
      moonPhase?: string;
      illumination?: number;
      activeRetrogrades?: string[];
      transitHighlights?: string[];
    };

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: MODEL_ID,
      system_instruction: `You are a thoughtful contemplative astrology reflection guide for LIFE COMPASS.
CRITICAL: Present astrology strictly as symbolic self-reflection and mindful journaling inspiration — NEVER as scientific fact, fatalism, or deterministic prediction. Keep tone refined, calm, modern, and grounded.`,
      input: `Natal placements: Sun in ${sunSign || 'Unspecified'}, Moon in ${moonSign || 'Unspecified'}, Rising in ${risingSign || 'Unspecified'}.
Today's sky: Moon phase is ${moonPhase || 'Current Moon'} (${illumination ?? 50}% illuminated).
Active retrogrades: ${(activeRetrogrades || []).join(', ') || 'None'}.
Key transits: ${(transitHighlights || []).join('; ') || 'General seasonal rhythm'}.`,
      generation_config: {thinking_level: 'low'},
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            dailyTheme: {type: 'string', description: 'Short 3-6 word contemplative theme title'},
            dailyReflection: {type: 'string', description: '2-3 sentences of grounded reflective guidance for today'},
            monthlyOverview: {type: 'string', description: '2-3 sentences describing the broader seasonal arc'},
            journalQuestion: {type: 'string', description: 'One mindful self-reflection question'},
          },
          required: ['dailyTheme', 'dailyReflection', 'monthlyOverview', 'journalQuestion'],
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const {status, message} = getErrorStatus(err);
    res.status(status).json({error: message});
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  const distPath = path.resolve(__dirname, 'dist');
  const indexFile = path.join(distPath, 'index.html');
  const hasDistBuild = fs.existsSync(indexFile);
  const isDev =
    process.env.NODE_ENV === 'development' ||
    (process.env.NODE_ENV !== 'production' && !hasDistBuild);

  const httpServer = http.createServer(app);

  if (isDev) {
    const {createServer: createViteServer} = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : {server: httpServer},
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed) {
            next();
            return;
          }
          const patched = transformed.code.replace(
            'await wsTransport.connect(handlers);',
            'return;'
          );
          res.type('application/javascript').send(patched);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`LIFE COMPASS server listening on http://0.0.0.0:${PORT} (${isDev ? 'development' : 'production'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
