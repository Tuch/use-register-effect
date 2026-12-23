import {useEffect, useLayoutEffect, useRef} from 'react';

export type EffectCleanup = (() => void) | void;

export type Effect<Context, Args extends readonly unknown[]> = (
  context: Context,
) => (...args: Args) => EffectCleanup;

export type RegisterEffect<Context> = <Args extends readonly unknown[]>(
  effect: Effect<Context, Args>,
  args: readonly [...Args],
) => void;

// Effects never run on the server, where React 18 warns about useLayoutEffect.
const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function useRegisterEffect<Context>(
  context: Context,
): RegisterEffect<Context> {
  return function useRegisteredEffect(effect, args) {
    const runRef = useRef<ReturnType<typeof effect> | undefined>(undefined);

    useIsomorphicLayoutEffect(() => {
      runRef.current = effect(context);
    }, [effect, context]);

    useEffect(() => {
      if (!runRef.current) {
        return;
      }

      const cleanup = runRef.current(...args);

      return typeof cleanup === 'function' ? cleanup : undefined;
    }, args);
  };
}
