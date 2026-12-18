# Courier React Native example (React Native 0.85)

The canonical demo app for `@trycourier/courier-react-native`, on React Native 0.85 with the New Architecture. It links the package from this checkout (`link:..`), so JavaScript changes show up on reload and native changes after a rebuild. It covers sign in, the prebuilt, styled and custom inbox, preferences, push, and a Tests tab that runs the SDK's calls against a live workspace.

## Run it

1. From the repo root, run `yarn setup`. It installs dependencies, links the package, runs `yarn setupEnv` (copies `EnvSample.tsx` to the gitignored `src/Env.tsx`) and installs pods
2. Fill in `src/Env.tsx`: brand ID, client key and preference topic ID. There is no API key in it on purpose
3. For Android push, put your Firebase `google-services.json` in `android/app`
4. Start the local dev server with your Courier API key. The app never holds the key; it asks this server for sign-in tokens:

   ```sh
   COURIER_API_KEY=<your key> yarn dev-server   # from the repo root
   ```

5. Start Metro with `yarn start`, then `yarn android` or `yarn ios` from this directory (or `yarn example android` / `yarn example ios` from the root)
6. Enter a user ID on the Auth tab and save

The default Dev Server URL reaches the server from the iOS simulator and the Android emulator. For a physical device, see [Signing in to the examples](../CONTRIBUTING.md#signing-in-to-the-examples). The dev server is for local development only. In your own app, mint tokens on your backend for the user who is signed in.

## Check it compiles

From the repo root, `yarn prepack` builds the package's types. Then `yarn typecheck` here. CI runs the same check.
