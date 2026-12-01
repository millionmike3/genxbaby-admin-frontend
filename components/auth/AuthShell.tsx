"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AuthProvider, useAuth } from "@/components/auth/AuthProvider";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";

function SessionBoundary({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status } = useAuth();

  const isLoginPage = pathname === "/login";

  useEffect(() => {
    if (status === "unauthenticated" && !isLoginPage) {
      router.replace("/login");
    }

    if (status === "authenticated" && isLoginPage) {
      router.replace("/dashboard");
    }
  }, [status, isLoginPage, router]);

  if (
    status === "loading" ||
    (status === "unauthenticated" && !isLoginPage) ||
    (status === "authenticated" && isLoginPage)
  ) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080D16]">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-[#29364A] border-t-[#00FFC8]" />
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#A8FFEA]">
            Validating GenXBaby session
          </p>
        </div>
      </main>
    );
  }

  if (isLoginPage) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden">
      <aside className="relative z-30 shrink-0">
        <Sidebar />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-[#0B1220]">
        <header className="sticky top-0 z-20 border-b border-[#253247] bg-[#0B1220]/95 backdrop-blur-xl">
          <Topbar />
        </header>

        <main className="flex-1 bg-[#0B1220]">
          <div className="mx-auto w-full max-w-[1800px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 xl:px-10">
            <div className="min-h-[calc(100vh-130px)] space-y-6">
              {children}
            </div>

            <footer className="mt-12 flex flex-col justify-between gap-3 border-t border-[#253247] pt-5 text-xs text-slate-500 sm:flex-row sm:items-center">
              <span>GX PRICING ENGINE © {new Date().getFullYear()}</span>
              <div className="flex flex-wrap items-center gap-4">
                <span>INSTITUTIONAL FINANCIAL INTELLIGENCE</span>
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  SYSTEM ONLINE
                </span>
              </div>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <SessionBoundary>{children}</SessionBoundary>
    </AuthProvider>
  );
}
