import { HttpException, HttpStatus } from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

export interface RpcErrorBody {
  statusCode: number;
  message: string | string[];
}

/** Dipakai di dalam microservice untuk melempar error yang membawa HTTP status. */
export function rpcError(statusCode: number, message: string | string[]): RpcException {
  return new RpcException({ statusCode, message } satisfies RpcErrorBody);
}

/**
 * Dipakai di API Gateway: kirim pesan ke microservice dan ubah error RPC
 * menjadi HttpException agar respons ke client konsisten.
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
    if (err && typeof err === 'object' && typeof err.statusCode === 'number') {
      throw new HttpException({ statusCode: err.statusCode, message: err.message }, err.statusCode);
    }
    if (err?.name === 'TimeoutError' || err?.code === 'ECONNREFUSED') {
      throw new HttpException(
        { statusCode: HttpStatus.SERVICE_UNAVAILABLE, message: 'Layanan sedang tidak tersedia, coba lagi nanti' },
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    throw new HttpException(
      { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: err?.message || 'Terjadi kesalahan pada server' },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
