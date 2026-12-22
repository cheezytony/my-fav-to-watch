import { canRegisterServiceWorker, registerServiceWorker, SERVICE_WORKER_URL } from '@/config/service-worker';

const PRODUCTION_WEB = { isDev: false, isWeb: true, hasServiceWorker: true, isSecure: true };

describe('canRegisterServiceWorker', () => {
  it('allows a production web build on a secure page', () => {
    expect(canRegisterServiceWorker(PRODUCTION_WEB)).toBe(true);
  });

  it.each([
    ['in development', { ...PRODUCTION_WEB, isDev: true }],
    ['on a phone build', { ...PRODUCTION_WEB, isWeb: false }],
    ['in a browser without service workers', { ...PRODUCTION_WEB, hasServiceWorker: false }],
    ['on a page that is not secure', { ...PRODUCTION_WEB, isSecure: false }],
  ])('refuses %s', (_label, host) => {
    expect(canRegisterServiceWorker(host)).toBe(false);
  });
});

describe('registerServiceWorker', () => {
  const register = jest.fn();

  beforeEach(() => {
    register.mockReset();
    Object.defineProperty(globalThis.navigator, 'serviceWorker', { configurable: true, value: { register } });
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis.navigator, 'serviceWorker');
  });

  it('registers sw.js for the whole site', () => {
    register.mockResolvedValue({});

    registerServiceWorker(PRODUCTION_WEB);

    expect(register).toHaveBeenCalledWith(SERVICE_WORKER_URL, { scope: '/' });
  });

  it('does nothing in development', () => {
    registerServiceWorker({ ...PRODUCTION_WEB, isDev: true });

    expect(register).not.toHaveBeenCalled();
  });

  it('swallows a failed registration', async () => {
    register.mockRejectedValue(new Error('blocked'));

    expect(() => registerServiceWorker(PRODUCTION_WEB)).not.toThrow();

    await Promise.resolve();
  });
});
