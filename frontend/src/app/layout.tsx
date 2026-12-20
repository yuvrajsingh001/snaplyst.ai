import type { Metadata } from "next";
import "./globals.css";
import "./workspace.css";
import "./markets.css";
import "./pro.css";
import { ReactQueryProvider } from "@/lib/react-query-provider";

export const metadata: Metadata = {
  title: "Snaplyst",
  description:
    "Create listings from photos and folders. Export Depop and Shopify CSVs.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased" suppressHydrationWarning>
        <ReactQueryProvider>{children}</ReactQueryProvider>
      </body>
    </html>
  );
}
