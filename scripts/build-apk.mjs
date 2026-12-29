// Builds the APK on this computer: npm run apk. The code is not sent to any service.
// It is signed with a key of your own, kept in local/android. Without that key, a new version cannot replace
// the installed one, so the folder needs a backup.

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BUILD_TOOLS, fail, missingPackages, packageDir, requireJava, sdkRoot } from './android-tools.mjs';

const started = Date.now();
const root = resolve(fileURLToPath(import.meta.url), '../..');
const keyDir = join(root, 'local', 'android');
const keyStore = join(keyDir, 'lector.jks');
const passwordFile = join(keyDir, 'password.txt');

const java = requireJava();
if (missingPackages().length > 0) {
  fail(`Missing Android tools: ${missingPackages().join(', ')}. Run: npm run apk:setup`);
}

const env = {
  ...process.env,
  JAVA_HOME: java,
  ANDROID_HOME: sdkRoot,
  // Expo sends usage statistics by default.
  EXPO_NO_TELEMETRY: '1',
  // Without questions in the terminal.
  CI: '1',
};

function run(command, args, options = {}) {
  const { status } = spawnSync(command, args, { cwd: root, stdio: 'inherit', env, ...options });
  if (status !== 0) fail(`This step failed: ${[command, ...args].join(' ')}`);
}

function createKey() {
  if (existsSync(keyStore)) return;
  mkdirSync(keyDir, { recursive: true });
  // The password goes in a file, so it never appears in a command.
  writeFileSync(passwordFile, randomBytes(24).toString('hex'));
  run(join(java, 'bin', 'keytool.exe'), [
    '-genkeypair', '-keystore', keyStore, '-storepass:file', passwordFile, '-alias', 'lector',
    '-keyalg', 'RSA', '-keysize', '4096', '-validity', '10000', '-dname', 'CN=Lector',
  ]);
  console.log(`\nA new signing key was created. Make a backup of this folder: ${keyDir}\n`);
}

createKey();

// The android folder is generated again from app.json every time, so it is never edited by hand.
// Expo also changes two scripts of package.json, which are put back: this project is tested with Expo Go.
const packageFile = join(root, 'package.json');
const packageText = readFileSync(packageFile);
const prebuild = spawnSync('npx expo prebuild --platform android --no-install', {
  cwd: root, stdio: 'inherit', env, shell: true,
});
writeFileSync(packageFile, packageText);
if (prebuild.status !== 0) fail('The Android project could not be generated.');
// Only 64-bit phones. Without the daemon, Gradle does not keep files of the android folder open.
run('.\\gradlew.bat assembleRelease --no-daemon -PreactNativeArchitectures=arm64-v8a -I ..\\scripts\\long-paths.gradle', [], {
  shell: true,
  cwd: join(root, 'android'),
});

const { version } = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
const output = join(root, 'dist', `lector-${version}.apk`);
mkdirSync(join(root, 'dist'), { recursive: true });
// Gradle signs with the public debug key of the template. This replaces that signature.
const signer = ['-jar', join(packageDir(BUILD_TOOLS), 'lib', 'apksigner.jar')];
run(join(java, 'bin', 'java.exe'), [
  ...signer, 'sign', '--ks', keyStore, '--ks-pass', `file:${passwordFile}`, '--v4-signing-enabled', 'false', '--out', output,
  join(root, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
]);
run(join(java, 'bin', 'java.exe'), [...signer, 'verify', '--print-certs', output]);
const minutes = ((Date.now() - started) / 60_000).toFixed(1);
console.log(`\nReady: ${output} (${Math.round(statSync(output).size / 1e6)} MB, ${minutes} minutes)`);
