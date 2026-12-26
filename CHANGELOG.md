# Changelog

## 0.4.0

- New hook `useLatestCallback`: a function that never changes and always calls the callback of the latest render, for a listener or a timer that outlives the render that started it. It works the same in every React version from 18.
- The README of 0.3.0 advised `useEffectEvent` from React 19.2. In 19.2 it keeps calling the first callback inside `memo` and `forwardRef`; React 19.3 fixed that. Use `useLatestCallback` instead.

## 0.3.0

Types only: nothing changes at runtime, but code that compiled before may not compile now.

- A primitive or an array in the context is a compile error, because the effect does not re-run when it changes. Pass it in the arguments, or as `() => value` to read it without re-running.
- New type `CheckedContext`, for a hook that wraps `useRegisterEffect` and takes any context.
- The README shows how to use `useEffectEvent` with this package, and names two limits: objects with data in the context, and callbacks that go stale in a long subscription.

## 0.2.6

- The unpacked package is 28 kB instead of 220 kB: since 0.2.4 its types included a copy of ESLint's types.
- ESLint is an optional peer dependency again, now with any version, so npm still installs the package next to an older ESLint.

## 0.2.5

- `stable-args` also reports a variable built during render when the argument list has it with a type assertion, such as `[value!]` or `[value as Filters]`.

## 0.2.4

- An outer function that returns `false`, `0` or `''` is skipped. Before, it threw a `TypeError`.
- ESLint is no longer a peer dependency, so npm installs the package next to any ESLint version. The lint rules still need ESLint 8.57 or later.
- The README now says when React calls the outer function again with the same context, that what it created is lost then, and that it runs in `useEffect` where `window` does not exist at import.

## 0.2.3

- Documentation only: a README example that remembers something between runs, and one more limit of `stable-args`.

## 0.2.2

- Both lint rules follow `useRegisterEffect(…)` through a type assertion.
- `stable-args` also reports `items?.map(…)` and values inside an argument list with a type assertion, such as `[{id}] as const`.
- `stable-args` no longer reports a value declared in a function around the component, or a new array on the left of `&&`.
- `top-level-call` no longer reports `return registerEffect(…)`, or a `useRegisterEffect` and its calls in a nested block.

## 0.2.1

This version changes when the outer function, `context => …`, is called.

- **From 0.1.0 to 0.2.0** it was called right before every run of the effect, so whatever it created was lost before the next run.
- **Since 0.2.1** it is called in the layout phase, on mount and when the context object or the effect function changes. With the same context object, what it creates lives between runs.
- With a context built during render, that means every render, even if the arguments did not change. Work done in the outer function now runs that often: move it to the inner function.
- When the inner function runs has not changed.
- An outer function that returns `undefined` or `null` is skipped. Before, it threw a `TypeError`.

## 0.2.0

- ESLint rules `top-level-call` and `stable-args`, and a `recommended` config, in `use-register-effect/eslint`.
- ESLint 8.57 or later is an optional peer dependency, so npm refuses to install the package next to an older ESLint.

## 0.1.1

- No changes. The code is the same as in 0.1.0.

## 0.1.0

- First release: `useRegisterEffect`.
