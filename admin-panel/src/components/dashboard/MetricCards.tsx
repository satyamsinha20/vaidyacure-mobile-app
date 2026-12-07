'use client';

import React from 'react';
import { Users, UserCheck, Stethoscope, Search, MessageSquare, FileCheck } from 'lucide-react';
import type { DashboardCard, DashboardData } from '@/services/dashboard.service';

interface MetricDef {
  id: keyof DashboardData['cards'];
  title: string;
  /** Shown under the number when there is a change to show */
  context: string;
  /** Shown instead when there is nothing to compare with */
  emptyContext: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
}

const METRICS: MetricDef[] = [
  { id: 'totalUsers', title: 'Total Users', context: 'vs last month', emptyContext: 'all app users', icon: Users, iconBg: 'bg-[#EBF7EE]', iconColor: 'text-[#16783F]' },
  { id: 'activeUsers', title: 'Active Users', context: 'vs last month', emptyContext: 'this month', icon: UserCheck, iconBg: 'bg-[#EBF7EE]', iconColor: 'text-[#16783F]' },
  { id: 'diagnoses', title: 'Diagnoses', context: 'vs last month', emptyContext: 'this month', icon: Stethoscope, iconBg: 'bg-[#E6F7F5]', iconColor: 'text-[#0D9488]' },
  { id: 'searches', title: 'Remedy Searches', context: 'vs last month', emptyContext: 'this month', icon: Search, iconBg: 'bg-[#EBF7F6]', iconColor: 'text-[#0D9488]' },
  { id: 'feedback', title: 'Feedback Received', context: 'vs last month', emptyContext: 'all time', icon: MessageSquare, iconBg: 'bg-[#EBF7EE]', iconColor: 'text-[#16783F]' },
  { id: 'pendingReviews', title: 'Pending Reviews', context: '', emptyContext: 'remedies to approve', icon: FileCheck, iconBg: 'bg-[#FDE9C9]', iconColor: 'text-[#B87113]' },
];

const trendText = (trend: number) => (trend > 0 ? `↑ ${trend}%` : trend < 0 ? `↓ ${Math.abs(trend)}%` : '0%');

interface MetricCardsProps {
  /** null while loading */
  cards: DashboardData['cards'] | null;
  /** Total users from the server-rendered page, shown until the dashboard data arrives */
  initialTotalUsers?: number;
}

/** The six live numbers at the top of the dashboard */
export default function MetricCards({ cards, initialTotalUsers }: MetricCardsProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3.5">
      {METRICS.map((metric) => {
        const Icon = metric.icon;
        const isPending = metric.id === 'pendingReviews';
        const card: DashboardCard | null =
          cards?.[metric.id] ?? (metric.id === 'totalUsers' && typeof initialTotalUsers === 'number' ? { value: initialTotalUsers, trend: null } : null);
        const trend = card?.trend ?? null;

        return (
          <div
            key={metric.id}
            className={`p-3 sm:p-3.5 rounded-2xl flex items-center gap-2.5 sm:gap-3 transition-all duration-150 shadow-[0_1px_3px_rgba(0,0,0,0.03)] border ${
              isPending ? 'bg-[#FEF6E9] border-[#F8DFC0]' : 'bg-white border-[#E3ECE6]'
            }`}
          >
            {/* Left Icon Square */}
            <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${metric.iconBg} flex items-center justify-center shrink-0 shadow-2xs`}>
              <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${metric.iconColor}`} />
            </div>

            {/* Right Text Content */}
            <div className="min-w-0 flex-1">
              <p className="text-[11px] xl:text-[11.5px] font-medium text-gray-500 leading-tight mb-0.5 whitespace-normal line-clamp-1" title={metric.title}>
                {metric.title}
              </p>

              <h3 suppressHydrationWarning className="text-xl sm:text-[22px] font-extrabold text-gray-900 tracking-tight leading-tight">
                {card ? card.value.toLocaleString('en-IN') : <span className="inline-block w-10 h-5 rounded bg-gray-100 animate-pulse align-middle" />}
              </h3>

              <div className="flex items-center gap-1 text-[11px] mt-0.5 whitespace-nowrap">
                {trend !== null ? (
                  <>
                    <span className={`font-bold ${trend > 0 ? 'text-[#15803D]' : trend < 0 ? 'text-[#DC2626]' : 'text-gray-500'}`}>{trendText(trend)}</span>
                    <span className="text-gray-400 font-normal text-[10.5px]">{metric.context}</span>
                  </>
                ) : (
                  <span className="text-gray-400 font-normal text-[10.5px]">{metric.emptyContext}</span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
