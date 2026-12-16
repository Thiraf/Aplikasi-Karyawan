import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { NestExpressApplication } from '@nestjs/platform-express';
import { toNodeHandler } from 'better-auth/node';
import { assertSecureConfig } from '@app/common';
import { AppModule } from './app.module';
import type { BetterAuthInstance } from './better-auth.config';
import { BETTER_AUTH } from './constants';

/**
 * Auth service = aplikasi hybrid:
 *  - HTTP (internal) : handler Better Auth di /api/auth/* (login, logout, sesi, ganti password, admin).
 *                      Hanya diakses melalui proxy API Gateway.
 *  - TCP             : verifikasi sesi & manajemen akun untuk service lain.
 */
async function bootstrap() {
  assertSecureConfig({ requireAuthSecret: true });
  // body parser dimatikan: Better Auth membaca body request mentah sendiri
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  const auth = app.get<BetterAuthInstance>(BETTER_AUTH);
  app.getHttpAdapter().getInstance().all('/api/auth/{*path}', toNodeHandler(auth));

  const tcpHost = process.env.AUTH_SERVICE_HOST || '127.0.0.1';
  const tcpPort = Number(process.env.AUTH_SERVICE_PORT || 3001);
  const httpHost = process.env.AUTH_HTTP_HOST || '127.0.0.1';
  const httpPort = Number(process.env.AUTH_HTTP_PORT || 3004);

  app.connectMicroservice<MicroserviceOptions>({ transport: Transport.TCP, options: { host: tcpHost, port: tcpPort } });
  app.enableShutdownHooks();
  await app.startAllMicroservices();
  await app.listen(httpPort, httpHost);
  Logger.log(`Auth service (Better Auth) berjalan di tcp://${tcpHost}:${tcpPort} & http://${httpHost}:${httpPort}`, 'Bootstrap');
}
bootstrap();
