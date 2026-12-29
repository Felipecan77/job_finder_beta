import { DatabaseSync } from 'node:sqlite';
import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir } from './paths';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS profile (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS positions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, employer TEXT NOT NULL, title TEXT NOT NULL, location TEXT NOT NULL DEFAULT '',
  start TEXT NOT NULL DEFAULT '', end TEXT NOT NULL DEFAULT '', confirmed INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS facts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, position_id INTEGER REFERENCES positions(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, text TEXT NOT NULL, confirmed INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS lanes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, headline TEXT NOT NULL, story TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, source TEXT NOT NULL, url TEXT NOT NULL, employer TEXT NOT NULL, title TEXT NOT NULL,
  location TEXT NOT NULL, listing TEXT NOT NULL, questions TEXT NOT NULL, reading TEXT, review TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT, job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  lane_id INTEGER REFERENCES lanes(id) ON DELETE SET NULL, content TEXT NOT NULL, status TEXT NOT NULL,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS approvals (
  id INTEGER PRIMARY KEY AUTOINCREMENT, application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  fingerprint TEXT NOT NULL, snapshot TEXT NOT NULL, approved_at TEXT NOT NULL, revoked_at TEXT);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  status TEXT NOT NULL, at TEXT NOT NULL);
`;

export function openDb(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = DELETE; PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  if (path !== ':memory:') chmodSync(path, 0o600);
  return db;
}

// One connection per process, kept across hot reloads in development.
const cache = globalThis as unknown as { __jfbDb?: DatabaseSync };
export function db(): DatabaseSync {
  return (cache.__jfbDb ??= openDb(join(dataDir(), 'app.db')));
}
