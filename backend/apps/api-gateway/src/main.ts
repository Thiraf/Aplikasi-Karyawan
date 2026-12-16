import 'dotenv/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { mkdirSync } from 'fs';
import { CLIENT_IP_HEADER, assertSecureConfig, isProduction } from '@app/common';
import { AppModule } from './app.module';
import { csrfOriginGuard } from './common/security';

async function bootstrap() {
  assertSecureConfig();

  // body parser dipasang manual SETELAH proxy, agar body request auth diteruskan utuh
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  const port = Number(process.env.GATEWAY_PORT || 3000);
  const authHttp = `http://${process.env.AUTH_HTTP_HOST || '127.0.0.1'}:${process.env.AUTH_HTTP_PORT || 3004}`;
  const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((o) => o.trim());
  const swaggerEnabled = !isProduction() || process.env.SWAGGER_ENABLED === 'true';

  // IP client hanya dipercaya dari reverse proxy di depan gateway (default: proxy di mesin yang sama)
  app.set('trust proxy', process.env.TRUST_PROXY || 'loopback');
  app.disable('x-powered-by');

  // Security headers (HSTS, nosniff, frame-ancestors, CSP, referrer-policy, dll.)
  app.use(
    helmet({
      contentSecurityPolicy: swaggerEnabled
        ? undefined // CSP bawaan helmet (masih kompatibel dengan Swagger UI)
        : { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], imgSrc: ["'self'"] } },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.enableCors({ origin: allowedOrigins, credentials: true, maxAge: 600 });

  // CSRF: request pengubah data yang memakai cookie sesi wajib dari origin frontend terdaftar
  app.use(csrfOriginGuard(allowedOrigins));

  // Endpoint plugin admin Better Auth (/api/auth/admin/*) TIDAK dibuka ke publik: pengelolaan akun
  // hanya lewat /api/employees yang memeriksa hierarki role & menjaga data karyawan tetap sinkron.
  app.use('/api/auth/admin', (_req: unknown, res: { status: (c: number) => { json: (b: unknown) => void } }) =>
    res.status(404).json({ statusCode: 404, message: 'Not Found' }),
  );

  // /api/auth/* (login, logout, get-session, change-password, ...) -> Better Auth di auth-service.
  // Header IP client SELALU ditimpa di sini agar rate limit login tidak bisa diakali.
  app.use(
    createProxyMiddleware({
      target: authHttp,
      pathFilter: '/api/auth',
      xfwd: false,
      on: { proxyReq: (proxyReq, req) => proxyReq.setHeader(CLIENT_IP_HEADER, (req as any).ip ?? '') },
    }),
  );

  app.useBodyParser('json', { limit: '100kb' });
  app.useBodyParser('urlencoded', { extended: false, limit: '100kb' });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  // folder foto TIDAK disajikan publik; akses lewat GET /api/attendances/:id/photo (wajib login)
  mkdirSync(process.env.UPLOAD_DIR || 'uploads', { recursive: true });

  if (swaggerEnabled) {
    const swagger = new DocumentBuilder()
      .setTitle('Absensi WFH & Monitoring Karyawan — Dexa Group')
      .setDescription(
        'API Gateway yang meneruskan request ke auth-, employee-, dan attendance-service (TCP).\n\n' +
          'Autentikasi memakai **Better Auth**. Browser memakai cookie httpOnly; untuk Swagger, login via ' +
          '`POST /api/auth/sign-in/email` `{ "email", "password" }` lalu pakai `token` dari respons sebagai Bearer token.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swagger));
  }

  app.enableShutdownHooks();
  await app.listen(port);
  Logger.log(
    `API Gateway berjalan di http://localhost:${port}/api${swaggerEnabled ? ' (docs: /api/docs)' : ''}`,
    'Bootstrap',
  );
}
bootstrap();
