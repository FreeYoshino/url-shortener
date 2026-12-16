import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

export type DependencyStatus = 'up' | 'down';

export interface HealthResponse {
  status: 'ok' | 'error';
  db: DependencyStatus;
  redis: DependencyStatus;
}

/**
 * Health probe for the database and Redis, served at `/health` (outside the `/api` prefix).
 *
 * Database failure -> 503, so the platform marks the instance unhealthy.
 * Redis failure -> 200 with `redis: "down"`, matching the fail-open design: the app keeps serving traffic without Redis.
 */
@Controller('health')
export class HealthController {
  /** Upper bound for each dependency probe so a hung dependency cannot hang the health check. */
  static readonly PROBE_TIMEOUT_MS = 5000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  @Get()
  @SkipThrottle()
  async check(): Promise<HealthResponse> {
    const [db, redis] = await Promise.all([
      this.probe(() => this.prisma.$queryRaw`SELECT 1`),
      this.probe(() => this.redis.client.ping()),
    ]);

    const response: HealthResponse = { status: db === 'up' ? 'ok' : 'error', db, redis };

    if (db === 'down') {
      throw new ServiceUnavailableException(response);
    }

    return response;
  }

  private async probe(run: () => Promise<unknown>): Promise<DependencyStatus> {
    let timer: NodeJS.Timeout | undefined;

    try {
      await Promise.race([
        run(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('Health check probe timed out')),
            HealthController.PROBE_TIMEOUT_MS,
          );
        }),
      ]);
      return 'up';
    } catch {
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }
}
