'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/shared/api/api';
import { OAuthProviderIcon } from './OAuthProviderIcon';

type Provider = 'google' | 'github';
type ClassNames = {
  divider: string;
  providers: string;
  button: string;
  google: string;
  github: string;
};

export function OAuthProviderButtons({
  returnTo,
  classNames,
}: {
  returnTo: string;
  classNames: ClassNames;
}) {
  const [providers, setProviders] = useState<Provider[]>([]);

  useEffect(() => {
    void apiClient.get<{ google: boolean; github: boolean }>(
      '/api/v1/auth/oauth/providers',
      { skipAuth: true },
    ).then((response) => {
      if (response.success && response.data) {
        setProviders((['google', 'github'] as const).filter((provider) => response.data[provider]));
      }
    });
  }, []);

  if (providers.length === 0) return null;

  return (
    <>
      <div className={classNames.divider} role="separator"><span>or continue with</span></div>
      <div className={classNames.providers}>
        {providers.map((provider) => (
          <a
            key={provider}
            href={`/api/v1/auth/oauth/${provider}?returnTo=${encodeURIComponent(returnTo)}`}
            className={`${classNames.button} ${provider === 'google' ? classNames.google : classNames.github}`}
          >
            <OAuthProviderIcon provider={provider} />
            <span>Continue with {provider === 'google' ? 'Google' : 'GitHub'}</span>
          </a>
        ))}
      </div>
    </>
  );
}
