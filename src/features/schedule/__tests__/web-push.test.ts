import { keyBytes, pushAvailability } from '../web-push';

const host = {
  isWeb: true,
  hasServiceWorker: true,
  hasPushManager: true,
  hasNotification: true,
  isAppleMobile: false,
  isStandalone: false,
  permission: 'default' as const,
};

describe('web push availability', () => {
  it('lets a desktop or Android browser ask, and says when the browser blocked it', () => {
    expect(pushAvailability(host)).toBe('off');
    expect(pushAvailability({ ...host, permission: 'denied' })).toBe('blocked');
  });

  it('needs the app on the Home Screen on an iPhone, and is off in the phone apps', () => {
    expect(pushAvailability({ ...host, isAppleMobile: true, hasPushManager: false })).toBe('install-first');
    expect(pushAvailability({ ...host, isAppleMobile: true, isStandalone: true })).toBe('off');
    expect(pushAvailability({ ...host, isWeb: false })).toBe('unsupported');
    expect(pushAvailability({ ...host, hasPushManager: false })).toBe('unsupported');
  });

  it('turns a URL-safe base64 key into bytes', () => {
    expect(Array.from(keyBytes('AQID_-8'))).toEqual([1, 2, 3, 255, 239]);
  });
});
