import { BadRequestException, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { AttendancesController } from './attendances.controller';

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

@Module({
  imports: [
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const root = config.get<string>('UPLOAD_DIR', 'uploads');
        const maxMb = Number(config.get('MAX_UPLOAD_MB', 5));
        return {
          storage: diskStorage({
            // simpan per bulan: uploads/attendance/2026-12/<uuid>.jpg
            destination: (_req, _file, cb) => {
              const dir = join(root, 'attendance', new Date().toISOString().slice(0, 7));
              mkdirSync(dir, { recursive: true });
              cb(null, dir);
            },
            filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase() || '.jpg'}`),
          }),
          limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
          fileFilter: (_req, file, cb) => {
            if (ALLOWED_MIME.includes(file.mimetype)) return cb(null, true);
            cb(new BadRequestException('Foto harus berformat JPG, PNG, atau WEBP'), false);
          },
        };
      },
    }),
  ],
  controllers: [AttendancesController],
})
export class AttendancesModule {}
