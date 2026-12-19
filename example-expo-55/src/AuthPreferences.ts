import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CourierEnvironment,
  DEFAULT_URLS,
  resolveEnvironment,
} from './CourierEnvironment';
import { Platform } from 'react-native';

const KEYS = {
  environment: '@auth_environment',
  userId: '@auth_userId',
  tenantId: '@auth_tenantId',
  devServerUrl: '@auth_devServerUrl',
  restUrl: '@auth_restUrl',
  graphqlUrl: '@auth_graphqlUrl',
  inboxGraphqlUrl: '@auth_inboxGraphqlUrl',
  inboxWebSocketUrl: '@auth_inboxWebSocketUrl',
} as const;

// Builds before the dev server saved a Courier API key here
const LEGACY_API_KEY = '@auth_apiKey';

export interface AuthPreferencesData {
  environment: CourierEnvironment;
  userId: string;
  tenantId: string;
  devServerUrl: string;
  restUrl: string;
  graphqlUrl: string;
  inboxGraphqlUrl: string;
  inboxWebSocketUrl: string;
}

/**
 * The local development server (`yarn dev-server` from the repo root), which mints sign-in
 * tokens so the app never holds a Courier API key. 10.0.2.2 is the Android emulator's alias for
 * the computer running it; the iOS simulator shares the Mac's network. A physical device needs
 * the computer's address instead.
 */
export const DEFAULT_DEV_SERVER_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080';

function defaults(): AuthPreferencesData {
  return {
    environment: CourierEnvironment.Production,
    userId: '',
    tenantId: '',
    devServerUrl: DEFAULT_DEV_SERVER_URL,
    restUrl: DEFAULT_URLS.rest,
    graphqlUrl: DEFAULT_URLS.graphql,
    inboxGraphqlUrl: DEFAULT_URLS.inboxGraphql,
    inboxWebSocketUrl: DEFAULT_URLS.inboxWebSocket,
  };
}

export async function loadAuthPreferences(): Promise<AuthPreferencesData> {
  try {
    await AsyncStorage.removeItem(LEGACY_API_KEY);
    const pairs = await AsyncStorage.multiGet([
      KEYS.environment,
      KEYS.userId,
      KEYS.tenantId,
      KEYS.devServerUrl,
      KEYS.restUrl,
      KEYS.graphqlUrl,
      KEYS.inboxGraphqlUrl,
      KEYS.inboxWebSocketUrl,
    ]);

    const map: Record<string, string | null> = {};
    for (const [key, value] of pairs) {
      map[key] = value;
    }

    return {
      environment:
        resolveEnvironment(
          (map[KEYS.environment] as string | null | undefined) ??
            CourierEnvironment.Production
        ),
      userId: map[KEYS.userId] ?? '',
      tenantId: map[KEYS.tenantId] ?? '',
      devServerUrl: map[KEYS.devServerUrl] ?? DEFAULT_DEV_SERVER_URL,
      restUrl: map[KEYS.restUrl] ?? DEFAULT_URLS.rest,
      graphqlUrl: map[KEYS.graphqlUrl] ?? DEFAULT_URLS.graphql,
      inboxGraphqlUrl:
        map[KEYS.inboxGraphqlUrl] ?? DEFAULT_URLS.inboxGraphql,
      inboxWebSocketUrl:
        map[KEYS.inboxWebSocketUrl] ?? DEFAULT_URLS.inboxWebSocket,
    };
  } catch (e) {
    console.warn('AsyncStorage load failed, using defaults:', e);
    return defaults();
  }
}

export async function saveAuthPreferences(
  data: Partial<AuthPreferencesData>
): Promise<void> {
  try {
    const entries: Record<string, string> = {};
    if (data.environment !== undefined)
      entries[KEYS.environment] = data.environment;
    if (data.userId !== undefined) entries[KEYS.userId] = data.userId;
    if (data.tenantId !== undefined) entries[KEYS.tenantId] = data.tenantId;
    if (data.devServerUrl !== undefined)
      entries[KEYS.devServerUrl] = data.devServerUrl;
    if (data.restUrl !== undefined) entries[KEYS.restUrl] = data.restUrl;
    if (data.graphqlUrl !== undefined)
      entries[KEYS.graphqlUrl] = data.graphqlUrl;
    if (data.inboxGraphqlUrl !== undefined)
      entries[KEYS.inboxGraphqlUrl] = data.inboxGraphqlUrl;
    if (data.inboxWebSocketUrl !== undefined)
      entries[KEYS.inboxWebSocketUrl] = data.inboxWebSocketUrl;
    const pairs = Object.entries(entries);
    if (pairs.length > 0) {
      await AsyncStorage.multiSet(pairs);
    }
  } catch (e) {
    console.warn('AsyncStorage save failed:', e);
  }
}
