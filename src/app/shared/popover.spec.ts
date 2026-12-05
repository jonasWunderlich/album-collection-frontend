import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { popover } from './popover';

@Component({
  selector: 'app-popover-host',
  template: `
    <button
      type="button"
      class="trigger"
      [attr.aria-expanded]="open()"
      (click)="open.set(!open())"
    >
      open
    </button>
    @if (open()) {
      <div class="popup"><button type="button" class="option">option</button></div>
    }
  `,
})
class PopoverHost {
  readonly open = signal(false);
  constructor() {
    popover({ isOpen: this.open, close: () => this.open.set(false) });
  }
}

describe('popover', () => {
  let fixture: ComponentFixture<PopoverHost>;
  let element: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(PopoverHost);
    element = fixture.nativeElement;
    document.body.appendChild(element);
    await fixture.whenStable();
  });

  afterEach(() => element.remove());

  async function openPopup(): Promise<void> {
    const trigger = element.querySelector<HTMLButtonElement>('.trigger')!;
    trigger.focus();
    trigger.click();
    await fixture.whenStable();
  }

  it('stays open on clicks inside', async () => {
    await openPopup();
    element.querySelector<HTMLButtonElement>('.option')!.click();
    expect(fixture.componentInstance.open()).toBe(true);
  });

  it('closes on a click outside', async () => {
    await openPopup();
    document.body.click();
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('closes on Escape and gives the focus back to the trigger', async () => {
    await openPopup();
    element.querySelector<HTMLButtonElement>('.option')!.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(fixture.componentInstance.open()).toBe(false);
    expect(document.activeElement).toBe(element.querySelector('.trigger'));
  });

  it('leaves the focus alone on Escape when it is elsewhere', async () => {
    const outside = document.createElement('input');
    document.body.appendChild(outside);
    await openPopup();
    outside.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(fixture.componentInstance.open()).toBe(false);
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });

  it('stops listening once destroyed', async () => {
    await openPopup();
    const close = vi.spyOn(fixture.componentInstance.open, 'set');
    fixture.destroy();
    document.body.click();
    expect(close).not.toHaveBeenCalled();
  });
});
