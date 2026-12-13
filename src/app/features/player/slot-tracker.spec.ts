import { SlotTracker } from './slot-tracker';

describe('SlotTracker', () => {
  it('follows one slot at a time and guesses its visibility', () => {
    const tracker = new SlotTracker();
    const slot = document.createElement('div');
    slot.getBoundingClientRect = () => new DOMRect(0, 0, 300, 100);

    tracker.track(slot);
    expect(tracker.slot()).toBe(slot);
    expect(tracker.visible()).toBe(true);

    const away = document.createElement('div');
    away.getBoundingClientRect = () => new DOMRect(0, window.innerHeight + 500, 300, 100);
    tracker.track(away);
    expect(tracker.slot()).toBe(away);
    expect(tracker.visible()).toBe(false);

    tracker.release();
    expect(tracker.slot()).toBeUndefined();
    expect(tracker.visible()).toBe(false);
  });
});
