import { AuthClientLayout } from '@/app/auth-client-layout';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </head>
      <body>
        <AuthClientLayout>{children}</AuthClientLayout>
      </body>
    </html>
  );
}
