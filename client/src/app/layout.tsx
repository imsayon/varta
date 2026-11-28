import type { Metadata, Viewport } from 'next';
import { AuthProvider } from '@/shared/auth/auth-context';

import { Toaster } from 'sonner'
import '@/styles/variables.css';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: 'Varta — Product notifications from one API',
  description: 'Send email, in-app notifications, and webhooks from one API. Set up delivery rules and see what happened on each channel.',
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
