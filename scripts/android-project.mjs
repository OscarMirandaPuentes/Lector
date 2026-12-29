// Prepares the android folder from app.json. The folder is kept between builds, because Gradle stores in it what is
// already compiled: without it, everything is compiled again.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { fail } from './android-tools.mjs';

// Changes when the folder must be generated from zero: other configuration, images of the app or libraries.
export function fingerprint(root) {
  const { expo } = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8'));
  // These change in every APK, and Expo updates them in the folder that already exists.
  delete expo.version;
  delete expo.android?.versionCode;
  const config = JSON.stringify(expo);
  const hash = createHash('sha256').update(config).update(readFileSync(join(root, 'package-lock.json')));
  const images = [...config.matchAll(/"(\.\/assets\/[^"]+)"/g)].map(([, path]) => join(root, path));
  for (const image of images) if (statSync(image).isFile()) hash.update(readFileSync(image));
  return hash.digest('hex');
}

// Written only after the folder was generated without errors. It is deleted with the folder.
export function fingerprintFile(root) {
  return join(root, 'android', '.lector-fingerprint');
}

export function prepareAndroidProject(root, env) {
  const current = fingerprint(root);
  const file = fingerprintFile(root);
  const keep = existsSync(file) && readFileSync(file, 'utf8') === current;
  console.log(keep ? 'The android folder is kept.' : 'The android folder is generated from zero, so this build is long.');
  // Expo also changes two scripts of package.json, which are put back: this project is tested with Expo Go.
  const packageFile = join(root, 'package.json');
  const packageText = readFileSync(packageFile);
  const { status } = spawnSync(`npx expo prebuild --platform android --no-install${keep ? ' --no-clean' : ''}`, {
    cwd: root, stdio: 'inherit', env, shell: true,
  });
  writeFileSync(packageFile, packageText);
  if (status !== 0) fail('The Android project could not be generated.');
  writeFileSync(file, current);
}
