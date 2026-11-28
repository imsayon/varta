'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Card } from '@/components/ui/Card/Card';
import { Button } from '@/components/ui/Button/Button';
import { apiClient } from '@/shared/api/api';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialToken = searchParams.get('token');
  const [token] = useState<string | null>(() => initialToken);

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error');
  const [errorMessage, setErrorMessage] = useState(token ? '' : 'Missing verification token in URL.');

  useEffect(() => {
    if (!token) return;

    // Strip token from URL bar and browser history immediately to prevent leakage
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    apiClient.post('/api/v1/auth/verify-email', { token }, { skipAuth: true })
      .then((res) => {
        if (res.success) {
          setStatus('success');
        } else {
          setStatus('error');
          setErrorMessage(res.error?.message || 'Verification failed');
        }
      })
      .catch((err: unknown) => {
        setStatus('error');
        setErrorMessage(err instanceof Error ? err.message : 'Verification failed');
      });
  }, [token]);

  return (
    <Card padding="lg">
      <div style={{ textAlign: 'center', padding: '1rem 0' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--text-primary)' }}>
          Email Verification
        </h2>
        {status === 'loading' && (
          <p style={{ color: 'var(--text-secondary)' }}>Verifying your email address, please wait...</p>
        )}
        {status === 'success' && (
          <div>
            <p style={{ color: 'var(--color-green)', marginBottom: '1.5rem' }}>
              Your email address has been successfully verified!
            </p>
            <Button variant="primary" size="lg" onClick={() => router.push('/login')}>
              Proceed to Sign In
            </Button>
          </div>
        )}
        {status === 'error' && (
          <div>
            <p style={{ color: 'var(--color-error-400)', marginBottom: '1.5rem' }}>
              {errorMessage}
            </p>
            <Link href="/login" style={{ color: 'var(--color-primary-500)', textDecoration: 'underline' }}>
              Return to Sign In
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<Card padding="lg">Loading...</Card>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
