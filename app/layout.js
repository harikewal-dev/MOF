
export const viewport = { themeColor: "#f5f9ff" };
// Default icon (dashboard and anywhere the site setting is not applied).
export const metadata = { icons: { icon: [{ url: "/favicon-default.svg" }] } };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
