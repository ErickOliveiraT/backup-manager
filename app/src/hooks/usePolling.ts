import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Calls `fn` every `intervalMs` while the screen is focused and the app is in the foreground.
 * Also calls it once when the app comes back to the foreground.
 */
export function usePolling(fn: () => void, intervalMs = 60_000) {
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  }, [fn]);

  useFocusEffect(
    useCallback(() => {
      let id: ReturnType<typeof setInterval> | undefined;
      const start = () => {
        stop();
        id = setInterval(() => fnRef.current(), intervalMs);
      };
      const stop = () => {
        if (id) clearInterval(id);
        id = undefined;
      };
      if (AppState.currentState === 'active') start();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          fnRef.current();
          start();
        } else {
          stop();
        }
      });
      return () => {
        stop();
        sub.remove();
      };
    }, [intervalMs]),
  );
}
