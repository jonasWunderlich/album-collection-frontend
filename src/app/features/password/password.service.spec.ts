import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { PASSWORD_CONFIG } from '../../../password.config';
import { PasswordService } from './password.service';

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

describe('PasswordService share link', () => {
  let service: PasswordService;
  let router: Router;

  beforeEach(() => {
    document.cookie = 'app_auth=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    service = TestBed.inject(PasswordService);
    router = TestBed.inject(Router);
  });

  afterEach(() => window.history.replaceState(null, '', '/'));

  it('logs in with a matching key, stores the cookie and removes only the key', async () => {
    const key = await sha256(PASSWORD_CONFIG.password);
    window.history.replaceState(null, '', `/?genre=Jazz&key=${key}`);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(await service.isAuthenticated()).toBe(true);
    expect(document.cookie).toContain(`app_auth=${key}`);
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { key: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });

  it('ignores a wrong key but still removes it from the URL', async () => {
    window.history.replaceState(null, '', '/?key=wrong');
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    expect(await service.isAuthenticated()).toBe(false);
    expect(document.cookie).not.toContain('app_auth=');
    expect(navigate).toHaveBeenCalled();
  });

  it('does not navigate without a key', async () => {
    const navigate = vi.spyOn(router, 'navigate');
    expect(await service.isAuthenticated()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });
});
