import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const argumentsForCargo = ['metadata', '--locked', '--format-version', '1', '--manifest-path', 'src-tauri/Cargo.toml'];
const target = process.env.TAURI_ENV_TARGET_TRIPLE;
if (target === 'universal-apple-darwin') {
  argumentsForCargo.push('--filter-platform', 'x86_64-apple-darwin', '--filter-platform', 'aarch64-apple-darwin');
} else if (target) {
  argumentsForCargo.push('--filter-platform', target);
}
const metadata = JSON.parse(execFileSync('cargo', argumentsForCargo, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }));
const notices = ['Rust bağımlılıkları ve lisans bildirimleri\n'];
for (const dependency of metadata.packages.filter((entry) => entry.source).sort((a, b) => a.id.localeCompare(b.id, 'en'))) {
  const directory = dirname(dependency.manifest_path);
  const licenseFiles = new Set(readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^(licen[cs]e|copying|notice|copyright|unlicense)([._-]|$)/i.test(entry.name))
    .map((entry) => entry.name));
  if (dependency.license_file) licenseFiles.add(dependency.license_file);
  notices.push(`=== ${dependency.name} ${dependency.version} · ${dependency.license ?? 'Bkz. lisans metni'} ===`);
  if (dependency.repository) notices.push(dependency.repository);
  for (const file of [...licenseFiles].sort()) {
    notices.push(file, readFileSync(join(directory, file), 'utf8').trimEnd());
  }
  notices.push('');
}
writeFileSync('src-tauri/notices/dependencies.txt', notices.join('\n'));
