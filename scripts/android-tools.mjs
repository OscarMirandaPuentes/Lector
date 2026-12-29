// Finds Java and the Android SDK. Shared by setup-android.mjs and build-apk.mjs.

import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export const JAVA_VERSION = '17';
export const BUILD_TOOLS = 'build-tools/37.0.0';
// The versions that Expo SDK 58 and React Native 0.88 ask for, except CMake: see long-paths.gradle.
export const PACKAGES = ['platform-tools', 'platforms/android-37.0', BUILD_TOOLS, 'ndk/27.1.12297006', 'cmake/3.31.6'];

export const sdkRoot = process.env.ANDROID_HOME ?? join(process.env.LOCALAPPDATA, 'Android', 'Sdk');

// The name of an SDK package is also its folder.
export function packageDir(name) {
  return join(sdkRoot, ...name.split('/'));
}

export function missingPackages() {
  return PACKAGES.filter((name) => !existsSync(packageDir(name)));
}

// A terminal opened before Java was installed does not have JAVA_HOME yet, so the default folder is checked too.
export function findJava() {
  const base = join(process.env.ProgramFiles, 'Microsoft');
  const installed = existsSync(base) ? readdirSync(base).filter((name) => name.startsWith(`jdk-${JAVA_VERSION}`)) : [];
  const candidates = [process.env.JAVA_HOME, ...installed.sort().reverse().map((name) => join(base, name))];
  return candidates.find((dir) => dir && existsSync(join(dir, 'bin', 'keytool.exe'))) ?? null;
}

export function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

export function requireJava() {
  return findJava() ?? fail(`Java ${JAVA_VERSION} was not found. Install it with: winget install Microsoft.OpenJDK.${JAVA_VERSION}`);
}
