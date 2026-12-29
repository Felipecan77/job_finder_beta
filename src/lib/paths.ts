import { homedir } from 'node:os';
import { join } from 'node:path';
import { chmodSync, mkdirSync } from 'node:fs';

export const isDemo = () => process.env.JFB_DEMO === '1';

/** Personal data lives outside the repository, in a folder iCloud Drive does not sync. */
export function dataDir(): string {
  const base =
    process.env.JFB_DATA_DIR ??
    (process.platform === 'darwin'
      ? join(homedir(), 'Library', 'Application Support', 'JobFinderBeta')
      : join(process.env.XDG_DATA_HOME ?? join(homedir(), '.local', 'share'), 'job-finder-beta'));
  const dir = isDemo() ? join(base, 'demo') : base;
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  return dir;
}
