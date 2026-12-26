import * as React from 'react';
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect, it, vi} from 'vitest';
import {useEscape} from '../examples/useEscape';

const hasEffectEvents = 'useEffectEvent' in React;

function EscapeListener({onEscape}: {onEscape: () => void}) {
  useEscape(onEscape);

  return null;
}

const pressEscape = () =>
  document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));

it.runIf(hasEffectEvents)(
  'calls the latest callback without subscribing again',
  () => {
    const subscribe = vi.spyOn(document, 'addEventListener');
    const first = vi.fn();
    const second = vi.fn();
    const root = createRoot(document.createElement('div'));

    act(() => root.render(<EscapeListener onEscape={first} />));
    act(() => root.render(<EscapeListener onEscape={second} />));
    pressEscape();

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    expect(
      subscribe.mock.calls.filter(([type]) => type === 'keydown'),
    ).toHaveLength(1);

    act(() => root.unmount());
    pressEscape();

    expect(second).toHaveBeenCalledTimes(1);
  },
);
