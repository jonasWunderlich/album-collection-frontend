import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Icon } from './icon';

describe('Icon', () => {
  let fixture: ComponentFixture<Icon>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Icon],
    }).compileComponents();

    fixture = TestBed.createComponent(Icon);
    await fixture.whenStable();
  });

  it('marks the icon as cancel button', async () => {
    fixture.componentRef.setInput('cancel', true);
    await fixture.whenStable();
    const icon = fixture.nativeElement.querySelector('.icon') as HTMLElement;
    expect(icon.classList).toContain('cancel');
    expect(icon.classList).not.toContain('active');
  });
});
