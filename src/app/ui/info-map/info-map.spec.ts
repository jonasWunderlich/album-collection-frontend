import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InfoMap } from './info-map';

describe('InfoMap', () => {
  let fixture: ComponentFixture<InfoMap>;

  beforeEach(() => {
    fixture = TestBed.createComponent(InfoMap);
  });

  const hasMap = () => !!fixture.nativeElement.querySelector('.map');

  it('leaves the map out when there is nothing to place', async () => {
    await fixture.whenStable();
    expect(hasMap()).toBe(false);
  });

  it('leaves the map out for markers without real coordinates', async () => {
    fixture.componentRef.setInput('markers', [
      { lat: Number.NaN, lon: 10, label: 'Nowhere' },
      { lat: 0, lon: 0, label: 'Null Island' },
    ]);
    await fixture.whenStable();
    expect(hasMap()).toBe(false);
  });

  it('leaves the map out when there are only bounds to frame', async () => {
    fixture.componentRef.setInput('bounds', [
      [51.3, -0.5],
      [51.7, 0.3],
    ]);
    await fixture.whenStable();
    expect(hasMap()).toBe(false);
  });

  it('shows the map once a place has coordinates', async () => {
    fixture.componentRef.setInput('markers', [
      { lat: 51.5, lon: -0.13, label: 'London' },
    ]);
    await fixture.whenStable();
    expect(hasMap()).toBe(true);
    expect(fixture.componentInstance.places().map(place => place.label)).toEqual([
      'London',
    ]);
  });
});
