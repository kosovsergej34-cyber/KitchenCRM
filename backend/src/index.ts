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

const app = express();

// ── Базовые middleware ──
app.use(helmet());
app.use(cors({ origin: config.corsOrigin.split(','), credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
if (config.isDev) {
  app.use(morgan('dev'));
}

// ── Health check ──
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'kitchen-crm-backend',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
  });
});

// ── Маршруты API ──
app.use('/api/auth', authRouter);
app.use('/api/clients', clientsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/measurements', measurementsRouter);
app.use('/api/designs', designRouter);
app.use('/api/calculations', calculatorRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/production', productionRouter);
app.use('/api/finance', financeRouter);
app.use('/api/portal', portalRouter);
app.use('/api/deliveries', deliveryRouter.delivery); // /api/deliveries/*
app.use('/api/installations', deliveryRouter.installation); // /api/installations/*
app.use('/api/warranties', warrantyRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/stages', stagesRouter);
app.use('/api/costs', costsRouter);
app.use('/api/discrepancies', discrepanciesRouter);
app.use('/api/audit', auditRouter);
app.use('/api/automations', automationsRouter);
app.use('/api/changes', changesRouter);
app.use('/api/taxes', taxesRouter);
app.use('/api/bazis', bazisRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/calendar', calendarRouter);
app.use('/api/consents', consentsRouter);
app.use('/api/purchases', purchasesRouter);

// ── Обработка 404 ──
app.use(notFoundHandler);

// ── Обработка ошибок ──
app.use(errorHandler);

const server = app.listen(config.port, () => {
  logger.info(`🚀 Kitchen CRM backend запущен на порту ${config.port}`);
  logger.info(`   Режим: ${config.nodeEnv}`);
  logger.info(`   CORS: ${config.corsOrigin}`);
});

export default app;
