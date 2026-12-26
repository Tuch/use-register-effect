// @vitest-environment node
import {renderToString} from 'react-dom/server';
import {expect, it, vi} from 'vitest';
import {useLatestCallback, useRegisterEffect} from 'use-register-effect';

it('renders on the server without running effects or warnings', () => {
  const consoleError = vi.spyOn(console, 'error');
  const start = vi.fn();
  const startEffect = (context: {start: () => void}) => () => context.start();

  function Starter() {
    const latestStart = useLatestCallback(start);
    useRegisterEffect({start: latestStart})(startEffect, []);

    return <p>ready</p>;
  }

  expect(renderToString(<Starter />)).toBe('<p>ready</p>');
  expect(start).not.toHaveBeenCalled();
  expect(consoleError).not.toHaveBeenCalled();
});
