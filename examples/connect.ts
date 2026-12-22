export const connect = (roomId: string) => {
  const channel = new BroadcastChannel(roomId);

  return {close: () => channel.close()};
};
