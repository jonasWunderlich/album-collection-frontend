import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BASE_PATH } from '../../api';
import { AlbumMetaService } from './album-meta-service';

describe('AlbumMetaService', () => {
  let service: AlbumMetaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH, useValue: '' },
      ],
    });
    service = TestBed.inject(AlbumMetaService);
    http = TestBed.inject(HttpTestingController);
  });

  it('has the years and decades once loaded', async () => {
    expect(service.data()).toEqual({ releaseYears: [], decades: [] });
    TestBed.tick();
    http.expectOne('/yearsAndDecades').flush({ releaseYears: [2024], decades: [2020] });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(service.data()).toEqual({ releaseYears: [2024], decades: [2020] });
  });

  it('has none when the request failed, instead of throwing', () => {
    TestBed.tick();
    http
      .expectOne('/yearsAndDecades')
      .flush('', { status: 500, statusText: 'Server Error' });
    expect(() => service.data()).not.toThrow();
    expect(service.data()).toEqual({ releaseYears: [], decades: [] });
  });
});
