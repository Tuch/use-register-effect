import {
  type CheckedContext,
  type RegisterEffect,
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
