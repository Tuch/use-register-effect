import {
  type CheckedContext,
  type RegisterEffect,
  useLatestCallback,
  useRegisterEffect,
} from 'use-register-effect';

declare const registerEffect: RegisterEffect<{
  setName: (name: string) => void;
  setAge: (age: number) => void;
}>;

declare const nameEffect: (context: {
  setName: (name: string) => void;
}) => (first: string, last: string | null) => void;

declare const unknownContextEffect: (context: {
  setCity: (city: string) => void;
}) => () => void;

declare const asyncEffect: () => () => Promise<void>;

registerEffect(nameEffect, ['Ada', null]);
registerEffect<[string, string | null]>(nameEffect, ['Ada', 'Lovelace']);

// @ts-expect-error
registerEffect(nameEffect, ['Ada']);
// @ts-expect-error
registerEffect(nameEffect, [1, null]);
// @ts-expect-error
registerEffect(unknownContextEffect, []);
// @ts-expect-error
registerEffect(asyncEffect, []);

declare const save: () => void;
declare const optionalSave: (() => void) | undefined;
declare const inputRef: {current: HTMLInputElement | null};
declare const form: {reset: () => void; isDirty: boolean};
declare const isDirty: boolean;
declare const storageKey: string | undefined;
declare const ids: readonly string[];
declare const untyped: any;

declare function formatValue(value: number): string;
declare function formatValue(value: string): number;

export function useContextTypes() {
  useRegisterEffect({});
  useRegisterEffect({save, optionalSave, inputRef, form, untyped});
  useRegisterEffect({isDirty: () => isDirty});
  useRegisterEffect<{isDirty: () => boolean}>({isDirty: () => isDirty});

  // @ts-expect-error
  useRegisterEffect({isDirty});
  // @ts-expect-error
  useRegisterEffect({save, storageKey});
  // @ts-expect-error
  useRegisterEffect({ids});
  // @ts-expect-error
  useRegisterEffect<{isDirty: boolean}>({isDirty});
}

export function useWrappedRegisterEffect<Context>(
  context: Context & CheckedContext<Context>,
) {
  return useRegisterEffect<Context>(context);
}

export function useGenericContext<Value, Args extends unknown[]>(
  valueRef: {current: Value},
  callback: (...args: Args) => Value,
) {
  useRegisterEffect({valueRef, callback});
}

export function useLatestCallbackTypes() {
  const parse: (text: string, radix?: number) => number =
    useLatestCallback(parseInt);
  const identity: <Value>(value: Value) => Value = useLatestCallback(
    <Value>(value: Value) => value,
  );

  const isText = useLatestCallback(
    (value: unknown): value is string => typeof value === 'string',
  );
  const format = useLatestCallback(formatValue);
  const formatted: string = format(1);
  const parsed: number = format('1');

  // @ts-expect-error
  useLatestCallback((id: number) => id)('1');
  // @ts-expect-error
  useLatestCallback(optionalSave);
  useLatestCallback(() => optionalSave?.());

  const pickText = (value: unknown): string | undefined =>
    isText(value) ? value : undefined;

  return {parse, identity, formatted, parsed, pickText};
}
