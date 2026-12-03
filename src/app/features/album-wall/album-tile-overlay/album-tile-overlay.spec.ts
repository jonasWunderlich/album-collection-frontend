import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { testAlbum } from '../../../../testing/test-album';
import { BASE_PATH } from '../../../api';

import { AlbumTileOverlay } from './album-tile-overlay';

describe('AlbumTileOverlay', () => {
  let component: AlbumTileOverlay;
  let fixture: ComponentFixture<AlbumTileOverlay>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AlbumTileOverlay],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AlbumTileOverlay);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('album', testAlbum());
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
