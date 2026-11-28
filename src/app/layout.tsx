import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import { Providers } from '@/components/Providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Team Builder | PTU B.Tech CSE-A (Batch 2023–2027)',
  description:
    'Dynamic team formation portal (2–3 members per team) with individual PTU email OTP verification via Supabase Auth and Brevo SMTP.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <a href="#main-content" className="skip-link visually-hidden">
          Skip to main content
        </a>
        <Providers>
          {children}
          <Toaster position="bottom-right" richColors closeButton />
        </Providers>
      </body>
    </html>
  );
}
