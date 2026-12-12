import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SmoothHeight } from './smooth-height';

@Component({
  imports: [SmoothHeight],
  template: `<app-smooth-height
    ><p>{{ text() }}</p>
    <iframe title="player"></iframe
  ></app-smooth-height>`,
})
class Host {
  readonly text = signal('old');
  readonly frame = viewChild.required(SmoothHeight);
}

describe('SmoothHeight', () => {
  afterEach(() => vi.restoreAllMocks());

  it('lays a still copy of the old content over the new one and fades it out', () => {
    const animations: { onfinish: (() => void) | null; oncancel: (() => void) | null }[] =
      [];
    const animate = vi.fn(() => {
      const animation = { onfinish: null, oncancel: null, cancel: vi.fn() };
      animations.push(animation);
      return animation as unknown as Animation;
    });
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      value: animate,
      configurable: true,
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      height: 100,
    } as DOMRect);
    try {
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      const host = fixture.nativeElement as HTMLElement;

      fixture.componentInstance.frame().crossfade();
      fixture.componentInstance.text.set('new');
      fixture.detectChanges();

      const ghost = host.querySelector<HTMLElement>('.ghost');
      expect(ghost?.textContent).toContain('old');
      expect(ghost?.querySelector('iframe')).toBeNull();
      expect(ghost?.getAttribute('aria-hidden')).toBe('true');
      expect(host.querySelector('.content')?.textContent).toContain('new');
      // Old copy fades out, new content fades in
      expect(animate).toHaveBeenCalledTimes(2);

      animations[0].onfinish?.();
      expect(host.querySelector('.ghost')).toBeNull();
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
    }
  });
});
