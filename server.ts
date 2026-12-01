import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { createInitialWorkspaceState } from './server/marketingData.ts';
import type {
  AlertRule,
  ChannelId,
  ScheduledReport,
  WorkspaceRole,
} from './src/types/analytics.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const workspaceState = createInitialWorkspaceState();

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

function getRoleFromReq(req: express.Request): WorkspaceRole {
  const raw = req.header('x-workspace-role');
  if (raw === 'Admin' || raw === 'Editor' || raw === 'Viewer') {
    return raw;
  }
  return 'Admin';
}

function requireRole(allowed: WorkspaceRole[]) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const role = getRoleFromReq(req);
    if (!allowed.includes(role)) {
      res.status(403).json({
        error: `Permission denied: "${role}" role cannot perform this action. Switch to ${allowed.join(' or ')} in Workspace RBAC.`,
      });
      return;
    }
    next();
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/workspace', (_req, res) => {
    res.json(workspaceState);
  });

  app.post('/api/connectors/:id/sync', requireRole(['Admin', 'Editor']), (req, res) => {
    const { id } = req.params;
    const connector = workspaceState.connectors.find((c) => c.id === id);
    if (!connector) {
      res.status(404).json({ error: 'Connector not found' });
      return;
    }
    connector.status = 'Connected';
    connector.lastSyncedAt = new Date().toISOString();
    connector.rowsSynced24h += Math.floor(120 + Math.random() * 240);
    res.json({ connector });
  });

  app.post('/api/utm/:id/resolve', requireRole(['Admin', 'Editor']), (req, res) => {
    const { id } = req.params;
    const { channel } = req.body as { channel?: ChannelId };
    const validChannels: ChannelId[] = ['meta_ads', 'google_ads', 'linkedin_ads', 'tiktok_ads', 'organic'];
    if (!channel || !validChannels.includes(channel)) {
      res.status(400).json({ error: 'Valid target channel is required.' });
      return;
    }
    const utm = workspaceState.unmappedUtms.find((u) => u.id === id);
    if (!utm) {
      res.status(404).json({ error: 'UTM record not found' });
      return;
    }
    utm.suggestedChannel = channel;
    utm.resolved = true;
    res.json({ utm });
  });

  app.post('/api/alerts/rules', requireRole(['Admin', 'Editor']), (req, res) => {
    const { name, metric, condition, thresholdValue, thresholdUnit, channelScope, delivery } =
      req.body as Partial<AlertRule>;

    if (!name || typeof name !== 'string' || name.trim().length < 3) {
      res.status(400).json({ error: 'Alert rule name must be at least 3 characters.' });
      return;
    }
    if (typeof thresholdValue !== 'number' || Number.isNaN(thresholdValue) || thresholdValue <= 0) {
      res.status(400).json({ error: 'Threshold value must be a positive number.' });
      return;
    }

    const newRule: AlertRule = {
      id: `rule_${Date.now()}`,
      name: name.trim().slice(0, 80),
      metric: metric || 'CPA',
      condition: condition || 'increases_gt',
      thresholdValue,
      thresholdUnit: thresholdUnit || '%',
      channelScope: channelScope || 'all',
      delivery: delivery || 'Slack #growth-alerts',
      enabled: true,
      lastEvaluatedAt: new Date().toISOString(),
    };

    workspaceState.alertRules.unshift(newRule);
    res.status(201).json({ rule: newRule });
  });

  app.patch('/api/alerts/rules/:id', requireRole(['Admin', 'Editor']), (req, res) => {
    const { id } = req.params;
    const rule = workspaceState.alertRules.find((r) => r.id === id);
    if (!rule) {
      res.status(404).json({ error: 'Alert rule not found' });
      return;
    }
    if (typeof req.body?.enabled === 'boolean') {
      rule.enabled = req.body.enabled;
    }
    rule.lastEvaluatedAt = new Date().toISOString();
    res.json({ rule });
  });

  app.delete('/api/alerts/rules/:id', requireRole(['Admin']), (req, res) => {
    const { id } = req.params;
    const idx = workspaceState.alertRules.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Alert rule not found' });
      return;
    }
    workspaceState.alertRules.splice(idx, 1);
    res.json({ deletedId: id });
  });

  app.patch('/api/alerts/triggered/:id/ack', requireRole(['Admin', 'Editor']), (req, res) => {
    const { id } = req.params;
    const item = workspaceState.triggeredAlerts.find((t) => t.id === id);
    if (!item) {
      res.status(404).json({ error: 'Triggered alert not found' });
      return;
    }
    item.acknowledged = true;
    res.json({ triggeredAlert: item });
  });

  app.post('/api/reports/schedule', requireRole(['Admin', 'Editor']), (req, res) => {
    const { title, cadence, recipients, includedViews, format } = req.body as Partial<ScheduledReport>;
    if (!title || typeof title !== 'string' || title.trim().length < 3) {
      res.status(400).json({ error: 'Report title must be at least 3 characters.' });
      return;
    }
    if (!recipients || typeof recipients !== 'string' || !recipients.includes('@')) {
      res.status(400).json({ error: 'Provide at least one valid email recipient.' });
      return;
    }

    const report: ScheduledReport = {
      id: `rep_${Date.now()}`,
      title: title.trim().slice(0, 100),
      cadence: cadence || 'Weekly (Mon 08:00)',
      recipients: recipients.trim().slice(0, 240),
      includedViews: Array.isArray(includedViews) && includedViews.length > 0 ? includedViews : ['Executive Overview'],
      format: format || 'PDF Snapshot',
      lastSentAt: new Date().toISOString(),
      enabled: true,
    };

    workspaceState.scheduledReports.unshift(report);
    res.status(201).json({ report });
  });

  app.post('/api/ai/query', async (req, res) => {
    const { question, contextSnapshot } = req.body as {
      question?: string;
      contextSnapshot?: Record<string, unknown>;
    };

    if (!question || typeof question !== 'string' || question.trim().length < 3) {
      res.status(400).json({ error: 'Please enter a specific marketing analytics question.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable natural language analytics queries.',
      });
      return;
    }

    const promptText = `You are a Principal Marketing Data Analyst embedded inside Meridian Analytics.
Analyze the user's question strictly using the verified workspace telemetry JSON provided below.
Do not invent numbers or campaigns that are not present in the context snapshot. Cite exact channel names, campaign names, dates, currency amounts, ROAS, CTR, and CPA values from the data.

USER QUESTION:
${question.trim().slice(0, 600)}

ACTIVE WORKSPACE TELEMETRY SNAPSHOT:
${JSON.stringify(contextSnapshot ?? {}, null, 2).slice(0, 14000)}`;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptText,
        config: {
          systemInstruction:
            'Provide concise, executive-ready digital marketing diagnostics grounded strictly in the provided telemetry snapshot. Return valid JSON matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answerSummary: {
                type: Type.STRING,
                description: 'Direct 2-3 sentence data-backed answer to the question.',
              },
              keyDrivers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    metric: { type: Type.STRING },
                    observation: { type: Type.STRING },
                    impact: { type: Type.STRING },
                  },
                },
              },
              recommendedActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              referencedCampaigns: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              confidenceNote: {
                type: Type.STRING,
                description: 'Brief note specifying the date range and attribution model reflected in the answer.',
              },
            },
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ result: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected Gemini API error';
      console.error('Gemini /api/ai/query error:', message);
      if (message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Gemini API rate limit reached. Please wait a moment before submitting another query.',
        });
        return;
      }
      res.status(500).json({ error: `AI analysis failed: ${message}` });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian Analytics server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
