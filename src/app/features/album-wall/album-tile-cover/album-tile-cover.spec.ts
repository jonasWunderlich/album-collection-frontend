import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { testAlbum } from '../../../../testing/test-album';
import { BASE_PATH } from '../../../api';

import { AlbumTileCover } from './album-tile-cover';

describe('AlbumTileCover', () => {
  let component: AlbumTileCover;
  let fixture: ComponentFixture<AlbumTileCover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AlbumTileCover],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AlbumTileCover);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('album', testAlbum());
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows the cover without preview or fade when the album has no ThumbHash', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.classList).not.toContain('has-preview');
    expect(host.style.backgroundImage).toBe('');
  });

  it('puts the ThumbHash preview behind the cover until it has loaded', async () => {
    fixture.componentRef.setInput(
      'album',
      testAlbum({ thumbHash: '1QcSHQRnh493V4dIh4eXh1h4kJUI' }),
    );
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.classList).toContain('has-preview');
    expect(host.style.backgroundImage).toContain('data:image/png;base64,');
    expect(host.style.backgroundColor).toMatch(/^rgb\(/);

    const img = host.querySelector('img')!;
    expect(img.classList).not.toContain('loaded');
    img.dispatchEvent(new Event('load'));
    await fixture.whenStable();
    expect(img.classList).toContain('loaded');
  });

  it('keeps a loaded cover visible when the tile gets a new object for the same cover', async () => {
    const album = testAlbum({ thumbHash: '1QcSHQRnh493V4dIh4eXh1h4kJUI' });
    fixture.componentRef.setInput('album', album);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector('img')!.dispatchEvent(new Event('load'));
    await fixture.whenStable();

    // Same cover, new object (refreshed page or a duplicate album): no second load event comes.
    fixture.componentRef.setInput('album', { ...album, rating: 9 });
    await fixture.whenStable();
    expect(host.querySelector('img')!.classList).toContain('loaded');
  });

  it('waits for the load event again when the cover changes', async () => {
    const album = testAlbum({ thumbHash: '1QcSHQRnh493V4dIh4eXh1h4kJUI' });
    fixture.componentRef.setInput('album', album);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector('img')!.dispatchEvent(new Event('load'));
    await fixture.whenStable();

    fixture.componentRef.setInput('album', { ...album, urlCover: '/cover/other.jpg' });
    await fixture.whenStable();
    expect(host.querySelector('img')!.classList).not.toContain('loaded');
  });
});
