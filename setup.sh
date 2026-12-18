#!/usr/bin/env bash

# 1. Get all packages ready
echo "\n1️⃣  Installing yarn packages\n"
yarn

# 2. Link the development package to the example-085 project
echo "\n2️⃣  Linking development package\n"
yarn link
cd example-085
yarn link @trycourier/courier-react-native

# 3. Create src/Env.tsx from EnvSample.tsx (gitignored; fill it in afterwards)
echo "\n3️⃣  Creating example-085/src/Env.tsx\n"
yarn setupEnv

# 4. Install iOS Pods
echo "\n4️⃣  Installing iOS Pods\n"
cd ios
pod install
cd ..

# 5. Open Android Studio for project to install gradle dependencies
echo "\n5️⃣  Opening Android Studio to fetch gradle dependencies\n"
yarn add @react-native-community/cli-platform-android --dev
open -a /Applications/Android\ Studio.app android

echo '✅ Your dev environment is ready!'
echo 'Next: fill in example-085/src/Env.tsx, then run `COURIER_API_KEY=<your key> yarn dev-server` from the root to sign in to the example.'