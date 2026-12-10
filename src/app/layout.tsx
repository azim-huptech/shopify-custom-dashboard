import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { SidebarNav } from "@/components/sidebar-nav";
import { TopBar } from "@/components/top-bar";
import { Toaster } from "@/components/ui/sonner";

import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Shopify Admin Dashboard",
  description: "Custom Shopify admin dashboard for products, inventory and collections.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-muted/40 text-foreground">
        <div className="flex min-h-screen flex-col">
          <TopBar />
          <div className="flex flex-1 min-h-0">
            <aside className="hidden w-56 shrink-0 border-r bg-background md:block">
              <SidebarNav />
            </aside>
            <main className="flex-1 min-w-0 overflow-x-hidden">
              <div className="mx-auto w-full max-w-7xl p-4 md:p-6">{children}</div>
            </main>
          </div>
        </div>
        <Toaster />
      </body>
    </html>
  );
}
