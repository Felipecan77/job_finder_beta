'use client';
import { t } from '@/lib/i18n';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <><h1>{t('error.unexpected.title')}</h1><p>{t('error.unexpected.body')}</p><button onClick={reset}>{t('error.unexpected.retry')}</button></>;
}
