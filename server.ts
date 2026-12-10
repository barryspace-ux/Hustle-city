import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateNpcLine(params: {
  timeLabel: string;
  money: number;
  zone: string;
  inCar: boolean;
  wantedLevel: number;
}): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('MISSING_API_KEY');
  }

  const wealthVibe =
    params.money >= 1000
      ? 'filthy rich high-roller'
      : params.money >= 350
      ? 'comfortably loaded hustler'
      : params.money >= 100
      ? 'getting-by street hustler'
      : 'totally broke wanderer';

  const contextLines = [
    `Time of day: ${params.timeLabel}`,
    `Player's current cash: $${params.money} (${wealthVibe})`,
    `Location: ${params.zone}`,
    params.inCar ? 'The player pulled up in a car.' : 'The player walked up on foot.',
    params.wantedLevel > 0 ? `Note: player currently has ${params.wantedLevel} wanted stars.` : '',
  ]
    .filter(Boolean)
    .join('\n');

  let lastErr: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `A player just pressed T to chat with you on the street.\n${contextLines}\nGive your funny reaction!`,
        config: {
          systemInstruction:
            'You are a quirky, funny pedestrian living in Hustle City, a lighthearted cartoon city game. ' +
            'Reply with ONE short, punchy, family-friendly joke or remark (maximum 16 words) that directly riffs on BOTH the time of day and the player’s current money amount. ' +
            'Plain text only—no surrounding quotation marks, no emojis, no markdown, no stage directions.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const text = (response.text ?? '').trim().replace(/^["']|["']$/g, '');
      if (text) return text;
      throw new Error('Empty response from Gemini.');
    } catch (err) {
      lastErr = err;
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 350 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16kb' }));

  app.post('/api/npc-chat', async (req, res) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const validTimes = new Set(['Morning', 'Afternoon', 'Sunset', 'Night']);
    const validZones = new Set(['sidewalk', 'park', 'beach']);

    const timeLabel =
      typeof body.timeLabel === 'string' && validTimes.has(body.timeLabel)
        ? body.timeLabel
        : 'Afternoon';
    const rawMoney = Number(body.money);
    const money = Number.isFinite(rawMoney)
      ? Math.min(100000000, Math.max(0, Math.round(rawMoney)))
      : 0;
    const zone =
      typeof body.zone === 'string' && validZones.has(body.zone) ? body.zone : 'sidewalk';
    const inCar = Boolean(body.inCar);
    const rawWanted = Number(body.wantedLevel);
    const wantedLevel = Number.isFinite(rawWanted)
      ? Math.min(3, Math.max(0, Math.round(rawWanted)))
      : 0;

    try {
      const reply = await generateNpcLine({ timeLabel, money, zone, inCar, wantedLevel });
      res.json({ reply });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === 'MISSING_API_KEY') {
        res.status(503).json({
          error: 'Gemini API key is not configured. Check Settings > Secrets for GEMINI_API_KEY.',
        });
        return;
      }
      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error: 'Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Gemini rate limit reached. Try chatting again in a few seconds.',
        });
        return;
      }
      if (message.includes('UNAVAILABLE') || message.includes('503')) {
        res.status(503).json({
          error: 'Gemini is experiencing high demand right now. Try pressing T again in a moment.',
        });
        return;
      }
      console.error('NPC chat error:', err);
      res.status(502).json({
        error: 'Could not reach Gemini for NPC chat right now. Please try again.',
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hustle City server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Hustle City server:', err);
  process.exit(1);
});
