# Courier Expo example (Expo SDK 55)

An Expo development-build app for `@trycourier/courier-react-native`, used to test the package in an Expo project. Its `postinstall` links the package from this checkout. It has the same screens as `example-085`: sign in, inbox, preferences, push, and a Tests tab. It uses native code, so it runs as a development build, not in Expo Go.

## Run it

1. Install dependencies with Yarn (the repo's package manager): `yarn install`
2. Run `yarn setupEnv`. It copies `EnvSample.tsx` to the gitignored `src/Env.tsx`. Fill in the brand ID, client key and preference topic ID. There is no API key in it on purpose
3. Start the local dev server with your Courier API key. The app never holds the key; it asks this server for sign-in tokens:

   ```sh
   COURIER_API_KEY=<your key> yarn dev-server   # from the repo root
   ```

4. Build and run: `yarn ios` or `yarn android` (`expo run:ios` / `expo run:android`)
5. Enter a user ID on the Auth tab and save

The default Dev Server URL reaches the server from the iOS simulator and the Android emulator. For a physical device, see [Signing in to the examples](../CONTRIBUTING.md#signing-in-to-the-examples). The dev server is for local development only. In your own app, mint tokens on your backend for the user who is signed in.

## Check it compiles

From the repo root, `yarn prepack` builds the package's types. Then `yarn typecheck` here. CI runs the same check.
