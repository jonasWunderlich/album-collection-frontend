import { clearPlacement, followSlot } from './follow-slot';

describe('followSlot', () => {
  it('puts the frame on the slot in page coordinates until stopped', () => {
    const frame = document.createElement('div');
    const slot = document.createElement('div');
    slot.getBoundingClientRect = () => new DOMRect(10, 20, 300, 150);
    const moved: DOMRect[] = [];

    const stop = followSlot(
      () => frame,
      () => slot,
      { height: true, moved: rect => moved.push(rect) },
    );
    expect(frame.style.top).toBe(`${20 + window.scrollY}px`);
    expect(frame.style.left).toBe(`${10 + window.scrollX}px`);
    expect(frame.style.width).toBe('300px');
    expect(frame.style.height).toBe('150px');
    expect(moved.length).toBe(1);
    stop();

    clearPlacement(frame);
    expect(frame.style.top).toBe('');
    expect(frame.style.height).toBe('');
  });

  it('leaves the height to CSS unless asked', () => {
    const frame = document.createElement('div');
    const slot = document.createElement('div');
    slot.getBoundingClientRect = () => new DOMRect(0, 0, 120, 80);
    followSlot(
      () => frame,
      () => slot,
    )();
    expect(frame.style.width).toBe('120px');
    expect(frame.style.height).toBe('');
  });
});
