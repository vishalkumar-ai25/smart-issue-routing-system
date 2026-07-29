/**
 * Root Layout component for Next.js 13 App Router.
 * Configures application-wide metadata and global styles wrapper.
 */
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Smart Issue Routing System',
  description: 'AI-powered field service platform with multi-agent ticket routing and SLA monitoring',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
