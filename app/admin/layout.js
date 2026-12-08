export const metadata = { title: "MOF Dashboard", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function AdminRoot({ children }) {
  return (
    <>
      <link rel="stylesheet" precedence="default" href="/assets/admin.css" />
      {children}
    </>
  );
}
