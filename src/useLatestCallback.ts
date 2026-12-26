import {useCallback, useInsertionEffect, useRef} from 'react';

/**
 * Returns a function that never changes and always calls the latest callback.
 * Call it from effects and event handlers, not during render.
 */
export function useLatestCallback<
  Callback extends (...args: never[]) => unknown,
>(callback: Callback): Callback;
export function useLatestCallback(
  callback: (...args: unknown[]) => unknown,
): (...args: unknown[]) => unknown {
  // Not useEffectEvent: in React 19.2 it keeps the first callback inside memo
  // and forwardRef.
  const callbackRef = useRef(callback);

  useInsertionEffect(() => {
    callbackRef.current = callback;
  });

  return useCallback((...args) => {
    const latestCallback = callbackRef.current;

    return latestCallback(...args);
  }, []);
}
