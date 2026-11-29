import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import type { Metadata, Viewport } from "next";
import { Instrument_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { Backdrop } from "@/components/shell/Backdrop";
import { Providers } from "@/components/shell/Providers";
import { SiteFooter } from "@/components/shell/SiteFooter";
import { SiteHeader } from "@/components/shell/SiteHeader";
import { authKeys, meQuery } from "@/features/auth/queries";
import { CommandBarProvider } from "@/features/command/CommandBar";
import { hasSessionCookie, serverApi } from "@/lib/api/server";
import { PRODUCT_NAME } from "@/lib/product";
import { makeQueryClient } from "@/lib/query";
import { THEME_SCRIPT } from "@/lib/themeScript";
import "@/styles/tokens.css";
import "@/styles/global.css";

// next/font downloads the font at build time and serves it from this app: no request goes to a font service at run time.
// Instrument Sans (SIL Open Font License 1.1, see NOTICE) for everything; ids and keys use the system monospace.
const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: PRODUCT_NAME, template: `%s, ${PRODUCT_NAME}` },
  description: "Search open jobs from public company boards. An open-source career agent, still being built.",
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e9ecfc" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Who is signed in is asked here, once, so the header is right on first paint. With no session cookie nobody is, and the
  // API is not called. If the API cannot answer, nothing is handed over and the browser asks for itself.
  const queryClient = makeQueryClient();
  if (await hasSessionCookie()) await queryClient.prefetchQuery(meQuery(await serverApi()));
  else queryClient.setQueryData(authKeys.me, null);

  return (
    // suppressHydrationWarning: the script below sets data-theme on <html> before React sees it
    <html lang="en" className={instrumentSans.variable} suppressHydrationWarning>
      <head>
        <script>{THEME_SCRIPT}</script>
      </head>
      <body>
        <Backdrop />
        <Providers>
          <HydrationBoundary state={dehydrate(queryClient)}>
            <CommandBarProvider local={process.env.APP_MODE === "local"}>
              <div className="shell">
                <SiteHeader />
                <div className="sheet">
                  <main id="main" tabIndex={-1}>
                    {children}
                  </main>
                  <SiteFooter />
                </div>
              </div>
            </CommandBarProvider>
          </HydrationBoundary>
        </Providers>
      </body>
    </html>
  );
}
