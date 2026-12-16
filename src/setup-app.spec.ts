import { INestApplication } from '@nestjs/common';
import { parseTrustProxy, setupApp } from './setup-app';

function fakeApp(): { app: INestApplication; set: jest.Mock; use: jest.Mock } {
  const set = jest.fn();
  const use = jest.fn();
  const app = {
    use,
    useGlobalPipes: jest.fn(),
    setGlobalPrefix: jest.fn(),
    getHttpAdapter: () => ({ getInstance: () => ({ set }) }),
  };

  return { app: app as unknown as INestApplication, set, use };
}

describe('parseTrustProxy', () => {
  it('should return 0 when the value is undefined or blank', () => {
    expect(parseTrustProxy(undefined)).toBe(0);
    expect(parseTrustProxy('')).toBe(0);
    expect(parseTrustProxy('   ')).toBe(0);
  });

  it('should parse non-negative integer hop counts', () => {
    expect(parseTrustProxy('0')).toBe(0);
    expect(parseTrustProxy('1')).toBe(1);
    expect(parseTrustProxy(' 2 ')).toBe(2);
  });

  it.each(['true', 'false', '-1', '1.5', 'abc', '1,2', 'one'])(
    'rejects %s with a startup error',
    (raw) => {
      expect(() => parseTrustProxy(raw)).toThrow(/Invalid TRUST_PROXY/);
    },
  );
});

describe('setupApp trust proxy', () => {
  let previous: string | undefined;

  beforeEach(() => {
    previous = process.env.TRUST_PROXY;
  });

  afterEach(() => {
    if (previous === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = previous;
  });

  it('should not set trust proxy when TRUST_PROXY is unset or 0', () => {
    delete process.env.TRUST_PROXY;
    const unset = fakeApp();
    setupApp(unset.app);
    expect(unset.set).not.toHaveBeenCalled();

    process.env.TRUST_PROXY = '0';
    const zero = fakeApp();
    setupApp(zero.app);
    expect(zero.set).not.toHaveBeenCalled();
  });

  it('should set trust proxy to the configured hop count', () => {
    process.env.TRUST_PROXY = '1';
    const { app, set } = fakeApp();
    setupApp(app);
    expect(set).toHaveBeenCalledWith('trust proxy', 1);
  });

  it('should fail startup for an invalid value', () => {
    process.env.TRUST_PROXY = 'true';
    const { app } = fakeApp();
    expect(() => setupApp(app)).toThrow(/Invalid TRUST_PROXY/);
  });
});
