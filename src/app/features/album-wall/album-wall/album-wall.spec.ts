import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { QueryClient } from '@tanstack/angular-query';
import { testAlbum } from '../../../../testing/test-album';
import { BASE_PATH, PagedResponseAlbum } from '../../../api';
import { provideQueryCache } from '../../../shared/query';
import { AlbumWallStore } from '../album-wall-store';
import { AlbumWall } from './album-wall';

function page(index: number, totalPages: number, titles: string[]): PagedResponseAlbum {
  return {
    page: index,
    size: 40,
    totalPages,
    totalElements: titles.length,
    content: titles.map(title => testAlbum({ title, urlCover: `/cover/${title}.jpg` })),
  };
}

describe('AlbumWall', () => {
  let fixture: ComponentFixture<AlbumWall>;
  let http: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AlbumWall],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideQueryCache(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    // The cache asks twice more after a server error; in these tests the first failure counts.
    const client = TestBed.inject(QueryClient);
    client.setDefaultOptions({
      queries: { ...client.getDefaultOptions().queries, retry: false },
    });
    await router.navigateByUrl('/?genre=Jazz&sortBy=rating&sortDir=desc');

    fixture = TestBed.createComponent(AlbumWall);
    TestBed.tick();
    // The info boxes are a deferred block; load it as the browser would right after rendering.
    const [boxes] = await fixture.getDeferBlocks();
    await boxes.render(DeferBlockState.Complete);
    http.expectOne('/yearsAndDecades').flush({ releaseYears: [], decades: [] });
  });

  afterEach(() => {
    // The genre summary above the tiles loads the genre; not part of these tests.
    http.match(r => r.url === '/genre');
    http.verify({ ignoreCancelled: true });
  });

  it('loads the summary of the filtered genre', () => {
    TestBed.tick();
    const req = http.expectOne(r => r.url === '/genre');
    expect(req.request.params.get('name')).toBe('Jazz');
    http.match(r => r.url === '/albums');
  });

  it('shows only the box of the first category filter', async () => {
    await router.navigateByUrl('/?city=New%20York&genre=Jazz');
    TestBed.tick();
    http.match(r => r.url === '/genre');
    expect(fixture.componentInstance.categoryBox()).toEqual({
      kind: 'city',
      name: 'New York',
    });
    TestBed.tick();
    http.expectNone(r => r.url === '/genre');
    http.match(r => r.url === '/city');
    http.match(r => r.url === '/albums');
  });

  it('keeps the year box while it is the first filter, a later genre only narrows', async () => {
    await router.navigateByUrl('/?releaseYear=2025&genre=Hip%20Hop');
    TestBed.tick();
    expect(fixture.componentInstance.period()).toEqual({
      key: 'releaseYear',
      value: 2025,
    });
    expect(fixture.componentInstance.categoryBox()).toBeUndefined();
    http.match(() => true);

    // The router treats the same params in another order as unchanged, so go via another URL.
    await router.navigateByUrl('/?genre=Hip%20Hop');
    TestBed.tick();
    http.match(() => true);
    await router.navigateByUrl('/?genre=Hip%20Hop&releaseYear=2025');
    TestBed.tick();
    expect(fixture.componentInstance.period()).toBeUndefined();
    expect(fixture.componentInstance.categoryBox()).toEqual({
      kind: 'genre',
      name: 'Hip Hop',
    });
    http.match(() => true);
  });

  /** Lets the resource pick up a flushed response and the view render it. */
  async function settle() {
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  }

  function expectAlbumsRequest(pageIndex: number) {
    TestBed.tick();
    return http.expectOne(
      r => r.url === '/albums' && r.params.get('page') === `${pageIndex}`,
    );
  }

  it('loads the first page with the filters from the URL', async () => {
    const req = expectAlbumsRequest(0);
    expect(req.request.params.get('genre')).toBe('Jazz');
    expect(req.request.params.get('sortBy')).toBe('rating');
    expect(req.request.params.get('size')).toBe('40');
    expect(req.request.params.has('city')).toBe(false);

    req.flush(page(0, 1, ['A', 'B']));
    await settle();

    expect(fixture.componentInstance.albums().map(a => a.title)).toEqual(['A', 'B']);
    expect(fixture.debugElement.injector.get(AlbumWallStore).isLastPage()).toBe(true);
  });

  it('appends further pages until the last page', async () => {
    expectAlbumsRequest(0).flush(page(0, 2, ['A', 'B']));
    await settle();

    // The (empty) test document is never "full", so the next page loads by itself.
    expectAlbumsRequest(1).flush(page(1, 2, ['C']));
    await settle();

    expect(fixture.componentInstance.albums().map(a => a.title)).toEqual(['A', 'B', 'C']);
    expect(fixture.debugElement.injector.get(AlbumWallStore).isLastPage()).toBe(true);
    TestBed.tick();
    http.expectNone(r => r.url === '/albums');
  });

  it('starts over when the filters change', async () => {
    expectAlbumsRequest(0).flush(page(0, 1, ['A']));
    await settle();

    await router.navigateByUrl('/?genre=Rock');
    TestBed.tick();
    expect(fixture.componentInstance.albums()).toEqual([]);

    const req = expectAlbumsRequest(0);
    expect(req.request.params.get('genre')).toBe('Rock');
    req.flush(page(0, 1, ['R']));
    await settle();

    expect(fixture.componentInstance.albums().map(a => a.title)).toEqual(['R']);
  });

  it('shows all pages of filters seen before at once, without a request', async () => {
    expectAlbumsRequest(0).flush(page(0, 2, ['A', 'B']));
    await settle();
    expectAlbumsRequest(1).flush(page(1, 2, ['C']));
    await settle();

    await router.navigateByUrl('/?genre=Rock');
    TestBed.tick();
    expectAlbumsRequest(0).flush(page(0, 1, ['R']));
    await settle();

    await router.navigateByUrl('/?genre=Jazz&sortBy=rating&sortDir=desc');
    TestBed.tick();
    expect(fixture.componentInstance.albums().map(a => a.title)).toEqual(['A', 'B', 'C']);
    http.expectNone(r => r.url === '/albums');
  });

  describe('when a request fails', () => {
    const serverError = { status: 500, statusText: 'Server Error' };

    function text(): string {
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    }

    function retryButton(): HTMLButtonElement | null {
      return (fixture.nativeElement as HTMLElement).querySelector(
        'app-load-error button',
      );
    }

    it('shows the error instead of "no albums" and loads again on retry', async () => {
      expectAlbumsRequest(0).flush('down', serverError);
      await settle();

      expect(text()).toContain('Konnte nicht geladen werden');
      expect(text()).not.toContain('No albums found');

      retryButton()!.click();
      TestBed.tick();
      expect(retryButton()).toBeNull();
      expectAlbumsRequest(0).flush(page(0, 1, ['A']));
      await settle();

      expect(fixture.componentInstance.albums().map(a => a.title)).toEqual(['A']);
      expect(text()).not.toContain('Konnte nicht geladen werden');
    });

    it('keeps the loaded albums and asks again only for the page that failed', async () => {
      expectAlbumsRequest(0).flush(page(0, 2, ['A', 'B']));
      await settle();
      expectAlbumsRequest(1).flush('down', serverError);
      await settle();

      expect(fixture.componentInstance.albums().map(a => a.title)).toEqual(['A', 'B']);
      expect(text()).toContain('Konnte nicht geladen werden');

      retryButton()!.click();
      expectAlbumsRequest(1).flush(page(1, 2, ['C']));
      await settle();

      expect(fixture.componentInstance.albums().map(a => a.title)).toEqual([
        'A',
        'B',
        'C',
      ]);
      expect(text()).not.toContain('Konnte nicht geladen werden');
    });
  });
});
