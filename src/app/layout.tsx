
"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { SplashScreen } from "@/components/splash-screen";
import { FirebaseClientProvider } from "@/firebase/client-provider";
import { Navigation } from "@/components/navigation";
import { AuthGuard } from "@/components/auth-guard";
import { AdminModeProvider } from "@/components/admin-mode";
import { AdminModeBar } from "@/components/admin-mode-bar";
import { ThemeBackgroundLayer } from "@/components/theme-background-layer";
import { SeasonalPageDecoration } from "@/components/seasonal-page-decoration";
import { PublicProfileSync } from "@/components/public-profile-sync";
import { LegalFooter } from "@/components/legal-footer";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [showSplash, setShowSplash] = useState(true);
  // Le Bureau (/admin) a sa propre mise en page : ni menu ni décor des lectrices.
  const pathname = usePathname();
  const isBureau = pathname === "/admin" || !!pathname?.startsWith("/admin/");

  useEffect(() => {
    const hasVisited = sessionStorage.getItem("lisoria-visited");
    if (hasVisited) {
      setShowSplash(false);
    }
  }, []);

  const handleSplashFinish = () => {
    setShowSplash(false);
    sessionStorage.setItem("lisoria-visited", "true");
  };

  return (
    <html lang="fr">
      <head>
        <title>LISORIA - Journal de Lecture Personnel</title>
        <meta name="description" content="Ton carnet de lecture précieux et authentique." />
        
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0, viewport-fit=cover" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Lisoria" />
        <meta name="format-detection" content="telephone=no" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="theme-color" content="#1B2430" />
        
        <link rel="apple-touch-icon" href="/apple-touch-icon-v4.png" />
        <link rel="icon" type="image/png" href="/brand/saison/plume.png" />
        
        {/* Polices hébergées sur Lisoria (public/fonts) : aucune requête vers Google Fonts. */}
        <link rel="preload" href="/fonts/fraunces-normal-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/work-sans-normal-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="stylesheet" href="/fonts/fonts.css" />
      </head>
      <body className="font-body antialiased bg-background text-foreground min-h-[100dvh] overflow-x-hidden relative flex flex-col">
        <FirebaseClientProvider>
          {!isBureau && <ThemeBackgroundLayer />}
          {!isBureau && <div className="fixed inset-0 pointer-events-none opacity-20 mix-blend-overlay z-[60] paper-grain" />}
          
          {showSplash ? (
            <SplashScreen onFinish={handleSplashFinish} />
          ) : (
            <AuthGuard>
              <AdminModeProvider>
                {!isBureau && <SeasonalPageDecoration />}
                <PublicProfileSync />
                {!isBureau && <Navigation />}
                {!isBureau && <AdminModeBar />}
                {isBureau ? (
                  children
                ) : (
                  <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-36 md:pt-28 md:pb-16 w-full" style={{ paddingBottom: "calc(10rem + env(safe-area-inset-bottom, 0px))" }}>
                    <div>{children}</div>
                    <LegalFooter />
                  </main>
                )}
              </AdminModeProvider>
            </AuthGuard>
          )}
          <Toaster />
        </FirebaseClientProvider>
      </body>
    </html>
  );
}
