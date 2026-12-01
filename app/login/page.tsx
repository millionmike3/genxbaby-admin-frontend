"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";

export default function LoginPage() {
  const router = useRouter();
  const { login, status } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to sign in. Please verify your credentials."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080D16] px-5 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10">
            <span className="text-2xl font-bold text-[#F59E0B]">GX</span>
          </div>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-white">
            GenXBaby <span className="text-[#F59E0B]">OS</span>
          </h1>
          <p className="mt-2 text-xs uppercase tracking-[0.2em] text-slate-400">
            Institutional Pricing Control Center
          </p>
        </div>

        <section className="rounded-xl border border-[#29364A] bg-[#0B1220] p-7 shadow-2xl sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-lg border border-[#00FFC8]/20 bg-[#00FFC8]/10 p-2.5">
              <LockKeyhole size={19} className="text-[#00FFC8]" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                Secure sign in
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Sign in with your GenXBaby account.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="mb-2 block text-xs font-medium text-slate-300">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-lg border border-[#29364A] bg-[#080D16] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[#00FFC8]/60"
                placeholder="you@company.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-xs font-medium text-slate-300">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-lg border border-[#29364A] bg-[#080D16] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[#00FFC8]/60"
                placeholder="Enter your password"
              />
            </div>

            {error && (
              <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || status === "loading"}
              className="flex w-full items-center justify-center rounded-lg border border-[#00FFC8]/40 bg-[#00FFC8] px-4 py-3 text-sm font-bold text-[#041019] transition hover:bg-[#7DFFE5] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Authenticating..." : "Sign in securely"}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-[#29364A] pt-5 text-[11px] text-slate-400">
            <ShieldCheck size={14} className="text-[#00FFC8]" />
            Central GenXBaby identity authentication
          </div>
        </section>

        <p className="mt-6 text-center text-[10px] uppercase tracking-wider text-slate-600">
          Authorized ADMIN and OWNER accounts only
        </p>
      </div>
    </main>
  );
}
