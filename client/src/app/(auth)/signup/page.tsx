'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { useAuth } from '@/shared/auth/auth-context';
import { validateRedirectUrl } from '@/proxy';
import { Card } from '@/components/ui/Card/Card';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { OAuthProviderButtons } from '@/components/auth/OAuthProviderButtons';
import styles from './SignupPage.module.css';

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signup } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const returnTo = validateRedirectUrl(searchParams.get('from'));

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (!name || name.trim().length < 2) nextErrors.name = 'Name must be at least 2 characters';
    if (!email) nextErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) nextErrors.email = 'Invalid email address';
    if (!password) {
      nextErrors.password = 'Password is required';
    } else if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters';
    } else if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      nextErrors.password = 'Password must contain uppercase, lowercase, and number';
    }
    if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match';

    setErrors(nextErrors);
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) window.requestAnimationFrame(() => document.getElementById(`signup-${firstError}`)?.focus());
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    const res = await signup(name, email, password);
    setIsSubmitting(false);

    if (res.success) {
      toast.success('Account created. Check your email to verify it before signing in.');
      router.push(`/login?registered=true&from=${encodeURIComponent(returnTo)}`);
    } else {
      toast.error(res.error || 'Registration failed');
    }
  };

  return (
    <Card padding="lg">
      <div className={styles.header}>
        <h2 className={styles.title}>Create your account</h2>
        <p className={styles.subtitle}>Create a workspace for your customer updates.</p>
      </div>

      <OAuthProviderButtons
        returnTo={returnTo}
        classNames={{ divider: styles.divider, providers: styles.oauthProviders, button: styles.oauthBtn, google: styles.googleBtn, github: styles.githubBtn }}
      />

      <form onSubmit={handleSubmit} className={styles.form} noValidate aria-live="polite">
        <Input
          id="signup-name"
          type="text"
          name="name"
          autoComplete="name"
          label="Full Name"
          placeholder="Jane Doe"
          value={name}
          onChange={e => setName(e.target.value)}
          error={errors.name}
          disabled={isSubmitting}
          required
        />

        <Input
          id="signup-email"
          type="email"
          name="email"
          autoComplete="email"
          label="Email Address"
          placeholder="name@company.com"
          value={email}
          onChange={e => setEmail(e.target.value)}
          error={errors.email}
          disabled={isSubmitting}
          required
        />

        <Input
          id="signup-password"
          type="password"
          name="password"
          autoComplete="new-password"
          label="Password"
          placeholder="••••••••"
          value={password}
          onChange={e => setPassword(e.target.value)}
          error={errors.password}
          disabled={isSubmitting}
          required
        />

        <Input
          id="signup-confirmPassword"
          type="password"
          name="confirmPassword"
          autoComplete="new-password"
          label="Confirm Password"
          placeholder="••••••••"
          value={confirmPassword}
          onChange={e => setConfirmPassword(e.target.value)}
          error={errors.confirmPassword}
          disabled={isSubmitting}
          required
        />

        <Button 
          type="submit" 
          variant="primary" 
          size="lg" 
          loading={isSubmitting}
          className={styles.submitBtn}
        >
          Create Account
        </Button>
      </form>

      <div className={styles.footer}>
        <span>Already have an account?</span>{' '}
        <Link href={`/login?from=${encodeURIComponent(returnTo)}`} className={styles.link}>
          Sign In
        </Link>
      </div>
    </Card>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<Card padding="lg">Loading sign up…</Card>}>
      <SignupForm />
    </Suspense>
  );
}
