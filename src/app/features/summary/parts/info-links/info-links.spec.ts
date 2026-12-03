import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InfoLinks } from './info-links';

describe('InfoLinks', () => {
  let fixture: ComponentFixture<InfoLinks>;
  const links = ['A', 'B', 'C', 'D', 'E'].map(label => ({
    label,
    url: `https://${label}.example`,
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(InfoLinks);
    fixture.componentRef.setInput('links', links);
    fixture.componentRef.setInput('limit', 2);
    fixture.detectChanges();
  });

  const el = () => fixture.nativeElement as HTMLElement;
  const shown = () =>
    [...el().querySelectorAll('a.link-external')].map(a => a.textContent?.trim());
  const toggle = () => el().querySelector('.toggle') as HTMLButtonElement | null;

  it('shows the first links and the rest behind +N mehr', () => {
    expect(shown()).toEqual(['A ↗', 'B ↗']);
    expect(toggle()?.textContent?.trim()).toBe('+3 mehr');

    toggle()!.click();
    fixture.detectChanges();
    expect(shown().length).toBe(5);
    expect(toggle()?.textContent?.trim()).toBe('weniger');

    toggle()!.click();
    fixture.detectChanges();
    expect(shown().length).toBe(2);
  });

  it('shows no toggle when all links fit', () => {
    fixture.componentRef.setInput('limit', 6);
    fixture.detectChanges();
    expect(shown().length).toBe(5);
    expect(toggle()).toBeNull();
  });

  it('shows all links instead of hiding only one or two', () => {
    fixture.componentRef.setInput('limit', 3);
    fixture.detectChanges();
    expect(shown().length).toBe(5);
    expect(toggle()).toBeNull();
  });
});
