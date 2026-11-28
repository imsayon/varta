'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/auth-context';
import { BrandMark } from '@/components/brand/BrandMark';
import { validateRedirectUrl } from '@/proxy';
import styles from './AuthLayout.module.css';

export default function AuthLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      const params = new URLSearchParams(window.location.search);
      const target = validateRedirectUrl(params.get('from') ?? params.get('returnTo'));
      router.replace(target);
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner} />
      </div>
    );
  }

  if (isAuthenticated) {
    return null;
  }

  return (
    <div className={styles.container}>
      <section className={styles.story} aria-labelledby="auth-story-title">
        <Link className={styles.brand} href="/" aria-label="Varta home">
          <div className={styles.logoWrap}>
            <BrandMark className={styles.logoMark} />
          </div>
          <h1 className={styles.logoText}>
            Varta<span>.</span>
          </h1>
        </Link>
        <div className={styles.storyCopy}>
          <p className={styles.eyebrow}>One update, clearly delivered</p>
          <h2 id="auth-story-title" className={styles.headline}>
            Every message<br /><em>finds its way.</em>
          </h2>
          <p className={styles.intro}>
            Keep your customers in the loop with email, in-app updates and webhooks from one workspace.
          </p>
        </div>
        <p className={styles.storyNote}><span className={styles.signalDot} /> Your delivery history stays together in Varta.</p>
      </section>
      <main className={styles.formPanel}>
        <div className={styles.formCard}>{children}</div>
      </main>
    </div>
  );
}
