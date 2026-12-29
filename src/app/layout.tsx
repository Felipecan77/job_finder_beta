import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { t } from '@/lib/i18n';
import { isDemo } from '@/lib/paths';
import './globals.css';

export const metadata: Metadata = { title: t('app.name'), description: t('app.description') };
export const dynamic = 'force-dynamic';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-CA">
      <body>
        <a className="skip" href="#main">{t('nav.skip')}</a>
        {isDemo() ? <aside className="demo">{t('demo.banner')}</aside> : null}
        <header>
          <Link href="/" className="brand">{t('app.name')}</Link>
          <nav aria-label={t('nav.label')}>
            <Link href="/">{t('nav.jobs')}</Link>
            <Link href="/career">{t('nav.career')}</Link>
            <Link href="/lanes">{t('nav.lanes')}</Link>
            <Link href="/settings">{t('nav.settings')}</Link>
          </nav>
        </header>
        <main id="main" tabIndex={-1}>{children}</main>
      </body>
    </html>
  );
}
