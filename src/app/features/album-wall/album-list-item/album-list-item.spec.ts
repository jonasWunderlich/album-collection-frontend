import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { testAlbum } from '../../../../testing/test-album';
import { BASE_PATH } from '../../../api';

import { AlbumListItem } from './album-list-item';

describe('AlbumListItem', () => {
  let component: AlbumListItem;
  let fixture: ComponentFixture<AlbumListItem>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AlbumListItem],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BASE_PATH, useValue: '' },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AlbumListItem);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('album', testAlbum());
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('opens the details with a click on the row, but not on a link inside', () => {
    let toggles = 0;
    component.toggleAlbumDetails.subscribe(() => toggles++);
    const row = fixture.nativeElement.querySelector('.row') as HTMLElement;
    row.click();
    (row.querySelector('a') as HTMLElement).dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    );
    expect(toggles).toBe(1);
  });

  it('marks the open row', async () => {
    fixture.componentRef.setInput('detailsOpen', true);
    await fixture.whenStable();
    expect(fixture.nativeElement.classList).toContain('details-open');
    expect(
      fixture.nativeElement.querySelector('.row').getAttribute('aria-expanded'),
    ).toBe('true');
  });
});
