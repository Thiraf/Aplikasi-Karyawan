import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ATTENDANCE_SERVICE, AUTH_SERVICE, EMPLOYEE_SERVICE } from '@app/common';
import { AttendancesModule } from './attendances/attendances.module';
import { RolesGuard, SessionAuthGuard } from './common/guards';
import { EmployeesController } from './employees/employees.controller';
import { HealthController } from './health.controller';
import { ProfileController } from './profile.controller';

const tcpClient = (name: string, hostKey: string, portKey: string, defaultPort: number) => ({
  name,
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    transport: Transport.TCP as const,
    options: { host: config.get<string>(hostKey, '127.0.0.1'), port: Number(config.get(portKey, defaultPort)) },
  }),
});

/** Client TCP ke tiap microservice, dibagikan ke seluruh modul gateway. */
@Global()
@Module({
  imports: [
    ClientsModule.registerAsync([
      tcpClient(AUTH_SERVICE, 'AUTH_SERVICE_HOST', 'AUTH_SERVICE_PORT', 3001),
      tcpClient(EMPLOYEE_SERVICE, 'EMPLOYEE_SERVICE_HOST', 'EMPLOYEE_SERVICE_PORT', 3002),
      tcpClient(ATTENDANCE_SERVICE, 'ATTENDANCE_SERVICE_HOST', 'ATTENDANCE_SERVICE_PORT', 3003),
    ]),
  ],
  exports: [ClientsModule],
})
class MicroserviceClientsModule {}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // rate limit umum: 120 request / menit per IP (endpoint sensitif punya batas lebih ketat)
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }],
      errorMessage: 'Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi',
    }),
    MicroserviceClientsModule,
    AttendancesModule,
  ],
  controllers: [HealthController, ProfileController, EmployeesController],
  providers: [
    // urutan penting: batasi laju request -> autentikasi -> cek role
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: SessionAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
