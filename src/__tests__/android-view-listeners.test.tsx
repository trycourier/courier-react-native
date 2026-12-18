jest.mock('../Modules', () => ({
  Modules: {
    getNativeComponent: jest.fn(() => 'mock-native-component'),
  },
}));

// Stands in for React's effect lifecycle, so the views can be rendered by calling them: an
// effect runs when its deps change, after the previous run's cleanup, and unmount runs every
// cleanup. That's what decides how many DeviceEventEmitter listeners stay alive.
type MockSlot = { deps?: readonly unknown[]; cleanup?: void | (() => void) };
const mockEffects = { slots: [] as MockSlot[], cursor: 0 };

jest.mock('react', () => {
  const actual = jest.requireActual('react');
  return {
    ...actual,
    useEffect: (effect: () => void | (() => void), deps?: unknown[]) => {
      const index = mockEffects.cursor++;
      const slot = (mockEffects.slots[index] ??= {});
      const changed =
        !slot.deps ||
        !deps ||
        deps.length !== slot.deps.length ||
        deps.some((dep, i) => !Object.is(dep, slot.deps![i]));
      if (changed) {
        if (typeof slot.cleanup === 'function') slot.cleanup();
        slot.cleanup = effect();
        slot.deps = deps;
      }
    },
  };
});

import { DeviceEventEmitter, Platform } from 'react-native';

const render = (component: (props: any) => unknown, props: any) => {
  mockEffects.cursor = 0;
  component(props);
};

const unmount = () => {
  mockEffects.slots.forEach((slot) => {
    if (typeof slot.cleanup === 'function') slot.cleanup();
  });
  mockEffects.slots = [];
};

const listeners = (event: string) => DeviceEventEmitter.listenerCount(event);

// The native side sends the message as a JSON string
const message = JSON.stringify({ messageId: 'm1', title: 'Hi', read: false });

describe('Android view event listeners', () => {
  let restorePlatform: () => void;

  beforeEach(() => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      get: () => 'android',
    });
    restorePlatform = () =>
      Object.defineProperty(Platform, 'OS', {
        configurable: true,
        get: () => original,
      });
    mockEffects.slots = [];
  });

  afterEach(() => {
    unmount();
    restorePlatform();
  });

  it('keeps one inbox listener per event across re-renders with new callbacks', () => {
    const { CourierInboxView } = require('../views/CourierInboxView');
    const events = [
      'courierClickMessageAtIndex',
      'courierLongPressMessageAtIndex',
      'courierClickActionAtIndex',
      'courierScrollInbox',
    ];
    const clicks = jest.fn();

    // Inline callbacks: a new function on every render, as in the README quick start
    for (let i = 0; i < 3; i++) {
      render(CourierInboxView, {
        onClickInboxMessageAtIndex: (m: any, index: number) =>
          clicks(m.messageId, index),
        onLongPressInboxMessageAtIndex: () => {},
        onClickInboxActionForMessageAtIndex: () => {},
        onScrollInbox: () => {},
      });
    }

    events.forEach((event) => expect(listeners(event)).toBe(1));

    DeviceEventEmitter.emit('courierClickMessageAtIndex', {
      index: 2,
      message,
    });
    expect(clicks).toHaveBeenCalledTimes(1);
    expect(clicks).toHaveBeenCalledWith('m1', 2);

    unmount();
    events.forEach((event) => expect(listeners(event)).toBe(0));
  });

  it('calls the latest inbox callback and drops a removed one', () => {
    const { CourierInboxView } = require('../views/CourierInboxView');
    const first = jest.fn();
    const second = jest.fn();

    render(CourierInboxView, { onScrollInbox: first });
    render(CourierInboxView, { onScrollInbox: second });
    DeviceEventEmitter.emit('courierScrollInbox', {
      contentOffset: { x: 0, y: 40 },
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(40, 0);

    render(CourierInboxView, {});
    expect(listeners('courierScrollInbox')).toBe(0);
  });

  it('keeps one preferences scroll listener and removes it on unmount', () => {
    const {
      CourierPreferencesView,
    } = require('../views/CourierPreferencesView');
    const scrolls = jest.fn();

    for (let i = 0; i < 3; i++) {
      render(CourierPreferencesView, {
        onScrollPreferences: (y: number, x: number) => scrolls(y, x),
      });
    }
    expect(listeners('courierScrollPreferences')).toBe(1);

    DeviceEventEmitter.emit('courierScrollPreferences', {
      contentOffset: { x: 5, y: 10 },
    });
    expect(scrolls).toHaveBeenCalledTimes(1);
    expect(scrolls).toHaveBeenCalledWith(10, 5);

    unmount();
    expect(listeners('courierScrollPreferences')).toBe(0);
  });

  it('adds no listeners on iOS', () => {
    restorePlatform();
    const { CourierInboxView } = require('../views/CourierInboxView');
    render(CourierInboxView, { onScrollInbox: () => {} });
    expect(listeners('courierScrollInbox')).toBe(0);
  });
});
