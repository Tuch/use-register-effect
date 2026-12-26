import {useEffect, useLayoutEffect, useRef} from 'react';

export {useLatestCallback} from './useLatestCallback';

export type EffectCleanup = (() => void) | void;

export type Effect<Context, Args extends readonly unknown[]> = (
  context: Context,
) => (...args: Args) => EffectCleanup;

export type RegisterEffect<Context> = <Args extends readonly unknown[]>(
  effect: Effect<Context, Args>,
  args: readonly [...Args],
) => void;

type ChangingValue =
  | string
  | number
  | bigint
  | boolean
  | symbol
  | null
  | undefined
  | readonly unknown[];

type IsAnyOrNever<Value> = 0 extends 1 & Value
  ? true
  : [Value] extends [never]
    ? true
    : false;

/** Marks each primitive or array in the context as a compile error. */
export type CheckedContext<Context> = {
  [Key in keyof Context]: IsAnyOrNever<Context[Key]> extends true
    ? Context[Key]
    : [Context[Key]] extends [ChangingValue]
      ? {'Pass it in the arguments, or as () => value': never}
      : Context[Key];
};

// Effects never run on the server, where React 18 warns about useLayoutEffect.
const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function useRegisterEffect<Context>(
  context: Context & CheckedContext<Context>,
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
