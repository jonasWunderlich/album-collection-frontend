import { TestBed } from '@angular/core/testing';
import { BandcampPlayer, bandcampEmbedUrl } from './bandcamp-player';

describe('bandcampEmbedUrl', () => {
  it('builds the album player from the album id', () => {
    expect(bandcampEmbedUrl({ albumId: 2497221679 })).toBe(
      'https://bandcamp.com/EmbeddedPlayer/album=2497221679/size=large/bgcol=ffffff/linkcol=0687f5/artwork=small/tracklist=false/transparent=true/',
    );
  });

  it('prefers the album id over the track id', () => {
    expect(bandcampEmbedUrl({ albumId: 1, trackId: 2 })).toContain('/album=1/');
  });

  it('falls back to the track id', () => {
    expect(bandcampEmbedUrl({ trackId: 42 })).toContain('/track=42/');
  });

  it('gives nothing without a usable id', () => {
    expect(bandcampEmbedUrl(undefined)).toBeUndefined();
    expect(bandcampEmbedUrl({ about: 'x' })).toBeUndefined();
    expect(bandcampEmbedUrl({ albumId: 0 })).toBeUndefined();
    expect(bandcampEmbedUrl({ albumId: 1.5 })).toBeUndefined();
  });
});

describe('BandcampPlayer', () => {
  it('renders an iframe only when there is an id', async () => {
    const fixture = TestBed.createComponent(BandcampPlayer);
    fixture.componentRef.setInput('bandcamp', { about: 'x' });
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();

    fixture.componentRef.setInput('bandcamp', { albumId: 7 });
    fixture.componentRef.setInput('title', 'GI');
    await fixture.whenStable();
    const iframe: HTMLIFrameElement = fixture.nativeElement.querySelector('iframe');
    expect(iframe.src).toContain('EmbeddedPlayer/album=7/');
    expect(iframe.title).toBe('Bandcamp: GI');
  });
});
