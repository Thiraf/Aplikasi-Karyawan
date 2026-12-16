import 'dotenv/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { mkdirSync } from 'fs';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { resolve } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  // body parser dipasang manual SETELAH proxy, agar body request auth diteruskan utuh
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  const port = Number(process.env.GATEWAY_PORT || 3000);
  const uploadDir = process.env.UPLOAD_DIR || 'uploads';
  const authHttp = `http://${process.env.AUTH_HTTP_HOST || '127.0.0.1'}:${process.env.AUTH_HTTP_PORT || 3004}`;

  app.enableCors({
    origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(','),
    credentials: true,
    exposedHeaders: ['set-auth-token'],
  });

  // /api/auth/* (login, logout, get-session, change-password, ...) -> Better Auth di auth-service
  app.use(createProxyMiddleware({ target: authHttp, pathFilter: '/api/auth', xfwd: true }));

  app.useBodyParser('json', { limit: '1mb' });
  app.useBodyParser('urlencoded', { extended: true });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  // foto bukti absen disajikan sebagai file statis
  mkdirSync(uploadDir, { recursive: true });
  app.useStaticAssets(resolve(uploadDir), { prefix: `/${uploadDir}/`, maxAge: '7d' });

  const swagger = new DocumentBuilder()
    .setTitle('Absensi WFH & Monitoring Karyawan API')
    .setDescription(
      'API Gateway yang meneruskan request ke auth-, employee-, dan attendance-service (TCP).\n\n' +
        'Autentikasi memakai **Better Auth**: login via `POST /api/auth/sign-in/email` ' +
        '`{ "email", "password" }`, lalu gunakan `token` dari respons sebagai Bearer token.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swagger));

  await app.listen(port);
  Logger.log(`API Gateway berjalan di http://localhost:${port}/api (docs: /api/docs)`, 'Bootstrap');
}
bootstrap();
