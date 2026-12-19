import { useEffect, useRef } from 'react';
import { DeviceEventEmitter, Platform } from 'react-native';

/**
 * Forwards a view event that the Android native view sends through DeviceEventEmitter.
 *
 * Subscribes once while a callback is set, and the effect's cleanup removes that subscription
 * when the callback is removed or the view unmounts. The latest callback lives in a ref, so an
 * inline callback, which is a new function on every render, neither re-subscribes nor leaves a
 * stale listener behind: there is exactly one active listener, and none after unmount.
 *
 * `dispatch` turns the raw event into the callback's arguments. Declare it at module scope so
 * it doesn't change between renders.
 */
export function useAndroidEvent<C>(
  eventName: string,
  callback: C | undefined,
  dispatch: (event: any, callback: C) => void
) {
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  });

  const hasCallback = callback !== undefined && callback !== null;

  useEffect(() => {
    if (Platform.OS !== 'android' || !hasCallback) {
      return undefined;
    }
    const subscription = DeviceEventEmitter.addListener(eventName, (event) => {
      const current = callbackRef.current;
      if (current) {
        dispatch(event, current);
      }
    });
    return () => subscription.remove();
  }, [eventName, hasCallback, dispatch]);
}
