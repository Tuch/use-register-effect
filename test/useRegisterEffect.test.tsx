import {act, StrictMode, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {describe, expect, it, vi} from 'vitest';
import {type RegisterEffect, useRegisterEffect} from 'use-register-effect';

type LogContext = {name: () => string; log: (entry: string) => void};

const logEffect = (context: LogContext) => (id: number) => {
  context.log(`run ${id} with ${context.name()}`);

  return () => context.log(`clean ${id} with ${context.name()}`);
};

function mountLogger() {
  const entries: string[] = [];
  const registerEffects: RegisterEffect<LogContext>[] = [];
  const root = createRoot(document.createElement('div'));

  function Logger({name, id}: {name: string; id: number}) {
    const registerEffect = useRegisterEffect<LogContext>({
      name: () => name,
      log: entry => entries.push(entry),
    });
    registerEffects.push(registerEffect);
    registerEffect(logEffect, [id]);

    return null;
  }

  return {
    entries,
    registerEffects,
    render: (name: string, id: number) =>
      act(() => root.render(<Logger name={name} id={id} />)),
    unmount: () => act(() => root.unmount()),
  };
}

describe('useRegisterEffect', () => {
  it('does not re-run when only the context changes', () => {
    const {entries, render} = mountLogger();

    render('first', 1);
    render('second', 1);

    expect(entries).toEqual(['run 1 with first']);
  });

  it('re-runs with the latest context when an argument changes', () => {
    const {entries, render} = mountLogger();

    render('first', 1);
    render('second', 1);
    render('third', 2);

    expect(entries).toEqual([
      'run 1 with first',
      'clean 1 with first',
      'run 2 with third',
    ]);
  });

  it('creates the effect once while the context is the same object', () => {
    const context = {log: vi.fn()};
    const countRunsEffect = ({log}: typeof context) => {
      let runs = 0;

      return (id: number) => {
        runs += 1;
        log(`run ${runs} for ${id}`);
      };
    };
    const root = createRoot(document.createElement('div'));

    function Counter({id}: {id: number}) {
      useRegisterEffect(context)(countRunsEffect, [id]);

      return null;
    }

    act(() => root.render(<Counter id={1} />));
    act(() => root.render(<Counter id={2} />));
    act(() => root.render(<Counter id={3} />));

    expect(context.log.mock.calls).toEqual([
      ['run 1 for 1'],
      ['run 2 for 2'],
      ['run 3 for 3'],
    ]);
  });

  it('creates the effect again when the context is a new object', () => {
    const contexts = [{name: () => 'first'}, {name: () => 'second'}] as const;
    const created = vi.fn();
    const createdEffect = (context: {name: () => string}) => {
      created(context.name());

      return (_id: number) => {};
    };
    const root = createRoot(document.createElement('div'));

    function Creator({index}: {index: 0 | 1}) {
      useRegisterEffect<{name: () => string}>(contexts[index])(
        createdEffect,
        [1],
      );

      return null;
    }

    act(() => root.render(<Creator index={0} />));
    act(() => root.render(<Creator index={0} />));
    act(() => root.render(<Creator index={1} />));

    expect(created.mock.calls).toEqual([['first'], ['second']]);
  });

  it('creates the effect again, without running it, when Suspense re-shows the component', async () => {
    const context = {log: vi.fn()};
    const countRunsEffect = ({log}: typeof context) => {
      let runs = 0;
      log('create');

      return (id: number) => {
        runs += 1;
        log(`run ${runs} for ${id}`);

        return () => log(`clean ${id}`);
      };
    };
    const pending = new Promise<void>(() => {});
    const root = createRoot(document.createElement('div'));

    function Counter({id}: {id: number}) {
      useRegisterEffect(context)(countRunsEffect, [id]);

      return null;
    }

    function Sibling({suspended}: {suspended: boolean}) {
      if (suspended) {
        throw pending;
      }

      return null;
    }

    const render = async (id: number, suspended: boolean) => {
      context.log.mockClear();
      await act(async () =>
        root.render(
          <Suspense fallback="Loading">
            <Counter id={id} />
            <Sibling suspended={suspended} />
          </Suspense>,
        ),
      );

      return context.log.mock.calls.flat();
    };

    expect(await render(1, false)).toEqual(['create', 'run 1 for 1']);
    expect(await render(1, true)).toEqual([]);
    expect(await render(1, false)).toEqual(['create']);
    expect(await render(2, false)).toEqual(['clean 1', 'run 1 for 2']);
  });

  it.each([false, 0, '', null, undefined])(
    'skips an outer function that returns %j',
    value => {
      const outer = vi.fn(() => value);
      // TypeScript rejects such an effect, plain JavaScript does not.
      const skippedEffect = outer as unknown as () => () => void;
      const root = createRoot(document.createElement('div'));

      function Skipper() {
        useRegisterEffect({})(skippedEffect, []);

        return null;
      }

      expect(() => act(() => root.render(<Skipper />))).not.toThrow();
      expect(() => act(() => root.unmount())).not.toThrow();
      expect(outer).toHaveBeenCalledTimes(1);
    },
  );

  it('cleans up on unmount', () => {
    const {entries, render, unmount} = mountLogger();

    render('first', 1);
    unmount();

    expect(entries).toEqual(['run 1 with first', 'clean 1 with first']);
  });

  it('re-runs only the effect whose arguments changed', () => {
    const log = vi.fn();
    const root = createRoot(document.createElement('div'));

    function TwoEffects({a, b}: {a: number; b: number}) {
      const registerEffect = useRegisterEffect({name: () => 'shared', log});
      registerEffect(logEffect, [a]);
      registerEffect(logEffect, [b]);

      return null;
    }

    act(() => root.render(<TwoEffects a={1} b={10} />));
    log.mockClear();
    act(() => root.render(<TwoEffects a={1} b={20} />));

    expect(log.mock.calls).toEqual([
      ['clean 10 with shared'],
      ['run 20 with shared'],
    ]);
  });

  it('runs once when the arguments are empty', () => {
    const start = vi.fn();
    const startEffect = (context: {start: () => void}) => () => context.start();
    const root = createRoot(document.createElement('div'));

    function Starter({label}: {label: string}) {
      useRegisterEffect({start})(startEffect, []);

      return <p>{label}</p>;
    }

    act(() => root.render(<Starter label="first" />));
    act(() => root.render(<Starter label="second" />));

    expect(start).toHaveBeenCalledTimes(1);
  });

  it('runs, cleans up and runs again on mount in Strict Mode', () => {
    const log = vi.fn();
    const root = createRoot(document.createElement('div'));

    function Logger() {
      useRegisterEffect({name: () => 'strict', log})(logEffect, [1]);

      return null;
    }

    act(() =>
      root.render(
        <StrictMode>
          <Logger />
        </StrictMode>,
      ),
    );

    expect(log.mock.calls).toEqual([
      ['run 1 with strict'],
      ['clean 1 with strict'],
      ['run 1 with strict'],
    ]);
  });

  it('ignores a return value that is not a cleanup function', () => {
    const save: (id: number) => void = vi.fn(() => 'saved');
    const saveEffect = (context: {save: typeof save}) => (id: number) =>
      context.save(id);
    const root = createRoot(document.createElement('div'));

    function Saver() {
      useRegisterEffect({save})(saveEffect, [1]);

      return null;
    }

    act(() => root.render(<Saver />));

    expect(() => act(() => root.unmount())).not.toThrow();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('returns a new function on every render, so React Compiler never skips a registered effect', () => {
    const {registerEffects, render} = mountLogger();

    render('first', 1);
    render('first', 1);

    expect(new Set(registerEffects).size).toBe(registerEffects.length);
  });
});
