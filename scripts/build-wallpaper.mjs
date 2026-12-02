// Builds the file://-safe wallpaper bundle and packages it for Lively Wallpaper.
//   node scripts/build-wallpaper.mjs   ->  wallpaper/  and  Weatherscape-Lively.zip
import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });

run('npx tsc --noEmit');
run('npx vite build --config vite.wallpaper.config.ts');
cpSync('lively', 'wallpaper', { recursive: true });
for (const f of ['sw.js', 'manifest.webmanifest']) rmSync(`wallpaper/${f}`, { force: true }); // not needed offline-from-disk
if (existsSync('Weatherscape-Lively.zip')) rmSync('Weatherscape-Lively.zip');
if (process.platform === 'win32') {
  run('powershell -NoProfile -Command "Compress-Archive -Path wallpaper/* -DestinationPath Weatherscape-Lively.zip"');
  console.log('\nReady: Weatherscape-Lively.zip  (drag it into Lively Wallpaper)');
} else {
  console.log('\nReady: wallpaper/  (zip this folder and drag it into Lively Wallpaper)');
}
