import { HttpStatus, INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createApp } from './utils/create-app';
import { closeApp } from './utils/close-app';

describe('Noindex and robots.txt (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await closeApp(app);
  });

  it('should add X-Robots-Tag: noindex to API responses', async () => {
    await request(app.getHttpServer())
      .get('/api')
      .expect(HttpStatus.OK)
      .expect('X-Robots-Tag', 'noindex');
  });

  it('should add X-Robots-Tag: noindex to error responses', async () => {
    await request(app.getHttpServer())
      .get('/no-such-short-code')
      .expect(HttpStatus.NOT_FOUND)
      .expect('X-Robots-Tag', 'noindex');
  });

  it('should serve robots.txt at the root, outside /api, disallowing all crawlers', async () => {
    const response = await request(app.getHttpServer())
      .get('/robots.txt')
      .expect(HttpStatus.OK)
      .expect('Content-Type', /text\/plain/)
      .expect('X-Robots-Tag', 'noindex');

    expect(response.text).toContain('User-agent: *');
    expect(response.text).toContain('Disallow: /');
  });

  it('should not serve robots.txt under /api', async () => {
    await request(app.getHttpServer()).get('/api/robots.txt').expect(HttpStatus.NOT_FOUND);
  });
});
