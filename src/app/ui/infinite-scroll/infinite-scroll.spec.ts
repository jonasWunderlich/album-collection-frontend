import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { InfiniteScroll } from './infinite-scroll';

@Component({
  imports: [InfiniteScroll],
  template: `<div [appInfiniteScroll]="entries()" (nearEnd)="calls = calls + 1"></div>`,
})
class Host {
  readonly entries = signal([1, 2]);
  calls = 0;
}

describe('InfiniteScroll', () => {
  it('asks for more after each render while the end is near the screen', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    // The test DOM has no layout: the end sits at the top, right in view
    expect(fixture.componentInstance.calls).toBe(1);

    fixture.componentInstance.entries.set([1, 2, 3]);
    await fixture.whenStable();
    expect(fixture.componentInstance.calls).toBe(2);
  });
});
