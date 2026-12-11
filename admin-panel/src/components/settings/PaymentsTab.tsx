"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Spinner, Toggle, errorMessage, primaryBtn } from "@/components/ai-doctor/ui";
import { Card } from "@/components/market/ui";
import { marketService, MarketSettings } from "@/services/market.service";

type Notify = (message: string, kind?: "success" | "error") => void;

/**
 * Settings > Payments: one switch for everything in the app that takes money.
 * Off: the wallet, premium AI doctors and real-doctor bookings say "This service
 * is closed for now", and the server never sends your UPI id to the app.
 */
export default function PaymentsTab({ notify }: { notify: Notify }) {
  const [settings, setSettings] = useState<MarketSettings | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    marketService
      .getSettings()
      .then((r) => {
        setSettings(r.settings);
        setEnabled(r.settings.paymentsEnabled !== false);
      })
      .catch((e) => notify(errorMessage(e), "error"));
  }, [notify]);

  if (!settings) return <Spinner />;

  const save = async () => {
    setSaving(true);
    try {
      const saved = await marketService.saveSettings({ ...settings, paymentsEnabled: enabled });
      setSettings(saved);
      setEnabled(saved.paymentsEnabled !== false);
      notify(enabled ? "Payments are on. The app picks this up within a minute." : "Payments are off. The app picks this up within a minute.");
    } catch (error) {
      notify(errorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Payments" subtitle="Wallet, premium AI doctors and real-doctor bookings">
      <div className="space-y-4 text-sm text-gray-700">
        <Toggle checked={enabled} onChange={setEnabled} label={enabled ? "On" : "Off"} />

        {enabled ? (
          <p>
            Patients can add money to the wallet, pay for premium AI doctors and book real doctors. They pay to the UPI id set in
            Real Doctors &gt; Rules.
          </p>
        ) : (
          <div className="space-y-1.5">
            <p>
              The app shows <strong>&quot;This service is closed for now&quot;</strong> for:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>the Wallet (no Add money, no UPI id)</li>
              <li>premium AI doctors</li>
              <li>real-doctor bookings and their payments</li>
            </ul>
            <p>Your UPI id is never sent to the app. The library doctor and free AI doctors (with ads) keep working.</p>
          </div>
        )}

        <button type="button" className={primaryBtn} onClick={save} disabled={saving || enabled === (settings.paymentsEnabled !== false)}>
          {saving ? <Spinner /> : <Save className="w-4 h-4" />} Save
        </button>
      </div>
    </Card>
  );
}
