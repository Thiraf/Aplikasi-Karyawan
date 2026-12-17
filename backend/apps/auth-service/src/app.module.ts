import { Inject, Module, OnApplicationShutdown } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Pool, createPool } from 'mysql2/promise';
import { allowPublicKeyRetrieval } from '@app/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { createBetterAuth } from './better-auth.config';
import { BETTER_AUTH } from './constants';

const MYSQL_POOL = 'MYSQL_POOL';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  controllers: [AuthController],
  providers: [
    {
      provide: MYSQL_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        createPool({
          host: config.get('DB_HOST', 'localhost'),
          port: Number(config.get('DB_PORT', 3306)),
          user: config.get('DB_USERNAME', 'root'),
          password: config.get('DB_PASSWORD', ''),
          database: config.get('DB_DATABASE', 'dexa_wfh'),
          timezone: 'Z', // simpan & baca DATETIME sebagai UTC
          connectionLimit: 10,
          // MySQL 8 (caching_sha2_password): lihat penjelasan di libs/common/src/database.ts
          allowPublicKeyRetrieval: allowPublicKeyRetrieval(
            config.get('DB_HOST', 'localhost'),
            config.get('DB_ALLOW_PUBLIC_KEY_RETRIEVAL'),
          ),
        }),
    },
    {
      provide: BETTER_AUTH,
      inject: [MYSQL_POOL, ConfigService],
      useFactory: (pool: Pool, config: ConfigService) =>
        createBetterAuth({
          pool,
          secret: config.getOrThrow<string>('BETTER_AUTH_SECRET'),
          baseURL: config.get('BETTER_AUTH_URL', 'http://localhost:3000'),
          trustedOrigins: config.get<string>('CORS_ORIGIN', 'http://localhost:5173').split(','),
          sessionHours: Number(config.get('SESSION_EXPIRES_HOURS', 8)),
          secureCookies: config.get('NODE_ENV') === 'production',
        }),
    },
    AuthService,
  ],
})
export class AppModule implements OnApplicationShutdown {
  constructor(@Inject(MYSQL_POOL) private readonly pool: Pool) {}

  async onApplicationShutdown() {
    await this.pool.end();
  }
}
