import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DescriptionText } from '../../shared/info-entry';
import { DescriptionCarousel } from './description-carousel';

describe('DescriptionCarousel', () => {
  let fixture: ComponentFixture<DescriptionCarousel>;
  const long = 'word '.repeat(200).trim(); // 999 characters

  beforeEach(() => {
    fixture = TestBed.createComponent(DescriptionCarousel);
  });

  function el(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function show(texts: DescriptionText[]) {
    fixture.componentRef.setInput('texts', texts);
    fixture.detectChanges();
  }

  function source(): string {
    return (el().querySelector('.source')?.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  function click(selector: string, index = 0) {
    (el().querySelectorAll(selector)[index] as HTMLButtonElement).click();
    fixture.detectChanges();
  }

  it('shows a short text in full with its source and without arrows', () => {
    show([{ source: 'wikipedia', text: 'Short text.' }]);
    expect(el().querySelector('.text')?.textContent?.trim()).toBe('Short text.');
    expect(source()).toBe('Quelle: Wikipedia');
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

  it('steps through the texts with the arrows and keeps them expanded', () => {
    const long2 = 'other '.repeat(150).trim();
    show([
      { source: 'wikipedia', text: long },
      { source: 'discogs', text: 'Second.' },
      { source: 'lastfm', text: long2 },
    ]);
    expect(el().querySelector('.count')?.textContent?.trim()).toBe('1 / 3');
    click('.more');
    expect(el().querySelector('.full')).not.toBeNull();

    click('.arrow', 1);
    expect(el().textContent).toContain('Second.');
    expect(source()).toBe('Quelle: Discogs');
    // short text: shown in full, nothing to collapse
    expect(el().querySelector('.more')).toBeNull();

    click('.arrow', 1);
    expect(el().querySelector('.count')?.textContent?.trim()).toBe('3 / 3');
    expect(el().querySelector('.full')?.textContent).toContain(long2);
    expect(el().querySelector('.more')?.textContent?.trim()).toBe('Weniger');

    click('.more');
    click('.arrow', 1);
    expect(el().querySelector('.count')?.textContent?.trim()).toBe('1 / 3');
    expect(el().querySelector('.full')).toBeNull();
    expect(el().querySelector('.text')?.textContent).toContain('…');
  });

  it('collapses again when the texts of another artist arrive', () => {
    show([{ source: 'wikipedia', text: long }]);
    click('.more');
    expect(el().querySelector('.full')).not.toBeNull();

    show([{ source: 'discogs', text: long + ' new' }]);
    expect(el().querySelector('.full')).toBeNull();
  });

  it('names language, license and links the source page', () => {
    show([
      {
        source: 'wikipedia',
        lang: 'de',
        url: 'https://de.wikipedia.org/wiki/4AD',
        license: 'CC BY-SA 4.0',
        text: 'Kurz.',
      },
    ]);
    expect(source()).toBe('Quelle: Wikipedia (de) · CC BY-SA 4.0');
    expect(el().querySelector<HTMLAnchorElement>('.source a')?.href).toBe(
      'https://de.wikipedia.org/wiki/4AD',
    );
  });

  it('shows Wikipedia headings as headings and leaves them out of the preview', () => {
    const text = `Intro ${long}\n\n\n== Geschichte ==\n\n=== Gründung ===\nErster Absatz.`;
    show([{ source: 'wikipedia', text }]);
    expect(el().querySelector('.text')?.textContent).not.toContain('==');

    click('.more');
    const headings = [...el().querySelectorAll('.heading')].map(h =>
      h.textContent?.trim(),
    );
    expect(headings).toEqual(['Geschichte', 'Gründung']);
    expect(el().querySelectorAll('.full .text').length).toBe(2);
    expect(el().textContent).not.toContain('==');
  });
});
