import type { Metadata } from 'next';
import { Space_Grotesk, Fraunces } from 'next/font/google';

import './globals.css';

const heading = Fraunces({
  subsets: ['latin'],
  variable: '--font-heading',
});

const body = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-body',
});

export const metadata: Metadata = {
  title: 'FilmBFF',
  description: 'Social movie app for shared watchlists and group recommendations',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${heading.variable} ${body.variable}`}>{children}</body>
    </html>
  );
}
