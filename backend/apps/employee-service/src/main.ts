import 'dotenv/config';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { assertSecureConfig } from '@app/common';
import { AppModule } from './app.module';

async function bootstrap() {
  assertSecureConfig();
  const host = process.env.EMPLOYEE_SERVICE_HOST || '127.0.0.1';
  const port = Number(process.env.EMPLOYEE_SERVICE_PORT || 3002);
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
    transport: Transport.TCP,
    options: { host, port },
  });
  await app.listen();
  Logger.log(`Employee service berjalan di tcp://${host}:${port}`, 'Bootstrap');
}
bootstrap();
