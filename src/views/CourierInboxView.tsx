import React from 'react';
import { ViewStyle } from 'react-native';
import { InboxAction } from '../models/InboxAction';
import { InboxMessage } from '../models/InboxMessage';
import { CourierInboxTheme } from '../models/CourierInboxTheme';
import { Modules } from '../Modules';
import { useAndroidEvent } from './useAndroidEvent';

type CourierInboxViewProps = {
  canSwipePages?: boolean;
  theme?: {
    light?: CourierInboxTheme;
    dark?: CourierInboxTheme;
  };
  onClickInboxMessageAtIndex?: (message: InboxMessage, index: number) => void;
  onLongPressInboxMessageAtIndex?: (
    message: InboxMessage,
    index: number
  ) => void;
  onClickInboxActionForMessageAtIndex?: (
    action: InboxAction,
    message: InboxMessage,
    index: number
  ) => void;
  onScrollInbox?: (offsetY: number, offsetX: number) => void;
  style?: ViewStyle;
};

const CourierInbox = Modules.getNativeComponent('CourierInboxView');

type Callback<K extends keyof CourierInboxViewProps> = NonNullable<
  CourierInboxViewProps[K]
>;

// Turn the native event data into each callback's arguments
const dispatchClickMessage = (
  event: any,
  callback: Callback<'onClickInboxMessageAtIndex'>
) => callback(InboxMessage.fromJson(event.message), event.index);

const dispatchLongPressMessage = (
  event: any,
  callback: Callback<'onLongPressInboxMessageAtIndex'>
) => callback(InboxMessage.fromJson(event.message), event.index);

const dispatchClickAction = (
  event: any,
  callback: Callback<'onClickInboxActionForMessageAtIndex'>
) =>
  callback(
    InboxAction.fromJson(event.action),
    InboxMessage.fromJson(event.message),
    event.index
  );

const dispatchScroll = (event: any, callback: Callback<'onScrollInbox'>) =>
  callback(event.contentOffset.y, event.contentOffset.x);

export const CourierInboxView = (props: CourierInboxViewProps) => {
  // Android delivers these through DeviceEventEmitter
  useAndroidEvent(
    'courierClickMessageAtIndex',
    props.onClickInboxMessageAtIndex,
    dispatchClickMessage
  );
  useAndroidEvent(
    'courierLongPressMessageAtIndex',
    props.onLongPressInboxMessageAtIndex,
    dispatchLongPressMessage
  );
  useAndroidEvent(
    'courierClickActionAtIndex',
    props.onClickInboxActionForMessageAtIndex,
    dispatchClickAction
  );
  useAndroidEvent('courierScrollInbox', props.onScrollInbox, dispatchScroll);

  return (
    <CourierInbox
      canSwipePages={props.canSwipePages ?? false}
      theme={props.theme ?? { light: undefined, dark: undefined }}
      onClickInboxMessageAtIndex={(event: any) =>
        props.onClickInboxMessageAtIndex &&
        dispatchClickMessage(
          event.nativeEvent,
          props.onClickInboxMessageAtIndex
        )
      }
      onLongPressInboxMessageAtIndex={(event: any) =>
        props.onLongPressInboxMessageAtIndex &&
        dispatchLongPressMessage(
          event.nativeEvent,
          props.onLongPressInboxMessageAtIndex
        )
      }
      onClickInboxActionForMessageAtIndex={(event: any) =>
        props.onClickInboxActionForMessageAtIndex &&
        dispatchClickAction(
          event.nativeEvent,
          props.onClickInboxActionForMessageAtIndex
        )
      }
      onScrollInbox={(event: any) =>
        props.onScrollInbox &&
        dispatchScroll(event.nativeEvent, props.onScrollInbox)
      }
      style={props.style}
    />
  );
};
