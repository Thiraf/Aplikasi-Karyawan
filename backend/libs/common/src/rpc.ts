import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

export interface RpcErrorBody {
  statusCode: number;
  message: string | string[];
}

const logger = new Logger('RPC');

/** Dipakai di dalam microservice untuk melempar error yang membawa HTTP status. */
export function rpcError(statusCode: number, message: string | string[]): RpcException {
  return new RpcException({ statusCode, message } satisfies RpcErrorBody);
}

/**
 * Dipakai di API Gateway: kirim pesan ke microservice dan ubah error RPC menjadi
 * HttpException. Error tak terduga TIDAK diteruskan ke client (agar detail internal
 * seperti query SQL atau stack trace tidak bocor) — cukup dicatat di log server.
 */
export async function sendRpc<TResult = unknown, TInput = unknown>(
  client: ClientProxy,
  pattern: string,
  data: TInput,
  timeoutMs = 10_000,
): Promise<TResult> {
  try {
    return await firstValueFrom(client.send<TResult, TInput>(pattern, data).pipe(timeout(timeoutMs)));
  } catch (err: any) {
    if (err && typeof err === 'object' && typeof err.statusCode === 'number' && err.statusCode < 500) {
      throw new HttpException({ statusCode: err.statusCode, message: err.message }, err.statusCode);
    }
    if (err?.name === 'TimeoutError' || err?.code === 'ECONNREFUSED') {
      logger.error(`${pattern}: layanan tidak merespons (${err?.code ?? err?.name})`);
      throw new HttpException(
        { statusCode: HttpStatus.SERVICE_UNAVAILABLE, message: 'Layanan sedang tidak tersedia, coba lagi nanti' },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    logger.error(`${pattern}: ${err?.message ?? JSON.stringify(err)}`);
    throw new HttpException(
      { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Terjadi kesalahan pada server' },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
