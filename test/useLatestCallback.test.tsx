import {act, forwardRef, type FunctionComponent, memo, StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {describe, expect, it, vi} from 'vitest';
import {useLatestCallback, useRegisterEffect} from 'use-register-effect';

type ReaderProps = {value: string};
type ReaderComponent = (props: ReaderProps) => null;

function mountReader({isStrict = false} = {}) {
  const readers: ((suffix: string) => string)[] = [];
  const root = createRoot(document.createElement('div'));

  function Reader({value}: ReaderProps) {
    readers.push(useLatestCallback((suffix: string) => value + suffix));

    return null;
  }

  return {
    readers,
    render: (value: string) =>
      act(() =>
        root.render(
          isStrict ? (
            <StrictMode>
              <Reader value={value} />
            </StrictMode>
          ) : (
            <Reader value={value} />
          ),
        ),
      ),
  };
}

describe('useLatestCallback', () => {
  it('returns one function that calls the latest callback', () => {
    const {readers, render} = mountReader();

    render('first');
    expect(readers[0]?.('!')).toBe('first!');

    render('second');
    expect(readers[0]?.('!')).toBe('second!');
    expect(new Set(readers).size).toBe(1);
  });

  it('calls the latest callback in Strict Mode', () => {
    const {readers, render} = mountReader({isStrict: true});

    render('first');
    const committed = readers.at(-1);
    render('second');
    render('third');

    expect(readers.at(-1)).toBe(committed);
    expect(committed?.('!')).toBe('third!');
  });

  it('is up to date when an effect of the same render runs', () => {
    const log = vi.fn();
    const root = createRoot(document.createElement('div'));
    const logEffect =
      (context: {read: () => string; log: (value: string) => void}) =>
      (_id: number) =>
        context.log(context.read());

    function Logger({id}: {id: number}) {
      const read = useLatestCallback(() => `render ${id}`);
      useRegisterEffect({read, log})(logEffect, [id]);

      return null;
    }

    act(() => root.render(<Logger id={1} />));
    act(() => root.render(<Logger id={2} />));

    expect(log.mock.calls).toEqual([['render 1'], ['render 2']]);
  });

  it('does not re-run an effect that gets it as an argument', () => {
    const run = vi.fn();
    const root = createRoot(document.createElement('div'));
    const runEffect = (context: {run: () => void}) => (_callback: () => void) =>
      context.run();

    function Runner({value}: {value: string}) {
      const callback = useLatestCallback(() => value);
      useRegisterEffect({run})(runEffect, [callback]);

      return null;
    }

    act(() => root.render(<Runner value="first" />));
    act(() => root.render(<Runner value="second" />));

    expect(run).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['memo', (Component: ReaderComponent) => memo(Component)],
    [
      'forwardRef',
      (Component: ReaderComponent) =>
        forwardRef<unknown, ReaderProps>((props, _ref) => Component(props)),
    ],
  ])('calls the latest callback inside %s', (_name, wrap) => {
    const read = vi.fn<() => string>();
    const root = createRoot(document.createElement('div'));
    const Reader = wrap(({value}) => {
      read.mockImplementation(useLatestCallback(() => value));

      return null;
    });

    act(() => root.render(<Reader value="first" />));
    act(() => root.render(<Reader value="second" />));

    expect(read()).toBe('second');
  });

  it('calls the callback without a this value', () => {
    const getThis = vi.fn(function (this: unknown) {
      return this;
    });
    const root = createRoot(document.createElement('div'));
    let callback: (() => unknown) | undefined;

    function Caller() {
      callback = useLatestCallback(getThis);

      return null;
    }

    act(() => root.render(<Caller />));

    expect(callback?.()).toBeUndefined();
  });
});
