import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Collapsible } from './collapsible';

@Component({
  imports: [Collapsible],
  template: `<app-collapsible label="Sublabels" [count]="3" [resetKey]="key()">
    <span class="item">Inside</span>
  </app-collapsible>`,
})
class Host {
  readonly key = signal('A');
}

describe('Collapsible', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const toggle = () => el().querySelector('.toggle') as HTMLButtonElement;
  const panelClosed = () => el().querySelector('.panel')!.hasAttribute('inert');

  it('starts closed and shows label and count', () => {
    expect(toggle().textContent?.replace(/\s+/g, '')).toBe('Sublabels3›');
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(panelClosed()).toBe(true);
    expect(el().querySelector('.item')).not.toBeNull();
  });

  it('opens and closes on click', () => {
    toggle().click();
    fixture.detectChanges();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(panelClosed()).toBe(false);
    expect(el().querySelector('app-collapsible')!.classList).toContain('open');

    toggle().click();
    fixture.detectChanges();
    expect(panelClosed()).toBe(true);
  });

  it('closes again when the reset key changes', () => {
    toggle().click();
    fixture.detectChanges();
    fixture.componentInstance.key.set('B');
    fixture.detectChanges();
    expect(panelClosed()).toBe(true);
  });
});
