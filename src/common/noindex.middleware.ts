import type { NextFunction, Request, Response } from 'express';

/**
 * Marks every response with `X-Robots-Tag: noindex` so the public demo is not indexed by search engines and scanners.
 *
 * @param _req - Incoming request (unused).
 * @param res - Outgoing response whose header is set.
 * @param next - Passes control to the next middleware or route handler.
 */
export function noindexMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Robots-Tag', 'noindex');
  next();
}
