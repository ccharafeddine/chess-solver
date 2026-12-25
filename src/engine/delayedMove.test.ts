import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DelayedMove } from './delayedMove';

describe('DelayedMove', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('plays the move after the delay', () => {
    const d = new DelayedMove();
    const play = vi.fn();
    d.schedule(play, 250);
    expect(d.pending).toBe(true);
    vi.advanceTimersByTime(249);
    expect(play).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(play).toHaveBeenCalledTimes(1);
    expect(d.pending).toBe(false);
  });

  it('drops a waiting move when cancelled, as after Undo', () => {
    const d = new DelayedMove();
    const play = vi.fn();
    d.schedule(play, 250);
    d.cancel();
    vi.advanceTimersByTime(1000);
    expect(play).not.toHaveBeenCalled();
    expect(d.pending).toBe(false);
  });

  it('keeps only the newest move when scheduled twice', () => {
    const d = new DelayedMove();
    const first = vi.fn();
    const second = vi.fn();
    d.schedule(first, 250);
    d.schedule(second, 250);
    vi.advanceTimersByTime(1000);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('can be cancelled when nothing is waiting', () => {
    const d = new DelayedMove();
    expect(() => d.cancel()).not.toThrow();
  });
});
