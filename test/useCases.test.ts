import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  autosaveEffect,
  playbackEffect,
  reportChangeEffect,
  resetFormEffect,
  trackNavigationEffect,
} from '../examples/useCases';

describe('reportChangeEffect', () => {
  it('passes the value to the callback', () => {
    const onChange = vi.fn();

    reportChangeEffect({onChange})('new');

    expect(onChange).toHaveBeenCalledWith('new');
  });
});

describe('playbackEffect', () => {
  it('plays and pauses the video', () => {
    const video = document.createElement('video');
    const play = vi.spyOn(video, 'play').mockResolvedValue();
    const pause = vi.spyOn(video, 'pause').mockReturnValue();
    const run = playbackEffect({videoRef: {current: video}});

    run(true);
    expect(play).toHaveBeenCalledTimes(1);
    expect(pause).not.toHaveBeenCalled();

    run(false);
    expect(pause).toHaveBeenCalledTimes(1);
  });
});

describe('autosaveEffect', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves only the draft that was not cleaned up', () => {
    const save = vi.fn();

    const cancelFirst = autosaveEffect({save})('first');
    cancelFirst();
    autosaveEffect({save})('second');
    vi.advanceTimersByTime(500);

    expect(save.mock.calls).toEqual([['second']]);
  });
});

describe('trackNavigationEffect', () => {
  it('reports the previous page from the second run on', () => {
    const track = vi.fn();
    const run = trackNavigationEffect({track});

    run('home');
    run('cart');
    run('checkout');

    expect(track.mock.calls).toEqual([
      ['home', 'cart'],
      ['cart', 'checkout'],
    ]);
  });
});

describe('resetFormEffect', () => {
  it('resets the form only while it has no edits', () => {
    const reset = vi.fn();

    resetFormEffect({isDirty: () => true, reset})('edited');
    resetFormEffect({isDirty: () => false, reset})('untouched');

    expect(reset.mock.calls).toEqual([['untouched']]);
  });
});
