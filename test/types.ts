import type {RegisterEffect} from 'use-register-effect';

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
