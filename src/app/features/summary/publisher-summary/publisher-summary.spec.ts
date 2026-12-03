import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BASE_PATH } from '../../../api';
import { PublisherSummary } from './publisher-summary';

describe('PublisherSummary', () => {
  let fixture: ComponentFixture<PublisherSummary>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublisherSummary],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PublisherSummary);
  });

  afterEach(() => {
    // The map looks up where the entry comes from; covered by PlaceMap itself.
    http.match(r => r.url === '/city' || r.url === '/country');
    http.verify({ ignoreCancelled: true });
  });

  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  }

  function text(): string {
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('sends no request without name or discogsId', () => {
    TestBed.tick();
    http.expectNone(r => r.url === '/publisher');
  });

  it('loads the label by name and shows the summary', async () => {
    fixture.componentRef.setInput('name', '1 + 2 Records');
    TestBed.tick();

    const req = http.expectOne(r => r.url === '/publisher');
    // The Swagger client encodes the values itself, so "+" reaches the backend as %2B.
    expect(req.request.urlWithParams).toBe('/publisher?name=1%20%2B%202%20Records');
    req.flush({
      name: '1 + 2 Records',
      discogsId: 46150,
      type: null,
      country: null,
      description: {},
      parentLabel: 'Barn Homes',
      sublabels: ['Small One', { name: 'Small Two' }],
      genres: ['Rock'],
      styles: ['Garage Rock'],
      links: [{ portal: 'discogs', url: 'https://www.discogs.com/label/46150' }],
      firstYear: '1992',
      myRating: null,
      myRatedAlbums: 0,
      communityRating: 8.2,
      communityVotes: 21,
    });
    await settle();

    expect(text()).toContain('1 + 2 Records');
    expect(text()).toContain('since 1992');
    expect(text()).toContain('community 8.2');
    expect(text()).not.toContain('my rating');
    expect(text()).toContain('Barn Homes');
    expect(text()).toContain('Small One');
    expect(text()).toContain('Small Two');
    expect(text()).toContain('Garage Rock');
    const link = fixture.nativeElement.querySelector(
      'a.link-external',
    ) as HTMLAnchorElement;
    expect(link.href).toBe('https://www.discogs.com/label/46150');
  });

  it('shows the first five sublabels and the rest behind +N mehr', async () => {
    fixture.componentRef.setInput('name', 'X');
    TestBed.tick();
    const sublabels = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'];
    http.expectOne(r => r.url === '/publisher').flush({ name: 'X', sublabels });
    await settle();

    const el = fixture.nativeElement as HTMLElement;
    const shown = () =>
      [...el.querySelectorAll('app-info-ranking a')].map(a => a.textContent?.trim());
    const toggle = () =>
      el.querySelector('app-info-ranking .toggle') as HTMLButtonElement;
    expect(shown()).toEqual(['A1', 'A2', 'A3', 'A4', 'A5']);
    expect(toggle().textContent?.trim()).toBe('+3 mehr');

    toggle().click();
    TestBed.tick();
    expect(shown()).toEqual(sublabels);
    expect(toggle().textContent?.trim()).toBe('weniger');

    toggle().click();
    TestBed.tick();
    expect(shown().length).toBe(5);
  });

  it('asks by discogsId when one is given', () => {
    fixture.componentRef.setInput('discogsId', 46150);
    TestBed.tick();
    expect(
      http.expectOne(r => r.url === '/publisher').request.params.get('discogsId'),
    ).toBe('46150');
  });

  it('shows nothing for an unknown label', async () => {
    fixture.componentRef.setInput('name', 'Nobody');
    TestBed.tick();
    http
      .expectOne(r => r.url === '/publisher')
      .flush('Not found', { status: 404, statusText: 'Not Found' });
    await settle();

    expect(fixture.nativeElement.querySelector('.summary')).toBeNull();
  });

  it('shows the image from the data and hides it when it fails to load', async () => {
    fixture.componentRef.setInput('name', 'X');
    TestBed.tick();
    http
      .expectOne(r => r.url === '/publisher')
      .flush({
        name: 'X',
        images: [
          { type: 'secondary', uri: 'https://img/2.jpg' },
          { type: 'primary', uri: 'https://img/1.jpg' },
        ],
      });
    await settle();

    const img = fixture.nativeElement.querySelector('img.portrait') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('https://img/1.jpg');

    img.dispatchEvent(new Event('error'));
    TestBed.tick();
    expect(fixture.nativeElement.querySelector('img.portrait')).toBeNull();
  });

  it('shows no image when the data has none', async () => {
    fixture.componentRef.setInput('name', 'X');
    TestBed.tick();
    http.expectOne(r => r.url === '/publisher').flush({ name: 'X' });
    await settle();

    expect(fixture.nativeElement.querySelector('.summary')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('img.portrait')).toBeNull();
  });
});
