# use-register-effect

Write React effects as plain functions: what they use goes in the context, what re-runs them goes in the arguments.

```sh
npm install use-register-effect
```

React 18 or later. No dependencies, 0.5 kB gzipped. Changes in each version: [CHANGELOG.md](CHANGELOG.md).

## Example

```ts
// effects.ts
type ChatContext = {
  connect: (roomId: string) => {close: () => void};
  setOnline: (online: boolean) => void;
};

export const joinRoomEffect = (context: ChatContext) => (roomId: string) => {
  const connection = context.connect(roomId);
  context.setOnline(true);

  return () => {
    connection.close();
    context.setOnline(false);
  };
};
```

```tsx
// ChatRoom.tsx
import {useState} from 'react';
import {useRegisterEffect} from 'use-register-effect';
import {connect} from './connect';
import {joinRoomEffect} from './effects';

export function ChatRoom({roomId}: {roomId: string}) {
  const [online, setOnline] = useState(false);
  const registerEffect = useRegisterEffect({connect, setOnline});

  registerEffect(joinRoomEffect, [roomId]);

  return <p>{online ? 'Online' : 'Connecting'}</p>;
}
```

The effect is tested without rendering, mocking modules or waiting:

```ts
// effects.test.ts
import {expect, it, vi} from 'vitest';
import {joinRoomEffect} from './effects';

it('closes the connection on cleanup', () => {
  const close = vi.fn();
  const context = {connect: () => ({close}), setOnline: vi.fn()};

  const leaveRoom = joinRoomEffect(context)('general');
  leaveRoom();

  expect(close).toHaveBeenCalled();
  expect(context.setOnline).toHaveBeenLastCalledWith(false);
});
```

## Rules

