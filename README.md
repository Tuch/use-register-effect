# use-register-effect

Write React effects as plain functions: what they use goes in the context, what re-runs them goes in the arguments.

```sh
npm install use-register-effect
```

React 18 or later. No dependencies, 0.3 kB gzipped. Changes in each version: [CHANGELOG.md](CHANGELOG.md).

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

- **Context**: setters, refs, callbacks, services. A change here does not re-run the effect.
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

- **Lint does not check the context.** If an effect reads a changing value from it, the effect does not re-run and `exhaustive-deps` stays silent. Pass that value as an argument.
- **The React lint rules do not catch a conditional `registerEffect`.** The name does not start with `use`, so `rules-of-hooks` skips it. The [`top-level-call`](#lint-rules) rule reports it.
- **React Compiler does not cache an object or array built during render and passed in the arguments.** The effect re-runs on every render, as it would without the compiler. Pass primitives or wrap the value in `useMemo`. The [`stable-args`](#lint-rules) rule reports the common cases.
- **The outer function can run later.** Where `window` does not exist when the package is imported (a worker, a test that creates the DOM later), it runs in `useEffect`, right before the inner one, not in the layout phase.
- **More code for small effects.** A one-line effect becomes a function, a context and a registration.

## When not to use it

- The value can be computed during render: compute it.
- The code responds to a click or a submit: put it in the event handler.
- You only need the latest props inside one effect: React 19.2 has [`useEffectEvent`](https://react.dev/reference/react/useEffectEvent), which lint understands.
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
