import { TestBed } from '@angular/core/testing';
import { BandcampDock } from '../bandcamp';
import { BandcampBar } from './bandcamp-bar';

describe('BandcampBar', () => {
  it('shows the docked player, floating with × once it played and its details closed', async () => {
    const fixture = TestBed.createComponent(BandcampBar);
    const dock = TestBed.inject(BandcampDock);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();

    const slot = document.createElement('div');
    dock.attach(
      {
        albumKey: '1979/germs--gi',
        title: 'GI',
        embedUrl: 'https://bandcamp.com/EmbeddedPlayer/album=7/size=small/',
      },
      slot,
    );
    await fixture.whenStable();
    const iframe: HTMLIFrameElement = fixture.nativeElement.querySelector('iframe');
    expect(iframe.src).toContain('EmbeddedPlayer/album=7/');
    expect(iframe.title).toBe('Bandcamp: GI');
    expect(fixture.nativeElement.querySelector('.frame.docked')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('button.close')).toBeNull();

    dock.activated(dock.players()[0]);
    dock.detach(slot);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.frame.floating iframe')).toBe(iframe);

    (fixture.nativeElement.querySelector('button.close') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
  });
});
