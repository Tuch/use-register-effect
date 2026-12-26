import {useEffectEvent} from 'react';
import {useRegisterEffect} from 'use-register-effect';
import {listenForEscapeEffect} from './useCases';

export function useEscape(onEscape: () => void) {
  const handleEscape = useEffectEvent(onEscape);
  // eslint-disable-next-line react-hooks/rules-of-hooks -- only an effect calls it
  const registerEffect = useRegisterEffect({handleEscape});

  registerEffect(listenForEscapeEffect, []);
}
