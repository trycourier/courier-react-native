# Welcome to Courier React Native contributing guide

## Getting Started

1. From root, run: `yarn setup`. Among other things it runs `yarn setupEnv` in `example-085`, which copies `example-085/EnvSample.tsx` to the gitignored `example-085/src/Env.tsx`
2. Fill in `example-085/src/Env.tsx` (brand ID, client key, preference topic ID). There is no API key in it on purpose; see [Signing in to the examples](#signing-in-to-the-examples)
3. Drag and drop your google-services.json file into `example-085/android/app` (Needed for Firebase FCM testing)

From here, you are all set to start working on the package! 🙌

> The repository has two example apps:
> - `example-085/` — React Native **0.85.3** scaffold with the New Architecture on. This is the canonical example referenced by all repo scripts (`yarn example`, CI, etc.).
> - `example-expo-55/` — Expo SDK 55 example for testing the Expo plugin.

## Signing in to the examples

The example apps never hold a Courier API key. They get sign-in tokens, and run the Tests tab's API calls, through a backend, the way your app should. For local development, run the dev server in this repo with your key in its environment:

```sh
COURIER_API_KEY=<your key> yarn dev-server
```

Then set a user ID on the example's Auth tab and save. The default Dev Server URL reaches the server from the iOS simulator (`http://localhost:8080`) and the Android emulator (`http://10.0.2.2:8080`). On a physical device, start the server with `HOST=0.0.0.0 ALLOWED_HOSTS=<your computer's address>` and set the Dev Server URL to your computer's address. The server acts for any user ID it's sent, so only run it on your own machine or a network you trust. For an EU workspace (or any environment other than US production), also set `COURIER_API_URL` to the REST URL the app uses, such as `https://api.eu.courier.com`. The app sends its REST URL with each token request, and the server refuses a mismatch with a message saying so. The server only answers requests addressed to localhost, 127.0.0.1, 10.0.2.2 or `ALLOWED_HOSTS`, and only JSON POSTs. `yarn dev-server:smoke` checks those rules against a mock, with no real key.

## Testing & Debugging

While developing, you can run the [example app](/example-085/) to test your changes. Any changes you make in your library's JavaScript code will be reflected in the example app without a rebuild. If you change any native code, then you'll need to rebuild the example app.

To run the React Native example app use:

```sh
yarn example android
```
or
```sh
yarn example ios
```

To debug the Android package:
1. Run `yarn example android` from root
2. Open `example-085/android` in Android Studio
3. Click Debug

To debug the iOS package:
`TODO`

## Details about `yarn setup`

While it's possible to use [`npm`](https://github.com/npm/cli), the tooling is built around [`yarn`](https://classic.yarnpkg.com/), so you'll have an easier time if you use `yarn` for development.

## Link the project

in the root directory run:

```sh
yarn link
yarn prepack
```

navigate to the example-085 directory, run:

```sh
yarn link @trycourier/courier-react-native
```

## Setup Env variables

in the example-085 (or example-expo-55) directory run:

```sh
yarn setupEnv
```

It copies `EnvSample.tsx` to `src/Env.tsx` (gitignored) if that file doesn't exist yet. Populate it with appropriate values.

To check an example compiles, build the package's types from root with `yarn prepack`, then run `yarn typecheck` in the example directory. CI does the same for both examples.

## Android sdk setup

open android studio

- open the android folder in root directory in android studio,
- open example-085/android folder in android studio. wait for gradle build to finish

in example-085/android directory change the tab to project, paste
`google-services.json` in `CourierReactNativeExample/app` directory

To start the packager:

connect your android device

check if your device is available under adb devices, run:

```sh
adb devices
```

## Publishing a release

Releases are automated. Bump `version` in `package.json` (`scripts/bump_version.sh` helps) and merge to `main`. The Deploy workflow publishes that version to npm if it isn't published yet, and skips otherwise.