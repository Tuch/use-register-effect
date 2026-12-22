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
