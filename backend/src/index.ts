import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import config from './config/env.js';
import { logger } from './config/logger.js';
import { errorHandler } from './middleware/error.js';
import { notFoundHandler } from './middleware/notFound.js';

// Модули
import authRouter from './modules/auth/router.js';
import clientsRouter from './modules/clients/router.js';
import ordersRouter from './modules/orders/router.js';
import measurementsRouter from './modules/measurements/router.js';
import designRouter from './modules/design/router.js';
import calculatorRouter from './modules/calculator/router.js';
import documentsRouter from './modules/documents/router.js';
import productionRouter from './modules/production/router.js';
import financeRouter from './modules/finance/router.js';
import deliveryRouter from './modules/delivery/router.js';
import portalRouter from './modules/portal/router.js';
import warrantyRouter from './modules/warranty/router.js';
import analyticsRouter from './modules/analytics/router.js';
import stagesRouter from './modules/stages/router.js';
import costsRouter from './modules/costs/router.js';
import discrepanciesRouter from './modules/discrepancies/router.js';
import auditRouter from './modules/audit/router.js';
import automationsRouter from './modules/automations/router.js';
import changesRouter from './modules/changes/router.js';
import taxesRouter from './modules/taxes/router.js';
import bazisRouter from './modules/bazis/router.js';
import messagesRouter from './modules/messages/router.js';
import calendarRouter from './modules/calendar/router.js';
import consentsRouter from './modules/consents/router.js';
import purchasesRouter from './modules/purchases/router.js';
import filesRouter from './modules/files/router.js';
import { startAutomationScheduler, startOtpCleanup } from './services/scheduler.js';

const app = express();

// Trust proxy — корректный IP за Nginx (для rate limiter).
// TRUST_PROXY=0 отключает доверие к X-Forwarded-For (если API доступен напрямую).
// Порт backend в docker-compose привязан к 127.0.0.1 — внешний трафик идёт только через Nginx.
const trustProxy = process.env.TRUST_PROXY ?? '1';
app.set('trust proxy', trustProxy === '0' ? false : Number.isNaN(Number(trustProxy)) ? trustProxy : Number(trustProxy));

// ── Безопасность ──
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", 'https:'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000, // 1 год
    includeSubDomains: true,
    preload: true,
  },
}));

app.use(cors({
  origin: config.corsOrigin.split(',').map((s: string) => s.trim()),
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Лимиты тела согласованы с файловым модулем: base64(25МБ) ≈ 34МБ JSON.
// Увеличенный лимит ТОЛЬКО для загрузки файлов; остальной API — 10МБ.
const jsonDefault = express.json({ limit: '10mb' });
const jsonUpload = express.json({ limit: '36mb' });
const UPLOAD_PATHS = new Set(['/api/v1/files/upload', '/api/v1/bazis/upload']);
app.use((req, res, next) => {
  (UPLOAD_PATHS.has(req.path) ? jsonUpload : jsonDefault)(req, res, next);
});
app.use(express.urlencoded({ extended: true }));

if (config.isDev) {
  app.use(morgan('dev'));
}

// ── Health check (без авторизации) ──
app.get('/api/v1/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'kitchen-crm-backend',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// ── Маршруты API v1 ──
const v1 = '/api/v1';

app.use(`${v1}/auth`, authRouter);
app.use(`${v1}/clients`, clientsRouter);
app.use(`${v1}/orders`, ordersRouter);
app.use(`${v1}/measurements`, measurementsRouter);
app.use(`${v1}/designs`, designRouter);
app.use(`${v1}/calculations`, calculatorRouter);
app.use(`${v1}/documents`, documentsRouter);
app.use(`${v1}/production`, productionRouter);
app.use(`${v1}/finance`, financeRouter);
app.use(`${v1}/portal`, portalRouter);
app.use(`${v1}/deliveries`, deliveryRouter.delivery);
app.use(`${v1}/installations`, deliveryRouter.installation);
app.use(`${v1}/warranties`, warrantyRouter);
app.use(`${v1}/analytics`, analyticsRouter);
app.use(`${v1}/stages`, stagesRouter);
app.use(`${v1}/costs`, costsRouter);
app.use(`${v1}/discrepancies`, discrepanciesRouter);
app.use(`${v1}/audit`, auditRouter);
app.use(`${v1}/automations`, automationsRouter);
app.use(`${v1}/changes`, changesRouter);
app.use(`${v1}/taxes`, taxesRouter);
app.use(`${v1}/bazis`, bazisRouter);
app.use(`${v1}/messages`, messagesRouter);
app.use(`${v1}/calendar`, calendarRouter);
app.use(`${v1}/consents`, consentsRouter);
app.use(`${v1}/purchases`, purchasesRouter);
app.use(`${v1}/files`, filesRouter);

// ── 404 ──
app.use(notFoundHandler);

// ── Ошибки ──
app.use(errorHandler);

const server = app.listen(config.port, () => {
  logger.info(`🚀 Kitchen CRM backend v1.0.0 — порт ${config.port}`);
  logger.info(`   Режим: ${config.nodeEnv}`);
  logger.info(`   API: ${v1}`);
  logger.info(`   CORS: ${config.corsOrigin}`);
  logger.info(`   Rate limit: login 20 req / 15 min / IP; refresh 120 req / 15 min / IP`);
  logger.info(`   Helmet: CSP + HSTS + frame-ancestors:none`);

  // Запуск фоновых задач
  startAutomationScheduler();
  startOtpCleanup();
});

export default app;
