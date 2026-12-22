import "./globals.css";
export const metadata = { title: "HELA", description: "A coastal city driving prototype" };
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 1, viewportFit: "cover" as const };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
