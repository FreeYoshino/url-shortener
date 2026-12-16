import { getClientTracker } from './client-ip-tracker';

describe('getClientTracker', () => {
  it('should prefer CF-Connecting-IP over req.ip and X-Forwarded-For', () => {
    expect(
      getClientTracker({
        headers: {
          'cf-connecting-ip': '203.0.113.10',
          'x-forwarded-for': '198.51.100.7',
        },
        ip: '127.0.0.1',
      }),
    ).toBe('203.0.113.10');
  });

  it('should trim the header value and use the first entry when duplicated', () => {
    expect(getClientTracker({ headers: { 'cf-connecting-ip': ' 203.0.113.10 ' } })).toBe(
      '203.0.113.10',
    );
    expect(
      getClientTracker({ headers: { 'cf-connecting-ip': ['203.0.113.10', '203.0.113.20'] } }),
    ).toBe('203.0.113.10');
  });

  it('should fall back to req.ip when CF-Connecting-IP is missing or blank', () => {
    expect(getClientTracker({ headers: {}, ip: '203.0.113.30' })).toBe('203.0.113.30');
    expect(getClientTracker({ headers: { 'cf-connecting-ip': '   ' }, ip: '203.0.113.30' })).toBe(
      '203.0.113.30',
    );
    expect(getClientTracker({ ip: '203.0.113.30' })).toBe('203.0.113.30');
  });

  it('should normalize IPv4-mapped IPv6 addresses to IPv4', () => {
    expect(getClientTracker({ headers: { 'cf-connecting-ip': '::ffff:203.0.113.10' } })).toBe(
      '203.0.113.10',
    );
  });

  it('should group IPv6 clients by /64 subnet like the default tracker', () => {
    const first = getClientTracker({ headers: { 'cf-connecting-ip': '2001:db8:1:2::1' } });
    const second = getClientTracker({ headers: { 'cf-connecting-ip': '2001:db8:1:2:abcd::9' } });
    const other = getClientTracker({ headers: { 'cf-connecting-ip': '2001:db8:1:3::1' } });

    expect(first).toBe('2001:db8:1:2::/64');
    expect(first).toBe(second);
    expect(first).not.toBe(other);
  });
});
