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
});
