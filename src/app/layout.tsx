import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { ServiceWorker } from "@/components/service-worker";
import { ThemeSync } from "@/components/theme-toggle";
import { THEME_KEY } from "@/lib/theme";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext", "vietnamese"], display: "swap" });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin", "latin-ext", "vietnamese"], axes: ["opsz", "SOFT"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Daybook", template: "%s · Daybook" },
  description: "Set long-term goals, break them into months and weeks, and decide what matters today.",
  appleWebApp: { capable: true, title: "Daybook", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e7" },
    { media: "(prefers-color-scheme: dark)", color: "#161310" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the script below sets data-theme before React looks at the page.
    <html lang="en" className={`${inter.variable} ${fraunces.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Puts the chosen theme on the page before it is painted, so a dark choice never flashes light first. */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}` }} />
      </head>
      <body className="min-h-full">
        {children}
        <ServiceWorker />
        <ThemeSync />
      </body>
    </html>
  );
}
