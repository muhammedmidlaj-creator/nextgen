import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { APP_URL, CLIENT_DIR, DATABASE_URL, HOST, IS_PROD, MAX_UPLOAD_BYTES, PORT, aiKeyPresent, emailConfigured } from './config';
import { attachUser } from './auth';
import { closeDb, dbDescription, initDb, scalar } from './db';
import { originGuard, securityHeaders } from './security';
import { backfillUserRows, seedDatabase } from './seed';
import { migrate } from './schema';
import { HttpError } from './util';
import { accountRouter } from './routes/account';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { chatRouter } from './routes/chat';
import { learningRouter } from './routes/learning';
import { practiceRouter } from './routes/practice';

const app = express();
app.set('trust proxy', true);
app.disable('x-powered-by');

app.use(securityHeaders);
app.use(express.json({ limit: `${Math.ceil(MAX_UPLOAD_BYTES / 1_000_000) + 2}mb` }));
app.use(cookieParser());
app.use(originGuard);
app.use('/api', attachUser);

app.get('/api/health', async (_req, res) => {
  let databaseOk = false;
  try {
    await scalar<number>(`SELECT 1`);
    databaseOk = true;
  } catch {
    databaseOk = false;
  }
  res.status(databaseOk ? 200 : 503).json({
    status: databaseOk ? 'ok' : 'degraded',
    app: 'MJ CYBER AI',
    version: '1.0.0',
    uptimeSeconds: Math.round(process.uptime()),
    database: { ok: databaseOk, kind: dbDescription() },
    ai: { configured: aiKeyPresent(), mode: aiKeyPresent() ? 'live' : 'demo' },
    email: { configured: emailConfigured() },
    time: new Date().toISOString(),
  });
});

app.use('/api', authRouter);
app.use('/api', chatRouter);
app.use('/api', learningRouter);
app.use('/api', practiceRouter);
app.use('/api', accountRouter);
app.use('/api', adminRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({
    error: {
      code: 'not_found',
      messageEn: 'That API endpoint does not exist.',
      messageMl: 'ആ API എൻഡ്പോയിന്റ് നിലവിലില്ല.',
    },
  });
});

const clientIndex = path.join(CLIENT_DIR, 'index.html');
if (fs.existsSync(clientIndex)) {
  app.use(
    express.static(CLIENT_DIR, {
      index: false,
      maxAge: IS_PROD ? '1y' : 0,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.sendFile(clientIndex);
  });
} else {
  app.get('/', (_req, res) => {
    res
      .status(200)
      .type('text/plain')
      .send('MJ CYBER AI API is running. Build the client with "npm run build" to serve the interface.');
  });
}

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        messageEn: error.messageEn,
        messageMl: error.messageMl,
        details: error.details ?? null,
      },
    });
    return;
  }
  const err = error as { type?: string; message?: string; status?: number };
  if (err?.type === 'entity.too.large') {
    res.status(413).json({
      error: {
        code: 'payload_too_large',
        messageEn: 'The upload is too large. Keep files under 2 MB.',
        messageMl: 'അപ്‌ലോഡ് വളരെ വലുതാണ്. ഫയലുകൾ 2 MB-യിൽ താഴെയായി സൂക്ഷിക്കുക.',
      },
    });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({
      error: {
        code: 'invalid_json',
        messageEn: 'The request body is not valid JSON.',
        messageMl: 'അഭ്യർത്ഥനയുടെ ഉള്ളടക്കം സാധുവായ JSON അല്ല.',
      },
    });
    return;
  }
  console.error('[mj-cyber-ai] unhandled error:', err?.message ?? error);
  res.status(500).json({
    error: {
      code: 'server_error',
      messageEn: 'Something went wrong on our side. Please try again.',
      messageMl: 'ഞങ്ങളുടെ ഭാഗത്ത് ഒരു പ്രശ്നം സംഭവിച്ചു. വീണ്ടും ശ്രമിക്കുക.',
    },
  });
});

async function start(): Promise<void> {
  await initDb();
  const applied = await migrate();
  if (applied.length > 0) console.log(`[mj-cyber-ai] applied migrations: ${applied.join(', ')}`);
  const seed = await seedDatabase();
  const backfilled = await backfillUserRows();
  console.log(
    `[mj-cyber-ai] database=${dbDescription()} courses=${seed.courses} lessons=${seed.lessons} quizzes=${seed.quizzes} challenges=${seed.challenges} profiles=${backfilled}`,
  );
  console.log(
    `[mj-cyber-ai] ai=${aiKeyPresent() ? 'live' : 'demo'} email=${emailConfigured() ? 'configured' : 'setup-required'} postgres=${Boolean(DATABASE_URL)}`,
  );
  const server = app.listen(PORT, HOST, () => {
    console.log(`[mj-cyber-ai] listening on http://${HOST}:${PORT}${APP_URL ? ` (public: ${APP_URL})` : ''}`);
  });
  const shutdown = (signal: string) => {
    console.log(`[mj-cyber-ai] ${signal} received, shutting down`);
    server.close(() => {
      void closeDb().finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  console.error('[mj-cyber-ai] failed to start:', error);
  process.exit(1);
});

export { app };
