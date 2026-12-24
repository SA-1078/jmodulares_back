import { NestFactory } from '@nestjs/core';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { AppModule } from './app.module';
import { securityHeaders } from './common/security-headers.middleware';

function normalizeOrigin(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/** La documentación no se publica en producción salvo que se pida. */
function isSwaggerEnabled(): boolean {
  const setting = process.env.SWAGGER_ENABLED;
  if (setting) return setting === 'true';
  return process.env.NODE_ENV !== 'production';
}

async function createConfiguredApp(): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Sin esto req.ip es la del proxy y los límites por IP afectarían a todos
  app.set(
    'trust proxy',
    process.env.VERCEL === '1' ? 1 : 'loopback, uniquelocal',
  );

  app.disable('x-powered-by');
  app.use(securityHeaders);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const configuredOrigins = (process.env.FRONTEND_URL || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  const allowedOrigins = new Set([
    ...configuredOrigins,
    'http://localhost:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5173',
  ]);
  const allowVercelPreviews = process.env.ALLOW_VERCEL_PREVIEWS === 'true';

  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin) {
        callback(null, true);
        return;
      }
      const clean = normalizeOrigin(origin);
      const isAllowed =
        allowedOrigins.has(clean) ||
        (allowVercelPreviews && clean.endsWith('.vercel.app'));
      callback(null, isAllowed);
    },
    credentials: true,
  });

  if (isSwaggerEnabled()) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('JModulares Tienda de Sillas API')
      .setDescription(
        'API REST de comercio electrónico para venta de sillas con variantes SKU, Payphone Ecuador, WhatsApp Checkout y SEO.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }
  app.enableShutdownHooks();

  return app;
}

type ExpressHandler = (req: Request, res: Response) => void;
let cachedHandlerPromise: Promise<ExpressHandler> | null = null;

function getServerlessHandler(): Promise<ExpressHandler> {
  if (!cachedHandlerPromise) {
    cachedHandlerPromise = createConfiguredApp()
      .then(async (app) => {
        await app.init();
        return app.getHttpAdapter().getInstance() as ExpressHandler;
      })
      .catch((err) => {
        cachedHandlerPromise = null;
        throw err;
      });
  }
  return cachedHandlerPromise;
}

export default async function handler(req: Request, res: Response) {
  const expressApp = await getServerlessHandler();
  return expressApp(req, res);
}

async function bootstrap() {
  const app = await createConfiguredApp();
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`Application running on port ${port}`);
}

if (process.env.VERCEL !== '1') {
  void bootstrap();
}
