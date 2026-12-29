// Installs what is needed to build the APK on this computer, without Android Studio: npm run apk:setup.
// Google's installer does not ask to accept its terms, so this script asks before it downloads anything.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

import { fail, missingPackages, requireJava, sdkRoot } from './android-tools.mjs';

// File and checksum published by Google in https://dl.google.com/android/repository/repository2-3.xml
const TOOLS_URL = 'https://dl.google.com/android/repository/commandlinetools-win-17093898_latest.zip';
const TOOLS_SHA1 = '967ec3b35648fec8bb5720e2745b04073767a1ce';

const toolsDir = join(sdkRoot, 'cmdline-tools');
const androidCli = join(toolsDir, 'latest', 'bin', 'android.exe');

async function askForTerms() {
  if (!process.stdin.isTTY) fail('This command asks a question. Run it in your own terminal.');
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  console.log(`These Android tools from Google will be installed in ${sdkRoot} (about 1.1 GB to download):`);
  console.log(`  ${missingPackages().join('\n  ')}`);
  console.log('\nTerms of the Android SDK: https://developer.android.com/studio/terms');
  const answer = await terminal.question('Have you read the terms, and do you accept them? (y/n) ');
  terminal.close();
  if (answer.trim().toLowerCase() !== 'y') fail('Nothing was installed.');
}

async function installTools() {
  console.log('\nDownloading the Android command-line tools (148 MB)...');
  const response = await fetch(TOOLS_URL);
  if (!response.ok) fail(`The download failed with code ${response.status}.`);
  const zip = Buffer.from(await response.arrayBuffer());
  if (createHash('sha1').update(zip).digest('hex') !== TOOLS_SHA1) {
    fail('The downloaded file does not match the checksum of Google. Nothing was installed.');
  }
  mkdirSync(toolsDir, { recursive: true });
  const temporary = mkdtempSync(join(toolsDir, 'download-'));
  writeFileSync(join(temporary, 'tools.zip'), zip);
  // The tar of Windows also reads zip files.
  const tar = join(process.env.SystemRoot, 'System32', 'tar.exe');
  const { status } = spawnSync(tar, ['-xf', 'tools.zip'], { cwd: temporary, stdio: 'inherit' });
  if (status === 0) renameSync(join(temporary, 'cmdline-tools'), join(toolsDir, 'latest'));
  rmSync(temporary, { recursive: true, force: true });
  if (status !== 0) fail('The tools could not be unzipped.');
}

requireJava();
if (missingPackages().length > 0) {
  await askForTerms();
  if (!existsSync(androidCli)) await installTools();
  spawnSync(androidCli, ['--no-metrics', `--sdk=${sdkRoot}`, 'sdk', 'install', ...missingPackages()], { stdio: 'inherit' });
  if (missingPackages().length > 0) fail(`Not installed: ${missingPackages().join(', ')}. Run this command again.`);
}
console.log('\nReady. Build the app with: npm run apk');
