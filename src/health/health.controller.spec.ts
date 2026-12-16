import { ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const prisma = { $queryRaw: jest.fn() };
  const redis = { client: { ping: jest.fn() } };
  const controller = new HealthController(
    prisma as unknown as PrismaService,
    redis as unknown as RedisService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should report ok when both dependencies are up', async () => {
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    redis.client.ping.mockResolvedValue('PONG');

    await expect(controller.check()).resolves.toEqual({ status: 'ok', db: 'up', redis: 'up' });
  });

  it('should stay ok and report redis down when Redis is unavailable', async () => {
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    redis.client.ping.mockRejectedValue(new Error('Connection is closed.'));

    await expect(controller.check()).resolves.toEqual({ status: 'ok', db: 'up', redis: 'down' });
  });

  it('should throw 503 with the status body when the database is down', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));
    redis.client.ping.mockResolvedValue('PONG');

    const error = await controller.check().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toEqual({
      status: 'error',
      db: 'down',
      redis: 'up',
    });
  });

  it('should report both down when the database and Redis are down', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('connection refused'));
    redis.client.ping.mockRejectedValue(new Error('Connection is closed.'));

    const error = await controller.check().catch((e: unknown) => e);

    expect((error as ServiceUnavailableException).getResponse()).toEqual({
      status: 'error',
      db: 'down',
      redis: 'down',
    });
  });

  it('should treat a hung dependency as down once the probe times out', async () => {
    jest.useFakeTimers();
    prisma.$queryRaw.mockReturnValue(new Promise(() => {}));
    redis.client.ping.mockReturnValue(new Promise(() => {}));

    // Attach the rejection handler before advancing timers so the rejection is never unhandled.
    const pending = controller.check().catch((e: unknown) => e);
    await jest.advanceTimersByTimeAsync(HealthController.PROBE_TIMEOUT_MS);

    const error = await pending;

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect((error as ServiceUnavailableException).getResponse()).toEqual({
      status: 'error',
      db: 'down',
      redis: 'down',
    });
  });
});
