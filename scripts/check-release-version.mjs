import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const npmVersion = JSON.parse(read('../package.json')).version;
const tauriVersion = JSON.parse(read('../src-tauri/tauri.conf.json')).version;
const cargoVersion = read('../src-tauri/Cargo.toml').match(/^version = "([^"]+)"$/m)?.[1];
if (npmVersion !== tauriVersion || npmVersion !== cargoVersion || `v${npmVersion}` !== process.env.GITHUB_REF_NAME) {
  throw new Error('Release tag, package.json, tauri.conf.json and Cargo.toml versions must match.');
}
