import { normalizeIp } from '@nestjs/throttler';

export interface ClientIpRequest {
  headers?: Record<string, string | string[] | undefined>;
  ip?: string;
}

/**
 * Throttler tracker that resolves the client identity for rate limiting.
 *
 * On Render, public traffic passes through Cloudflare and Render's load
 * balancer. Cloudflare sets CF-Connecting-IP to the real client address and
 * rejects client-supplied values with HTTP 403, so the header is both stable
 * and unforgeable. Hop-count-based `req.ip` (TRUST_PROXY) alone occasionally
 * resolved to a different proxy address on Render, splitting one client across
 * several buckets, so `req.ip` is kept only as a fallback for local/direct
 * traffic and requests that do not come through Cloudflare.
 */
export function getClientTracker(req: ClientIpRequest): string {
  const header = req.headers?.['cf-connecting-ip'];
  const value = Array.isArray(header) ? header[0] : header;
  const raw = typeof value === 'string' && value.trim() !== '' ? value.trim() : req.ip;

  return normalizeIp(raw ?? '');
}
