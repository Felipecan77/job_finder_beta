import { currentApproval } from './application';
import { db } from './db';
import { seedDemo } from './demo';
import { isDemo } from './paths';
import { store, type Store } from './store';

let seeded = false;
export function app(): Store {
  const s = store(db());
  if (isDemo() && !seeded) { seedDemo(s); seeded = true; }
  return s;
}

/** Cancel any approval whose facts, contact details or job changed since it was given. */
export function sweep(s: Store): void {
  for (const a of s.applications()) if (a.status === 'approved') currentApproval(s, a.id);
}
