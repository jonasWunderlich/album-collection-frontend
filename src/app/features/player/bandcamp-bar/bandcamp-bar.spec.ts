import { TestBed } from '@angular/core/testing';
import { BandcampDock } from '../bandcamp';
import { BandcampBar } from './bandcamp-bar';

describe('BandcampBar', () => {
  it('shows the loaded album and closes with ×', async () => {
    const fixture = TestBed.createComponent(BandcampBar);
    const dock = TestBed.inject(BandcampDock);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();

    dock.play({
      albumKey: '1979/germs--gi',
      title: 'GI',
      embedUrl: 'https://bandcamp.com/EmbeddedPlayer/album=7/size=small/',
    });
    await fixture.whenStable();
    const iframe: HTMLIFrameElement = fixture.nativeElement.querySelector('iframe');
    expect(iframe.src).toContain('EmbeddedPlayer/album=7/');
    expect(iframe.title).toBe('Bandcamp: GI');

    (fixture.nativeElement.querySelector('button.close') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
  });
});
