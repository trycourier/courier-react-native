import { loadAuthPreferences } from './AuthPreferences';

/**
 * The example's backend calls. The app never holds a Courier API key: it asks the local dev
 * server (`yarn dev-server` from the repo root) to mint sign-in tokens and run the Tests tab's
 * API calls, the way a production app asks its own backend. The server's URL is the Auth tab's
 * Dev Server URL. In your own app, mint tokens on your backend for the user who is signed in.
 */
export class ExampleServer {
  private static async request(
    path: string,
    init?: { method: 'POST'; body: unknown },
    serverUrl?: string
  ): Promise<Response> {
    const base = (
      serverUrl ?? (await loadAuthPreferences()).devServerUrl
    ).replace(/\/+$/, '');
    try {
      return await fetch(`${base}${path}`, {
        method: init?.method ?? 'GET',
        headers: { 'Content-Type': 'application/json' },
        body: init ? JSON.stringify(init.body) : undefined,
      });
    } catch (error) {
      throw new Error(
        `Couldn't reach the dev server at ${base}. Is \`yarn dev-server\` running? ${error}`
      );
    }
  }

  // restUrl is the REST URL the app signs in with. The dev server refuses it when it mints
  // for a different environment, such as US tokens for an EU sign in.
  public static async generateJwt(props: {
    userId: string;
    serverUrl?: string;
    restUrl?: string;
  }): Promise<string> {
    const response = await ExampleServer.request(
      '/token',
      {
        method: 'POST',
        body: { user_id: props.userId, rest_url: props.restUrl },
      },
      props.serverUrl
    );
    const json = await response.json();
    if (!response.ok || typeof json.token !== 'string') {
      throw new Error(
        `The dev server returned ${response.status}: ${JSON.stringify(json)}`
      );
    }
    return json.token;
  }

  public static async sendTest(props: {
    userId: string;
    channel: string;
    title?: string;
    body?: string;
  }): Promise<string> {
    const response = await ExampleServer.request('/send', {
      method: 'POST',
      body: {
        user_id: props.userId,
        channel: props.channel,
        title: props.title ?? 'Test',
        body: props.body ?? 'Body',
      },
    });

    if (response.status === 202) {
      const json = await response.json();
      if (!json.requestId) {
        throw new Error('Send returned no requestId');
      }
      return json.requestId;
    } else {
      throw new Error('Failed to send test message');
    }
  }

  public static async getUserTokens(props: {
    userId: string;
  }): Promise<{ token: string; provider_key: string }[]> {
    const response = await ExampleServer.request(
      `/users/${encodeURIComponent(props.userId)}/tokens`
    );

    // A user with no tokens yet can come back as not found
    if (response.status === 404) {
      return [];
    }
    if (!response.ok) {
      throw new Error(`Failed to get user tokens (${response.status})`);
    }
    const json = await response.json();
    return json.tokens ?? [];
  }

  // The message as the send pipeline tracks it. Opens show up here within seconds,
  // well before the inbox message list shows them.
  public static async getMessage(props: {
    messageId: string;
  }): Promise<{ status?: string; opened?: number } | undefined> {
    const response = await ExampleServer.request(
      `/messages/${encodeURIComponent(props.messageId)}`
    );
    if (!response.ok) {
      return undefined;
    }
    return response.json();
  }
}

export class Utils {
  static generateUUID(): string {
    let uuid = '';
    const characters =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    const charactersLength = characters.length;
    for (let i = 0; i < 16; i++) {
      uuid += characters.charAt(Math.floor(Math.random() * charactersLength));
    }
    return uuid;
  }
}
