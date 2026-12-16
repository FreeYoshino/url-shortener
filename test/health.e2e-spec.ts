import { HttpStatus, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/prisma.service';
import { RedisService } from '../src/redis/redis.service';
import { createApp } from './utils/create-app';
import { closeApp } from './utils/close-app';
import { disconnectRedis } from './utils/disconnect-redis';

describe('Health (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let redis: RedisService;

  beforeAll(async () => {
    app = await createApp();
    prisma = app.get(PrismaService);
    redis = app.get(RedisService);
  });

  afterEach(async () => {
    jest.restoreAllMocks();

    if (redis.client.status === 'end') {
      await redis.client.connect();
    }
  });

  afterAll(async () => {
    await closeApp(app);
  });

  it('should return 200 with db and redis up when both are healthy', async () => {
    const response = await request(app.getHttpServer()).get('/health').expect(HttpStatus.OK);

    expect(response.body).toEqual({ status: 'ok', db: 'up', redis: 'up' });
  });

  it('should return 200 and report redis down when Redis is unavailable', async () => {
    await disconnectRedis(redis.client);
    expect(redis.client.status).toBe('end');

    const response = await request(app.getHttpServer()).get('/health').expect(HttpStatus.OK);

    expect(response.body).toEqual({ status: 'ok', db: 'up', redis: 'down' });
  });

  it('should return 503 when the database is unavailable', async () => {
    jest.spyOn(prisma, '$queryRaw').mockRejectedValue(new Error('connection refused'));

    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(HttpStatus.SERVICE_UNAVAILABLE);

    expect(response.body).toEqual({ status: 'error', db: 'down', redis: 'up' });
  });

  it('should not be throttled', async () => {
    const previousLimit = process.env.THROTTLE_LIMIT;
    process.env.THROTTLE_LIMIT = '1';

    let tightApp: INestApplication<App> | undefined;
    try {
      tightApp = await createApp();

      for (let i = 0; i < 3; i++) {
        const response = await request(tightApp.getHttpServer())
          .get('/health')
          .expect(HttpStatus.OK);

        expect(response.body).toEqual({ status: 'ok', db: 'up', redis: 'up' });
        expect(response.headers['x-ratelimit-limit']).toBeUndefined();
      }
    } finally {
      if (tightApp) await closeApp(tightApp);
      if (previousLimit === undefined) delete process.env.THROTTLE_LIMIT;
      else process.env.THROTTLE_LIMIT = previousLimit;
    }
  });
});
