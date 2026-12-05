import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BASE_PATH } from '../../../../api';
import { provideQueryCache } from '../../../../shared/query';
import { PlaceMap } from './place-map';

describe('PlaceMap', () => {
  let fixture: ComponentFixture<PlaceMap>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PlaceMap],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideQueryCache(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PlaceMap);
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));

  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  }

  it('marks the city when the backend knows it', async () => {
    fixture.componentRef.setInput('city', 'Calgary');
    fixture.componentRef.setInput('country', 'CA');
    TestBed.tick();

    http
      .expectOne(r => r.url === '/city' && r.params.get('name') === 'Calgary')
      .flush({
        name: 'Calgary',
        lat: 51.05,
        lon: -114.07,
      });
    await settle();

    expect(fixture.componentInstance.marker()).toEqual({
      lat: 51.05,
      lon: -114.07,
      label: 'Calgary',
      main: true,
    });
    http.expectNone(r => r.url === '/country');
  });

  it('falls back to the country area by ISO code when the city is unknown', async () => {
    fixture.componentRef.setInput('city', 'Nowhere');
    fixture.componentRef.setInput('country', 'DE');
    TestBed.tick();

    http
      .expectOne(r => r.url === '/city')
      .flush('', { status: 404, statusText: 'Not Found' });
    await settle();

    http
      .expectOne(r => r.url === '/country' && r.params.get('iso') === 'DE')
      .flush({
        bounds: [
          [47.3, 5.9],
          [55.1, 15.0],
        ],
      });
    await settle();

    expect(fixture.componentInstance.marker()).toBeUndefined();
    expect(fixture.componentInstance.countryBounds()).toEqual([
      [47.3, 5.9],
      [55.1, 15.0],
    ]);
  });
});
