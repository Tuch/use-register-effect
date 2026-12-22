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
