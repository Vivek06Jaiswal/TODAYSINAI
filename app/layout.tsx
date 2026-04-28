import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: "Today's in AI — @todaysinai",
  description: 'Automated AI news Instagram card generator. Top 5 AI stories, twice daily.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Outfit:wght@700;800;900&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
