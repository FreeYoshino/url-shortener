import { INestApplication } from '@nestjs/common';
import { RequestMethod, ValidationPipe } from '@nestjs/common';
import { noindexMiddleware } from './common/noindex.middleware';

/**
 * Parses TRUST_PROXY as the number of reverse-proxy hops to trust when Express
 * resolves `req.ip` from X-Forwarded-For.
 *
 * Undefined or blank means 0 (do not trust any proxy header). Only non-negative
 * integers are accepted; `true` is rejected because it trusts client-supplied
 * X-Forwarded-For headers and lets callers spoof their IP past the rate limiter.
 *
 * @param raw - The raw TRUST_PROXY environment value.
 * @returns The number of trusted proxy hops.
 */
export function parseTrustProxy(raw: string | undefined): number {
  const value = raw?.trim();
  if (!value) return 0;

  if (!/^\d+$/.test(value)) {
    throw new Error(
      `Invalid TRUST_PROXY "${raw}": expected a non-negative integer hop count (e.g. 1), not "true"`,
    );
  }

  return Number(value);
}

export function setupApp(app: INestApplication): INestApplication {
  // Discourage search engines and scanners from indexing the demo on every
  // response (API, redirects, health, robots.txt).
  app.use(noindexMiddleware);

  // Behind a platform proxy (e.g. Render), set TRUST_PROXY=1 so req.ip comes
  // from X-Forwarded-For and rate limiting stays per client. 0 leaves Express'
  // default in place, which is right for local or direct connections.
  const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
  if (trustProxy > 0) {
    app.getHttpAdapter().getInstance().set('trust proxy', trustProxy);
  }

  // Enable global validation pipe for DTO validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Set a global prefix for all routes
  app.setGlobalPrefix('api', {
    exclude: [
      {
        path: ':shortCode',
        method: RequestMethod.GET,
      },
    ],
  });

  return app;
}
