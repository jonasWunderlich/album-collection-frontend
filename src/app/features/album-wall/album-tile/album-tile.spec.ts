import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { testAlbum } from '../../../../testing/test-album';
import { BASE_PATH } from '../../../api';

import { AlbumTile } from './album-tile';

describe('AlbumTile', () => {
  let component: AlbumTile;
  let fixture: ComponentFixture<AlbumTile>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AlbumTile],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AlbumTile);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('album', testAlbum());
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('paints the ThumbHash preview on the tile itself, before its content is painted', async () => {
    fixture.componentRef.setInput(
      'album',
      testAlbum({ thumbHash: '1QcSHQRnh493V4dIh4eXh1h4kJUI' }),
    );
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.style.backgroundColor).toMatch(/^rgb\(/);
    expect(host.style.backgroundImage).toContain('data:image/png;base64,');
  });

  it('keeps the default tile background without a ThumbHash', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.style.backgroundColor).toBe('');
    expect(host.style.backgroundImage).toBe('');
  });
});
