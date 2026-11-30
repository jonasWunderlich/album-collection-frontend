import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AlbumTileFilterLink } from './album-tile-filter-link';

describe('AlbumTileFilterLink', () => {
  let component: AlbumTileFilterLink;
  let fixture: ComponentFixture<AlbumTileFilterLink>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AlbumTileFilterLink],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AlbumTileFilterLink);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('filter', 'genre');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
