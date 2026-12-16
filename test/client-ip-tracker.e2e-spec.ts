import { HttpStatus, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createApp } from './utils/create-app';
import { closeApp } from './utils/close-app';

const WRITE_LIMIT = '2';

describe('Client IP tracker — CF-Connecting-IP (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    delete process.env.TRUST_PROXY;
    process.env.THROTTLE_WRITE_LIMIT = WRITE_LIMIT;
    app = await createApp();
  });

  afterAll(async () => {
    await closeApp(app);
  });

  it('should throttle each CF-Connecting-IP in its own bucket', async () => {
    const server = app.getHttpServer();

    await request(server)
      .post('/api/urls')
      .set('CF-Connecting-IP', '203.0.113.10')
      .send({})
      .expect(HttpStatus.BAD_REQUEST);
    await request(server)
      .post('/api/urls')
      .set('CF-Connecting-IP', '203.0.113.10')
      .send({})
      .expect(HttpStatus.BAD_REQUEST);
    await request(server)
      .post('/api/urls')
      .set('CF-Connecting-IP', '203.0.113.10')
      .send({})
      .expect(HttpStatus.TOO_MANY_REQUESTS);

    // A different Cloudflare client must not inherit the first client's block.
    await request(server)
      .post('/api/urls')
      .set('CF-Connecting-IP', '203.0.113.20')
      .send({})
      .expect(HttpStatus.BAD_REQUEST);
  });

  it('should key on CF-Connecting-IP even when X-Forwarded-For varies', async () => {
    const server = app.getHttpServer();
    const client = '203.0.113.30';

    await request(server)
      .post('/api/urls')
      .set('CF-Connecting-IP', client)
      .set('X-Forwarded-For', '198.51.100.1')
      .send({})
      .expect(HttpStatus.BAD_REQUEST);
    await request(server)
      .post('/api/urls')
      .set('CF-Connecting-IP', client)
      .set('X-Forwarded-For', '198.51.100.2')
      .send({})
      .expect(HttpStatus.BAD_REQUEST);

    // Same Cloudflare client with a different X-Forwarded-For must still be blocked.
    await request(server)
      .post('/api/urls')
      .set('CF-Connecting-IP', client)
      .set('X-Forwarded-For', '198.51.100.3')
      .send({})
      .expect(HttpStatus.TOO_MANY_REQUESTS);
  });
});
