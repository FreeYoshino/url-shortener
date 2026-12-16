import { HttpStatus, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createApp } from './utils/create-app';
import { closeApp } from './utils/close-app';

const WRITE_LIMIT = '2';

describe('TRUST_PROXY=1 (behind one platform proxy)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.TRUST_PROXY = '1';
    process.env.THROTTLE_WRITE_LIMIT = WRITE_LIMIT;
    app = await createApp();
  });

  afterAll(async () => {
    await closeApp(app);
    delete process.env.TRUST_PROXY;
  });

  it('should throttle each X-Forwarded-For client in its own bucket', async () => {
    const server = app.getHttpServer();
    const fromAlice = { 'X-Forwarded-For': '203.0.113.10' };
    const fromBob = { 'X-Forwarded-For': '203.0.113.20' };

    await request(server).post('/api/urls').set(fromAlice).send({}).expect(HttpStatus.BAD_REQUEST);
    await request(server).post('/api/urls').set(fromAlice).send({}).expect(HttpStatus.BAD_REQUEST);
    await request(server)
      .post('/api/urls')
      .set(fromAlice)
      .send({})
      .expect(HttpStatus.TOO_MANY_REQUESTS);

    // A different client behind the same proxy must not inherit Alice's block.
    await request(server).post('/api/urls').set(fromBob).send({}).expect(HttpStatus.BAD_REQUEST);
  });
});

describe('TRUST_PROXY unset (default 0, direct connection)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    delete process.env.TRUST_PROXY;
    process.env.THROTTLE_WRITE_LIMIT = WRITE_LIMIT;
    app = await createApp();
  });

  afterAll(async () => {
    await closeApp(app);
  });

  it('should ignore X-Forwarded-For and share one bucket for the socket address', async () => {
    const server = app.getHttpServer();

    await request(server)
      .post('/api/urls')
      .set('X-Forwarded-For', '203.0.113.10')
      .send({})
      .expect(HttpStatus.BAD_REQUEST);
    await request(server)
      .post('/api/urls')
      .set('X-Forwarded-For', '203.0.113.10')
      .send({})
      .expect(HttpStatus.BAD_REQUEST);

    // A spoofed X-Forwarded-For must not open a fresh bucket.
    await request(server)
      .post('/api/urls')
      .set('X-Forwarded-For', '203.0.113.20')
      .send({})
      .expect(HttpStatus.TOO_MANY_REQUESTS);
  });
});
