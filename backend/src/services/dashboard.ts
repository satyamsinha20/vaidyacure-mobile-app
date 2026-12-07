import { User } from '../models/User.js';
import { Feedback } from '../models/Feedback.js';
import { Remedy } from '../models/Remedy.js';
import { Booking } from '../models/Booking.js';
import { WalletTxn } from '../models/Wallet.js';
import { DailyStat } from '../models/DailyStat.js';
import { DeviceMonth } from '../models/DeviceMonth.js';
import { paiseToRupees } from '../utils/money.js';
import { istDay, istMonth, istMonthStart } from './stats.js';

/**
 * Everything the admin dashboard shows: the six cards and the three charts.
 * Months and days are India time. Counters that started on the day they were
 * added to the app (`trackingSince`) have no older data.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
const CHART_DAYS = 30;

/** Change in percent, or null when there is nothing to compare with */
const trend = (current: number, previous: number): number | null =>
  previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;

const round = (n: number, digits = 4) => Math.round(n * 10 ** digits) / 10 ** digits;

type MonthSum = { _id: string; paise: number };

export const dashboardData = async (months = 12) => {
  const now = new Date();
  const thisMonthStart = istMonthStart(0, now);
  const thisMonth = istMonth(now);
  const lastMonth = istMonth(new Date(thisMonthStart.getTime() - 1));
  const lastMonthFirstDay = `${lastMonth}-01`;
  const days = Array.from({ length: CHART_DAYS }, (_, i) => istDay(new Date(now.getTime() - (CHART_DAYS - 1 - i) * DAY_MS)));
  const earningsFrom = istMonthStart(-(months - 1), now);
  const monthKeys = Array.from({ length: months }, (_, i) => istMonth(istMonthStart(i - (months - 1), now)));
  const byIstMonth = (field: string) => ({ $dateToString: { format: '%Y-%m', date: field, timezone: 'Asia/Kolkata' } });

  const [
    usersTotal,
    usersBefore,
    activeThis,
    activeLast,
    feedbackTotal,
    feedbackBefore,
    pendingRemedies,
    recentStats,
    aiAllTime,
    firstStat,
    walletByMonth,
    doctorByMonth,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ createdAt: { $lt: thisMonthStart } }),
    DeviceMonth.countDocuments({ month: thisMonth }),
    DeviceMonth.countDocuments({ month: lastMonth }),
    Feedback.countDocuments(),
    Feedback.countDocuments({ createdAt: { $lt: thisMonthStart } }),
    Remedy.countDocuments({ status: 'Pending' }),
    // Everything since the first day of last month covers both the cards and the 30-day charts
    DailyStat.find({ day: { $gte: lastMonthFirstDay < days[0] ? lastMonthFirstDay : days[0] } }).lean(),
    DailyStat.aggregate<{ count: number; value: number; tokens: number }>([
      { $match: { key: 'ai' } },
      { $group: { _id: null, count: { $sum: '$count' }, value: { $sum: '$value' }, tokens: { $sum: '$tokens' } } },
    ]),
    DailyStat.findOne().sort({ day: 1 }).select('day').lean(),
    // VaidyaCure's income, the same as the Earnings page: premium AI paid from wallets…
    WalletTxn.aggregate<MonthSum>([
      { $match: { kind: 'ai_chat', createdAt: { $gte: earningsFrom } } },
      { $group: { _id: byIstMonth('$createdAt'), paise: { $sum: '$amountPaise' } } },
    ]),
    // …and the commission on real-doctor consultations
    Booking.aggregate<MonthSum>([
      { $match: { earnings: { $ne: null }, 'earnings.earnedAt': { $gte: earningsFrom } } },
      { $group: { _id: byIstMonth('$earnings.earnedAt'), paise: { $sum: '$earnings.adminPaise' } } },
    ]),
  ]);

  const sumMonth = (key: string, month: string) =>
    recentStats.filter((s) => s.key === key && s.day.startsWith(month)).reduce((total, s) => total + s.count, 0);

  const diagnosesThis = sumMonth('diagnoses', thisMonth);
  const diagnosesLast = sumMonth('diagnoses', lastMonth);
  const searchesThis = sumMonth('searches', thisMonth);
  const searchesLast = sumMonth('searches', lastMonth);

  const aiDays = days.map((day) => {
    const stat = recentStats.find((s) => s.key === 'ai' && s.day === day);
    return { day, calls: stat?.count ?? 0, credits: round(stat?.value ?? 0), tokens: stat?.tokens ?? 0 };
  });

  const usageByHour = Array.from({ length: 24 }, (_, hour) => {
    const key = `usage:${String(hour).padStart(2, '0')}`;
    const visits = recentStats.filter((s) => s.key === key && s.day >= days[0]).reduce((total, s) => total + s.count, 0);
    return { hour, visits };
  });

  const wallet = new Map(walletByMonth.map((m) => [m._id, m.paise]));
  const doctor = new Map(doctorByMonth.map((m) => [m._id, m.paise]));
  const earnings = monthKeys.map((month) => ({
    month,
    // Wallet payments are stored as negative amounts (money leaving the wallet)
    wallet: paiseToRupees(Math.abs(wallet.get(month) ?? 0)),
    doctor: paiseToRupees(doctor.get(month) ?? 0),
  }));

  const ai = aiAllTime[0] ?? { count: 0, value: 0, tokens: 0 };

  return {
    generatedAt: now.toISOString(),
    trackingSince: firstStat?.day ?? null,
    cards: {
      totalUsers: { value: usersTotal, trend: trend(usersTotal, usersBefore) },
      activeUsers: { value: activeThis, trend: trend(activeThis, activeLast) },
      diagnoses: { value: diagnosesThis, trend: trend(diagnosesThis, diagnosesLast) },
      searches: { value: searchesThis, trend: trend(searchesThis, searchesLast) },
      feedback: { value: feedbackTotal, trend: trend(feedbackTotal, feedbackBefore) },
      pendingReviews: { value: pendingRemedies, trend: null },
    },
    aiCredits: {
      days: aiDays,
      last30Days: {
        calls: aiDays.reduce((t, d) => t + d.calls, 0),
        credits: round(aiDays.reduce((t, d) => t + d.credits, 0)),
        tokens: aiDays.reduce((t, d) => t + d.tokens, 0),
      },
      allTime: { calls: ai.count, credits: round(ai.value), tokens: ai.tokens },
    },
    appUsage: { days: CHART_DAYS, byHour: usageByHour },
    earnings,
  };
};
