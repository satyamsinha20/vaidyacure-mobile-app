"use client";

import React, { useState, useEffect, useCallback } from "react";
import GreetingHeader from "@/components/dashboard/GreetingHeader";
import MetricCards from "@/components/dashboard/MetricCards";
import DashboardCharts from "@/components/dashboard/DashboardCharts";
import { authService, AdminUser } from "@/services/auth.service";
import { dashboardService, type DashboardData } from "@/services/dashboard.service";
import { cachedLoad, peekCache } from "@/lib/cache";

const DASHBOARD_CACHE_KEY = "dashboard";
// The numbers update by themselves while the dashboard is open
const REFRESH_MS = 60_000;

interface DashboardClientProps {
  initialUser?: AdminUser | null;
  initialIsSuperAdmin: boolean;
  initialTotalUsers?: number;
}

export default function DashboardClient({
  initialUser,
  initialIsSuperAdmin,
  initialTotalUsers,
}: DashboardClientProps) {
  const [adminUser, setAdminUser] = useState<AdminUser>(() => {
    if (initialUser) return initialUser;
    return authService.getStoredUser();
  });

  useEffect(() => {
    // Silently verify session in background without layout shifts
    authService
      .getMe()
      .then((user) => {
        if (
          user &&
          (user.email !== adminUser.email || user.role !== adminUser.role || user.name !== adminUser.name)
        ) {
          setAdminUser(user);
        }
      })
      .catch(() => {});
  }, [adminUser.email, adminUser.role, adminUser.name]);

  // Strictly check if current authenticated user is superadmin
  const isSuperAdmin = adminUser ? adminUser.role === "superadmin" : initialIsSuperAdmin;

  // Live cards and charts (super admin only): remembered data shows at once, fresh data follows
  const [dashboard, setDashboard] = useState<DashboardData | null>(() => peekCache<DashboardData>(DASHBOARD_CACHE_KEY) ?? null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const loadDashboard = useCallback(() => {
    cachedLoad(DASHBOARD_CACHE_KEY, () => dashboardService.get(), setDashboard)
      .then(() => setDashboardError(null))
      .catch((error: unknown) => setDashboardError(error instanceof Error ? error.message : "Could not load the dashboard."));
  }, []);

  useEffect(() => {
    if (!isSuperAdmin) return;
    loadDashboard();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") loadDashboard();
    }, REFRESH_MS);
    // Back to this tab: show the latest numbers at once
    const onVisible = () => {
      if (document.visibilityState === "visible") loadDashboard();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isSuperAdmin, loadDashboard]);

  // The top bar and sidebar come from the (admin) layout. On a desktop screen the
  // charts take the height that is left, so the whole dashboard fits without scrolling.
  return (
    <main className="flex-1 min-h-0 p-3 sm:p-4 overflow-y-auto max-w-[1680px] w-full mx-auto flex flex-col gap-3">
      {/* Top Greeting, Botanical Quote Banner & Live Date/Time */}
      <GreetingHeader adminUser={adminUser} />

      {/* Live Metrics Row and Charts: Strictly Super Admin Exclusive */}
      {isSuperAdmin && (
        <>
          {dashboardError && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-[12.5px] text-amber-800 shrink-0">
              <span>{dashboard ? "Could not refresh the numbers; showing the last ones loaded." : dashboardError}</span>
              <button type="button" onClick={loadDashboard} className="font-bold text-amber-900 hover:underline shrink-0">
                Try again
              </button>
            </div>
          )}
          <MetricCards cards={dashboard?.cards ?? null} initialTotalUsers={initialTotalUsers} />
          <DashboardCharts data={dashboard} />
        </>
      )}
    </main>
  );
}
