import { apiRequest } from '../lib/api';

/** One dashboard card: the number and its change against last month in percent (null: nothing to compare) */
export interface DashboardCard {
  value: number;
  trend: number | null;
}

export interface DashboardData {
  generatedAt: string;
  /** First day the dashboard counters have data for (YYYY-MM-DD, India) */
  trackingSince: string | null;
  cards: {
    totalUsers: DashboardCard;
    /** App installs used this month */
    activeUsers: DashboardCard;
    /** AI consultations started this month */
    diagnoses: DashboardCard;
    /** Health searches this month */
    searches: DashboardCard;
    feedback: DashboardCard;
    /** Remedies waiting for approval */
    pendingReviews: DashboardCard;
  };
  aiCredits: {
    days: Array<{ day: string; calls: number; credits: number; tokens: number }>;
    last30Days: { calls: number; credits: number; tokens: number };
    allTime: { calls: number; credits: number; tokens: number };
  };
  appUsage: { days: number; byHour: Array<{ hour: number; visits: number }> };
  /** VaidyaCure's income per month (India time), in rupees */
  earnings: Array<{ month: string; wallet: number; doctor: number }>;
}

export const dashboardService = {
  async get(months = 12): Promise<DashboardData> {
    const res = await apiRequest<{ status: string; data: DashboardData }>(`/admin/dashboard?months=${months}`);
    return res.data;
  },
};
