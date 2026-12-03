import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { CURRENT_YEAR } from '../../../shared/dates';

import { Nav } from './nav';

describe('Nav', () => {
  let component: Nav;
  let fixture: ComponentFixture<Nav>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Nav],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Nav);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('lists only the lists, no decades or years', async () => {
    component.toggleMenu();
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Sammlung');
    expect(text).not.toContain('Dekaden');
  });

  it('links the title home (this year, last played first)', () => {
    fixture.detectChanges();
    const home = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '.title a',
    );
    expect(home?.getAttribute('href')).toBe(
      `/?releaseYear=${CURRENT_YEAR}&sortBy=lastPlayedDate&sortDir=desc`,
    );
  });

  it('marks the list shown right now', async () => {
    await TestBed.inject(Router).navigateByUrl('/?owned=true');
    await fixture.whenStable();
    component.toggleMenu();
    fixture.detectChanges();
    const current = (fixture.nativeElement as HTMLElement).querySelectorAll(
      '.menu-entry.current',
    );
    expect(current.length).toBe(1);
    expect(current[0].textContent).toContain('Sammlung');
  });
});
