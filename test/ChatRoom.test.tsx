import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect, it, vi} from 'vitest';
import {ChatRoom} from '../examples/ChatRoom';
import {connect} from '../examples/connect';

vi.mock('../examples/connect', () => ({
  connect: vi.fn(() => ({close: vi.fn()})),
}));

it('reconnects when the room changes', () => {
  const container = document.createElement('div');
  const root = createRoot(container);

  act(() => root.render(<ChatRoom roomId="general" />));
  act(() => root.render(<ChatRoom roomId="random" />));

  expect(vi.mocked(connect).mock.calls).toEqual([['general'], ['random']]);
  expect(container.textContent).toBe('Online');
});
