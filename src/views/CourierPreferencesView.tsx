import React from 'react';
import { ViewStyle } from 'react-native';
import {
  CourierPreferencesMode,
  CourierPreferencesTheme,
} from '../models/CourierPreferencesTheme';
import { Modules } from '../Modules';
import { useAndroidEvent } from './useAndroidEvent';

type CourierPreferencesProps = {
  mode?: CourierPreferencesMode;
  theme?: {
    light?: CourierPreferencesTheme;
    dark?: CourierPreferencesTheme;
  };
  onScrollPreferences?: (offsetY: number, offsetX: number) => void;
  onPreferenceError?: (message: string) => void;
  style?: ViewStyle;
};

const CourierPreferences = Modules.getNativeComponent('CourierPreferencesView');

// Turn the native event data into each callback's arguments
const dispatchScroll = (
  event: any,
  callback: NonNullable<CourierPreferencesProps['onScrollPreferences']>
) => callback(event.contentOffset.y, event.contentOffset.x);

const dispatchError = (
  event: any,
  callback: NonNullable<CourierPreferencesProps['onPreferenceError']>
) => callback(event.error);

export const CourierPreferencesView = (props: CourierPreferencesProps) => {
  // Android delivers scrolls through DeviceEventEmitter
  useAndroidEvent(
    'courierScrollPreferences',
    props.onScrollPreferences,
    dispatchScroll
  );

  return (
    <CourierPreferences
      mode={props.mode}
      theme={props.theme ?? { light: undefined, dark: undefined }}
      onScrollPreferences={(event: any) =>
        props.onScrollPreferences &&
        dispatchScroll(event.nativeEvent, props.onScrollPreferences)
      }
      onPreferenceError={(event: any) =>
        props.onPreferenceError &&
        dispatchError(event.nativeEvent, props.onPreferenceError)
      }
      style={props.style}
    />
  );
};
