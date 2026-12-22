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
