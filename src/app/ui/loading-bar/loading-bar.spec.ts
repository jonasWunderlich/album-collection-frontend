import { TestBed } from '@angular/core/testing';

import { LoadingBar } from './loading-bar';

describe('LoadingBar', () => {
  it('announces itself as a progress bar', async () => {
    const fixture = TestBed.createComponent(LoadingBar);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.getAttribute('role')).toBe('progressbar');
    expect(host.getAttribute('aria-busy')).toBe('true');
  });
});
