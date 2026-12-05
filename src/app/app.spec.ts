import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BASE_PATH } from './api';
import { App } from './app';
import { provideQueryCache } from './shared/query';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideQueryCache(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();
  });

  it('shows only the password dialog while not logged in', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-password-dialog')).not.toBeNull();
    expect(compiled.querySelector('app-album-wall')).toBeNull();
  });
});
