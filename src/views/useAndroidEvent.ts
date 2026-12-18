import { useEffect } from 'react';
import { DeviceEventEmitter, Platform } from 'react-native';

/**
 * Forwards a view event that the Android native view sends through DeviceEventEmitter.
 *
 * Subscribes while `callback` is set, and the effect's cleanup removes that subscription when
 * `callback` changes or the view unmounts. So an inline callback, which is a new function on
 * every render, still leaves exactly one active listener, and none after unmount.
 *
 * `dispatch` turns the raw event into the callback's arguments. Declare it at module scope so
 * it doesn't change between renders.
 */
export function useAndroidEvent<C>(
  eventName: string,
  callback: C | undefined,
  dispatch: (event: any, callback: C) => void
) {
  useEffect(() => {
    if (Platform.OS !== 'android' || !callback) {
      return undefined;
    }
    const subscription = DeviceEventEmitter.addListener(eventName, (event) =>
      dispatch(event, callback)
    );
    return () => subscription.remove();
  }, [eventName, callback, dispatch]);
}
