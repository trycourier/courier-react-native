// Local values for this example. `yarn setupEnv` copies this file to src/Env.tsx, which is
// gitignored, then fill it in.
//
// There is no Courier API key here on purpose. The app gets sign-in tokens, and runs the Tests
// tab's API calls, through the local dev server (`yarn dev-server` from the repo root), so no
// key ships inside the app.
//
// Optional: add `static readonly localEnvironments = [...]` for extra environments in the Auth
// tab's picker (see src/CourierEnvironment.ts).
export default class Env {
  static readonly brandId = '';
  static readonly clientKey = '';
  static readonly topicId = '';
}
