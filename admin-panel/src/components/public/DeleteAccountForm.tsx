"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { APP_CONFIG } from "@/lib/constants";

type Step = "email" | "code" | "done";

/** Calls the mobile app's patient API (email login code, then delete) */
const call = async (path: string, init: { method: string; body?: object; token?: string }) => {
  const response = await fetch(`${APP_CONFIG.API_BASE_URL}${path}`, {
    method: init.method,
    headers: {
      "Content-Type": "application/json",
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || json?.status !== "success") {
    throw new Error(json?.message || "Something went wrong. Please try again.");
  }
  return json;
};

const inputClass =
  "w-full px-4 h-11 text-sm rounded-xl bg-gray-50/80 border border-gray-200 text-gray-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500/25 focus:border-emerald-500";
const buttonClass =
  "w-full h-11 rounded-xl text-white font-bold text-xs tracking-wider uppercase flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer";

export function DeleteAccountForm() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      await call("/patient/auth/request-otp", { method: "POST", body: { email: email.trim() } });
      setStep("code");
    });

  const deleteAccount = () =>
    run(async () => {
      const login = await call("/patient/auth/verify-otp", { method: "POST", body: { email: email.trim(), code: code.trim() } });
      await call("/patient/me", { method: "DELETE", token: login.data.token });
      setStep("done");
    });

  return (
    <section className="mt-8 rounded-2xl border border-rose-200 bg-rose-50/40 p-5">
      {step === "done" ? (
        <div className="flex items-start gap-3 text-emerald-800">
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="font-semibold">Your account has been deleted.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <h2 className="text-base font-bold text-gray-900">Delete my account</h2>
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <label className="block text-xs font-bold text-gray-700">Email used in the app</label>
          <input
            type="email"
            className={inputClass}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={step !== "email" || busy}
            placeholder="you@example.com"
            autoComplete="email"
          />

          {step === "email" ? (
            <button type="button" className={`${buttonClass} bg-[#0D4827] hover:bg-[#145C33]`} onClick={sendCode} disabled={busy || !email.includes("@")}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Send code
            </button>
          ) : (
            <>
              <label className="block text-xs font-bold text-gray-700">6-digit code from the email</label>
              <input
                inputMode="numeric"
                maxLength={6}
                className={inputClass}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                disabled={busy}
                placeholder="123456"
                autoComplete="one-time-code"
              />
              <label className="flex items-start gap-2 text-xs text-gray-700 cursor-pointer select-none">
                <input type="checkbox" className="mt-0.5 accent-rose-600" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                I understand that my account is deleted for good and any wallet money is lost.
              </label>
              <button
                type="button"
                className={`${buttonClass} bg-rose-600 hover:bg-rose-700`}
                onClick={deleteAccount}
                disabled={busy || code.length !== 6 || !confirmed}
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Delete my account
              </button>
              <button
                type="button"
                className="w-full text-xs font-semibold text-gray-500 hover:text-gray-700"
                onClick={() => {
                  setStep("email");
                  setCode("");
                  setError(null);
                }}
                disabled={busy}
              >
                Use a different email
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
