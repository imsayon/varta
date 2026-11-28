import type { Metadata, Viewport } from 'next';
import { AuthProvider } from '@/shared/auth/auth-context';

import { Toaster } from 'sonner'
import '@/styles/variables.css';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: 'Varta — Customer notifications',
  description: 'Send customer updates by email, in your app, and through webhooks. See what happened in one workspace.',
  icons: { icon: '/landing/varta.svg' },
};

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f5efe6',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          {children}
          <Toaster
            theme="light"
            position="top-right"
            toastOptions={{
              style: {
                background: 'var(--surface)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-body)',
                fontSize: '13px',
              }
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}
