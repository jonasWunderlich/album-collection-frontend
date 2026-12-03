import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BASE_PATH } from '../../../api';

import { ControlsRow } from './controls-row';

describe('ControlsRow', () => {
  let component: ControlsRow;
  let fixture: ComponentFixture<ControlsRow>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ControlsRow],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ControlsRow);
    component = fixture.componentInstance;
    TestBed.tick();
    // The period chip loads the years and decades of the collection for its picker.
    TestBed.inject(HttpTestingController)
      .expectOne('/yearsAndDecades')
      .flush({ releaseYears: [], decades: [] });
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
