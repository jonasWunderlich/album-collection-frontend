import { inject, Service, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PASSWORD_CONFIG } from '../../../password.config';

const COOKIE_NAME = 'app_auth';
/** Query parameter of a share link: `?key=<sha256 of the password>` (see scripts/share-link.mjs). */
const SHARE_KEY_PARAM = 'key';

@Service()
export class PasswordService {
  private readonly router = inject(Router);
  private readonly configuredHash: Promise<string>;
  readonly authenticated = signal(false);

  constructor() {
    this.configuredHash = this.sha256(PASSWORD_CONFIG.password);
  }

  /**
   * Returns true if the stored cookie matches the current configured password hash.
   * A share link (`?key=…`) logs in first: a matching key is stored as the cookie,
   * and the parameter is removed from the address bar either way.
   */
  async isAuthenticated(): Promise<boolean> {
    await this.consumeShareKey();
    const cookieHash = this.getCookie(COOKIE_NAME);
    if (!cookieHash) return false;
    const currentHash = await this.configuredHash;
    const result = cookieHash === currentHash;
    this.authenticated.set(result);
    return result;
  }

  /** Validates the entered password and, if correct, stores the hash as a cookie. */
  async login(enteredPassword: string): Promise<boolean> {
    const enteredHash = await this.sha256(enteredPassword);
    return this.loginWithHash(enteredHash);
  }

  private async loginWithHash(hash: string): Promise<boolean> {
    const currentHash = await this.configuredHash;
    if (hash !== currentHash) return false;
    // Store hash in cookie – valid for 365 days
    const expires = new Date();
    expires.setFullYear(expires.getFullYear() + 1);
    document.cookie = `${COOKIE_NAME}=${hash}; expires=${expires.toUTCString()}; path=/; SameSite=Strict`;
    this.authenticated.set(true);
    return true;
  }

  private async consumeShareKey(): Promise<void> {
    const key = new URLSearchParams(window.location.search).get(SHARE_KEY_PARAM);
    if (key === null) return;
    await this.loginWithHash(key.trim().toLowerCase());
    await this.router.navigate([], {
      queryParams: { [SHARE_KEY_PARAM]: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private getCookie(name: string): string | null {
    const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : null;
  }

  private async sha256(message: string): Promise<string> {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }
}
