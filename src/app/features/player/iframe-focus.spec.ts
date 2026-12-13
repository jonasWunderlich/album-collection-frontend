import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FOCUS_RETURN_MS, IframeFocus } from './iframe-focus';

@Component({ template: '' })
class Listener {
  readonly clicked: HTMLIFrameElement[] = [];
  constructor() {
    inject(IframeFocus).onClick(iframe => this.clicked.push(iframe));
  }
}

describe('IframeFocus', () => {
  afterEach(() => vi.useRealTimers());

  it('reports a click into an iframe and takes the focus back, so the next click counts too', () => {
    vi.useFakeTimers();
    const listener = TestBed.createComponent(Listener).componentInstance;
    const first = document.body.appendChild(document.createElement('iframe'));
    const second = document.body.appendChild(document.createElement('iframe'));

    // A click into the first player: the window loses the focus to it
    first.focus();
    window.dispatchEvent(new Event('blur'));
    vi.advanceTimersByTime(0);
    expect(listener.clicked).toEqual([first]);
    expect(document.activeElement).toBe(first);

    vi.advanceTimersByTime(FOCUS_RETURN_MS);
    expect(document.activeElement).not.toBe(first);

    // Then into the second: noticed as well
    second.focus();
    window.dispatchEvent(new Event('blur'));
    vi.advanceTimersByTime(0);
    expect(listener.clicked).toEqual([first, second]);

    first.remove();
    second.remove();
  });

  it('ignores the window losing the focus to something else', () => {
    vi.useFakeTimers();
    const listener = TestBed.createComponent(Listener).componentInstance;
    window.dispatchEvent(new Event('blur'));
    vi.advanceTimersByTime(FOCUS_RETURN_MS);
    expect(listener.clicked).toEqual([]);
  });
});
