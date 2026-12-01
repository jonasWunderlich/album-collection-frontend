import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DescriptionCarousel } from './description-carousel';

describe('DescriptionCarousel', () => {
  let fixture: ComponentFixture<DescriptionCarousel>;
  const long = 'word '.repeat(100).trim(); // 499 characters

  beforeEach(() => {
    fixture = TestBed.createComponent(DescriptionCarousel);
  });

  function el(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function show(texts: { source: string; text: string }[]) {
    fixture.componentRef.setInput('texts', texts);
    fixture.detectChanges();
  }

  function click(selector: string, index = 0) {
    (el().querySelectorAll(selector)[index] as HTMLButtonElement).click();
    fixture.detectChanges();
  }

  it('shows a short text in full with its source and without arrows', () => {
    show([{ source: 'wikipedia', text: 'Short text.' }]);
    expect(el().querySelector('.text')?.textContent?.trim()).toBe('Short text.');
    expect(el().textContent).toContain('Quelle: wikipedia');
    expect(el().querySelector('.arrow')).toBeNull();
    expect(el().querySelector('.more')).toBeNull();
  });

  it('cuts a long text and expands it on Weiterlesen', () => {
    show([{ source: '', text: long }]);
    const text = () => el().querySelector('.text')?.textContent ?? '';
    expect(text()).toContain('…');
    expect(text().length).toBeLessThan(long.length);
    expect(el().textContent).not.toContain('Quelle');

    click('.more');
    expect(text()).toContain(long);
    expect(el().querySelector('.more')?.textContent?.trim()).toBe('Weniger');
  });

  it('steps through the texts with the arrows and collapses again', () => {
    show([
      { source: 'wikipedia', text: long },
      { source: 'discogs', text: 'Second.' },
      { source: 'lastfm', text: 'Third.' },
    ]);
    expect(el().querySelector('.count')?.textContent?.trim()).toBe('1 / 3');
    click('.more');

    click('.arrow', 1);
    expect(el().textContent).toContain('Second.');
    expect(el().textContent).toContain('Quelle: discogs');

    click('.arrow', 0);
    click('.arrow', 0);
    expect(el().textContent).toContain('Third.');
    expect(el().querySelector('.count')?.textContent?.trim()).toBe('3 / 3');

    click('.arrow', 1);
    expect(el().querySelector('.text')?.textContent).toContain('…');
  });
});
