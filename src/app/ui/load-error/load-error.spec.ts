import { TestBed } from '@angular/core/testing';

import { LoadError } from './load-error';

describe('LoadError', () => {
  it('says that loading failed and offers to try again', async () => {
    const fixture = TestBed.createComponent(LoadError);
    let retries = 0;
    fixture.componentInstance.retry.subscribe(() => retries++);
    await fixture.whenStable();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.getAttribute('role')).toBe('alert');
    expect(host.textContent).toContain('Konnte nicht geladen werden');

    const button = host.querySelector('button')!;
    expect(button.textContent).toContain('Nochmal versuchen');
    button.click();
    expect(retries).toBe(1);
  });
});
