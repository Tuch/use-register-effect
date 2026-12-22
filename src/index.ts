import {useEffect} from 'react';

export type EffectCleanup = (() => void) | void;

export type Effect<Context, Args extends readonly unknown[]> = (
  context: Context,
) => (...args: Args) => EffectCleanup;

export type RegisterEffect<Context> = <Args extends readonly unknown[]>(
  effect: Effect<Context, Args>,
  args: readonly [...Args],
) => void;

export function useRegisterEffect<Context>(
  context: Context,
): RegisterEffect<Context> {
  return function useRegisteredEffect(effect, args) {
    useEffect(() => {
      const cleanup = effect(context)(...args);

      return typeof cleanup === 'function' ? cleanup : undefined;
    }, args);
  };
}
