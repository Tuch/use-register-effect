import {useLatestCallback, useRegisterEffect} from 'use-register-effect';
import {listenForEscapeEffect} from './useCases';

export function useEscape(onEscape: () => void) {
  const handleEscape = useLatestCallback(onEscape);
  const registerEffect = useRegisterEffect({handleEscape});

  registerEffect(listenForEscapeEffect, []);
}