- **Context**: setters, refs, callbacks, services. A change here does not re-run the effect. A primitive or an array here is a compile error: pass it in the arguments, or as `() => value` to [read it without re-running](#use-cases).
- A hook of your own that wraps `useRegisterEffect` and takes any context needs the type `Context & CheckedContext<Context>` for it. `CheckedContext` is exported from the package.
- **Arguments**: every value that should re-run the effect. They are its dependency array, compared with `Object.is`.
- An effect sees the context of the render that started it, as a `useEffect` closure does.
- The outer function, `context => …`, is called again when the context object or the effect function changes. With the same object, what the outer function creates lives between runs. A context built during render, as in the example, is a new object on every render unless React Compiler caches it, so do the work in the inner function.
- React also calls the outer function again, with the same context, when it hides and re-shows the component (Suspense, Activity) and on the double mount in Strict Mode. What the outer function created before is lost. Keep anything that must survive in a ref or in the context.
- Call `registerEffect` at the top level of the component, like any hook.
- Declare effects at module level. A new effect function alone does not cause a re-run.

## Use cases

**Subscribe and clean up.** The example above; also DOM events, observers and sockets.

**Call a callback prop when a value changes.** The parent can pass an inline function without re-running the effect.

```ts
export const reportChangeEffect =
  (context: {onChange: (value: string) => void}) => (value: string) => {
    context.onChange(value);
  };
```

**Drive a widget that React does not control**, such as a map, a chart or a video.

```ts
export const playbackEffect =
  (context: {videoRef: {current: HTMLVideoElement | null}}) =>
  (playing: boolean) => {
    if (playing) {
      void context.videoRef.current?.play();
    } else {
      context.videoRef.current?.pause();
    }
  };
```

**Debounce or delay.** The test needs only fake timers.

```ts
export const autosaveEffect =
  (context: {save: (draft: string) => void}) => (draft: string) => {
    const timer = setTimeout(() => context.save(draft), 500);

    return () => clearTimeout(timer);
  };
```

**Read a value without re-running.** Pass `isDirty: () => isDirty` in the context. The effect gets the value of the render that started it.

```ts
export const resetFormEffect =
  (context: {isDirty: () => boolean; reset: (name: string) => void}) =>
  (savedName: string) => {
    if (!context.isDirty()) {
      context.reset(savedName);
    }
  };
```

**Subscribe once, call the latest callback.** `useLatestCallback` returns a function that never changes and always calls the callback of the latest render.

```ts
export const listenForEscapeEffect =
  (context: {handleEscape: () => void}) => () => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        context.handleEscape();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => document.removeEventListener('keydown', onKeyDown);
  };
```

```ts
import {useLatestCallback, useRegisterEffect} from 'use-register-effect';
import {listenForEscapeEffect} from './useCases';

export function useEscape(onEscape: () => void) {
  const handleEscape = useLatestCallback(onEscape);
  const registerEffect = useRegisterEffect({handleEscape});

  registerEffect(listenForEscapeEffect, []);
}
```

- In a cleanup or a delayed call it already sees the new render. What the effect must close, leave or save to goes in the arguments.
- Call it from effects and event handlers, not during render. While React commits an update, an insertion effect or a child's layout effect cleanup may still get the previous callback.
- For an optional prop, write `useLatestCallback(() => onEscape?.())`.
- It works like [`useEffectEvent`](https://react.dev/reference/react/useEffectEvent), but in React 18 too, and `rules-of-hooks` allows passing it in the context.

**Remember something between runs.** Pass the same context object on every render, such as one created at module level. What the effect remembers is lost when React hides and re-shows the component; if it must survive, keep it in a ref or in the context.

```ts
export const trackNavigationEffect = (context: {
  track: (from: string, to: string) => void;
}) => {
  let previousPage: string | undefined;

  return (page: string) => {
    if (previousPage !== undefined) {
      context.track(previousPage, page);
    }
    previousPage = page;
  };
};
```

## Strengths

- Effects are tested as functions: pass a context, call, assert.
- The signature shows what an effect touches and what triggers it.
- TypeScript infers the argument types from the effect. A missing argument, a wrong type, an incomplete context or an async effect is a compile error.
- One effect works in any component that can supply its context.

## Weaknesses

- **A changing object in the context goes unnoticed.** Types reject primitives and arrays there, but not an object with data, such as `{user}`. The effect does not re-run when it changes, and `exhaustive-deps` stays silent. Pass it as an argument.
- **A callback in a long subscription goes stale.** A listener or a timer keeps calling the callback of the render that started the effect, as in `useEffect`, but `exhaustive-deps` does not warn. Wrap such a callback in [`useLatestCallback`](#use-cases).
- **The React lint rules do not catch a conditional `registerEffect`.** The name does not start with `use`, so `rules-of-hooks` skips it. The [`top-level-call`](#lint-rules) rule reports it.
- **React Compiler does not cache an object or array built during render and passed in the arguments.** The effect re-runs on every render, as it would without the compiler. Pass primitives or wrap the value in `useMemo`. The [`stable-args`](#lint-rules) rule reports the common cases.
- **The outer function can run later.** Where `window` does not exist when the package is imported (a worker, a test that creates the DOM later), it runs in `useEffect`, right before the inner one, not in the layout phase.
- **More code for small effects.** A one-line effect becomes a function, a context and a registration.

## When not to use it

- The value can be computed during render: compute it.
- The code responds to a click or a submit: put it in the event handler.
- You only need the latest props inside one effect and do not test it separately: plain `useEffect` with `useEffectEvent` is shorter, and lint understands it. It needs React 19.2, or 19.3 inside `memo` and `forwardRef`.
- The effect must run before paint: use `useLayoutEffect`. This library wraps `useEffect` only.

## Lint rules

For ESLint 8.57 or later with a flat config:

```js
// eslint.config.js
import {recommended} from 'use-register-effect/eslint';

export default [recommended];
```

- **`top-level-call`** reports `registerEffect` in a condition, a loop or a nested function, or after an early return.
- **`stable-args`** reports arguments that are new on every render, such as `[{id}]`, `[items ?? []]` or a function declared in the component.

Both follow the variable that holds the result of `useRegisterEffect`, whatever its name. They do not follow it into another function or file. `stable-args` does not see a new value that a helper function returns, or an argument list kept in a variable.

## Ban direct `useEffect`

Optional, to keep one style across a codebase:

```js
// eslint.config.js
export default [
  {
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react',
              importNames: ['useEffect'],
              message: 'Use useRegisterEffect.',
            },
          ],
        },
      ],
    },
  },
];
```

## License

MIT
