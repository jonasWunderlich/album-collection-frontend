import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { BASE_PATH } from '../../../api';

import { provideQueryCache } from '../../../shared/query';
import { SuggestionData } from '../suggestion-data';
import { ControlsRow } from './controls-row';

describe('ControlsRow', () => {
  let component: ControlsRow;
  let fixture: ComponentFixture<ControlsRow>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ControlsRow],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideQueryCache(),
        { provide: BASE_PATH, useValue: '' },
        // Stands in for the extra search without category filters.
        {
          provide: SuggestionData,
          useValue: {
            albums: signal([{ albumArtist: ['Nas'] }]),
            load: () => undefined,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ControlsRow);
    component = fixture.componentInstance;
    TestBed.tick();
    // The period chip loads the years and decades of the collection for its picker.
    TestBed.inject(HttpTestingController)
      .expectOne('/yearsAndDecades')
      .flush({ releaseYears: [], decades: [] });
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('turns a suggestion into a filter, keeps the other filters and clears the search', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/?tino=true&search=hop');
    fixture.componentRef.setInput('albums', [
      { genre: ['Hip Hop'], style: ['Trip Hop'] },
    ]);
    await fixture.whenStable();

    const input: HTMLInputElement = fixture.nativeElement.querySelector('.search-input');
    input.dispatchEvent(new Event('focus'));
    await fixture.whenStable();
    const options = fixture.nativeElement.querySelectorAll('.suggestion');
    expect(
      [...options].map((o: Element) =>
        [...o.querySelectorAll('span')].map(span => span.textContent).join(' '),
      ),
    ).toEqual(['Genre Hip Hop', 'Style Trip Hop']);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();
    expect(router.url).toBe('/?tino=true&genre=Hip%20Hop');
  });

  it('replaces a set filter of the same kind in place', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/?albumArtist=Mos%20Def&tino=true&search=nas');
    const input: HTMLInputElement = fixture.nativeElement.querySelector('.search-input');
    input.dispatchEvent(new Event('focus'));
    await fixture.whenStable();

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();
    expect(router.url).toBe('/?albumArtist=Nas&tino=true');
  });
});
