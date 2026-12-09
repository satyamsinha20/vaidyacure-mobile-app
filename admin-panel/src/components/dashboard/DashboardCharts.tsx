'use client';

import React, { useMemo, useState } from 'react';
import { Clock, Cpu, IndianRupee } from 'lucide-react';
import type { DashboardData } from '@/services/dashboard.service';

/* -------------------------------------------------------------------------- */
/* HELPERS                                                                    */
/* -------------------------------------------------------------------------- */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const credits = (n: number) => (n >= 100 ? n.toFixed(0) : n >= 1 ? n.toFixed(2) : n.toFixed(4));
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const compact = (n: number) => n.toLocaleString('en-IN');
const dayLabel = (day: string) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
const monthLabel = (month: string, withYear = false) => `${MONTHS[Number(month.slice(5, 7)) - 1]}${withYear ? ` ${month.slice(0, 4)}` : ''}`;
const hourLabel = (hour: number) => `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? 'AM' : 'PM'}`;
const sinceText = (since: string | null) => (since ? `Counting since ${dayLabel(since)} ${since.slice(0, 4)}.` : 'Counting starts now.');

// On a desktop screen (xl) a card shrinks or grows with the height left on the screen
const Card: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
  <section className={`bg-white border border-[#E3ECE6] rounded-2xl p-3.5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col xl:min-h-0 xl:overflow-hidden ${className}`}>{children}</section>
);

/** `wrap`: the right side may move under the title on a narrow card */
const Header: React.FC<{ icon: React.ReactNode; title: string; subtitle: string; right?: React.ReactNode; wrap?: boolean }> = ({ icon, title, subtitle, right, wrap = false }) => (
  <div className={`flex ${wrap ? 'flex-wrap gap-y-2' : ''} items-start justify-between gap-x-3 mb-2 shrink-0`}>
    <div className="flex items-start gap-2.5 min-w-0">
      <div className="w-8 h-8 rounded-xl bg-[#EBF7EE] text-[#16783F] flex items-center justify-center shrink-0">{icon}</div>
      <div className="min-w-0">
        <h3 className="text-[14px] font-bold text-gray-900 leading-tight">{title}</h3>
        <p className="text-[11px] text-gray-500 mt-0.5">{subtitle}</p>
      </div>
    </div>
    {right}
  </div>
);

/** What the bar under the pointer shows, written above the chart (with an optional legend on the right) */
const HoverLine: React.FC<{ text: string | null; fallback: string; extra?: React.ReactNode }> = ({ text, fallback, extra }) => (
  <div className="flex items-center gap-3 h-4 mb-1 shrink-0">
    <p className="flex-1 min-w-0 text-[11.5px] text-gray-500 truncate">{text ?? fallback}</p>
    {extra}
  </div>
);

/**
 * A simple bar chart: one column per value, scaled to the largest. `stack` draws
 * up to two parts per column. Hovering a column reports its index.
 */
const Bars: React.FC<{
  values: number[][];
  colors: string[];
  labels: Array<string | null>;
  highlight?: number | null;
  onHover: (index: number | null) => void;
}> = ({ values, colors, labels, highlight = null, onHover }) => {
  const totals = values.map((parts) => parts.reduce((a, b) => a + b, 0));
  const max = Math.max(...totals, 0);
  return (
    <div className="flex flex-col xl:flex-1 xl:min-h-0" onMouseLeave={() => onHover(null)}>
      {/* Fixed height on small screens; on a desktop the bars take the card's free height */}
      <div className="relative h-36 xl:h-auto xl:flex-1 xl:min-h-0 flex items-end gap-[3px] border-b border-[#E3ECE6]">
        {/* Guide lines */}
        {[0.25, 0.5, 0.75].map((f) => (
          <div key={f} className="absolute left-0 right-0 border-t border-dashed border-gray-100" style={{ bottom: `${f * 100}%` }} />
        ))}
        {values.map((parts, i) => {
          const total = totals[i];
          return (
            <div key={i} className="relative flex-1 h-full cursor-default group" onMouseEnter={() => onHover(i)} onTouchStart={() => onHover(i)}>
              {/* The column: its height is this value against the largest; its parts split it */}
              <div
                className="absolute bottom-0 left-0 right-0 flex flex-col-reverse rounded-t-[4px] overflow-hidden transition-opacity group-hover:opacity-80"
                style={{ height: max > 0 ? `${(total / max) * 100}%` : 0, minHeight: total > 0 ? 2 : 0 }}
              >
                {parts.map((v, p) => (
                  <div
                    key={p}
                    style={{
                      height: total > 0 ? `${(v / total) * 100}%` : 0,
                      backgroundColor: highlight === i && p === 0 ? '#0F5C33' : colors[p],
                    }}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex gap-[3px] mt-1 shrink-0">
        {labels.map((label, i) => (
          <div key={i} className="flex-1 text-center text-[10px] text-gray-400 whitespace-nowrap overflow-visible">
            {label ?? ''}
          </div>
        ))}
      </div>
    </div>
  );
};

const Empty: React.FC<{ text: string }> = ({ text }) => (
  <div className="flex-1 min-h-28 xl:min-h-0 flex items-center justify-center text-center text-[12.5px] text-gray-400 px-6">{text}</div>
);

/* -------------------------------------------------------------------------- */
/* 1. AI CREDITS                                                              */
/* -------------------------------------------------------------------------- */
const AiCreditsChart: React.FC<{ data: DashboardData['aiCredits']; since: string | null }> = ({ data, since }) => {
  const [hover, setHover] = useState<number | null>(null);
  // Some providers do not report a cost: then the chart shows tokens
  const byCredits = data.days.some((d) => d.credits > 0);
  const values = data.days.map((d) => [byCredits ? d.credits : d.tokens]);
  const hovered = hover !== null ? data.days[hover] : null;

  return (
    <Card>
      <Header
        icon={<Cpu className="w-[18px] h-[18px]" />}
        title="AI Credits Used"
        subtitle="AI doctors, search answers and photo reading · last 30 days"
        right={
          <div className="text-right shrink-0">
            <p className="text-xl font-extrabold text-gray-900 leading-none">{byCredits ? credits(data.last30Days.credits) : compact(data.last30Days.tokens)}</p>
            <p className="text-[10.5px] text-gray-400 mt-1">{byCredits ? 'credits' : 'tokens'} in 30 days</p>
          </div>
        }
      />
      {data.allTime.calls === 0 ? (
        <Empty text={`No AI use recorded yet. ${sinceText(since)}`} />
      ) : (
        <>
          <HoverLine
            text={
              hovered
                ? `${dayLabel(hovered.day)}: ${credits(hovered.credits)} credits · ${compact(hovered.calls)} AI calls · ${compact(hovered.tokens)} tokens`
                : null
            }
            fallback={`All time: ${credits(data.allTime.credits)} credits · ${compact(data.allTime.calls)} AI calls · ${compact(data.allTime.tokens)} tokens`}
          />
          <Bars
            values={values}
            colors={['#2BB566']}
            labels={data.days.map((d, i) => (i % 5 === 4 ? dayLabel(d.day) : null))}
            highlight={hover}
            onHover={setHover}
          />
        </>
      )}
    </Card>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. APP USAGE BY HOUR                                                       */
/* -------------------------------------------------------------------------- */
const AppUsageChart: React.FC<{ data: DashboardData['appUsage']; since: string | null }> = ({ data, since }) => {
  const [hover, setHover] = useState<number | null>(null);
  const total = data.byHour.reduce((t, h) => t + h.visits, 0);
  const peak = data.byHour.reduce((best, h) => (h.visits > best.visits ? h : best), data.byHour[0]);
  const hovered = hover !== null ? data.byHour[hover] : null;

  return (
    <Card>
      <Header
        icon={<Clock className="w-[18px] h-[18px]" />}
        title="App Usage by Hour"
        subtitle={`When users open the app · last ${data.days} days · India time`}
        right={
          total > 0 ? (
            <div className="text-right shrink-0">
              <p className="text-xl font-extrabold text-gray-900 leading-none">{hourLabel(peak.hour)}</p>
              <p className="text-[10.5px] text-gray-400 mt-1">busiest hour</p>
            </div>
          ) : undefined
        }
      />
      {total === 0 ? (
        <Empty text={`No app use recorded yet. ${sinceText(since)}`} />
      ) : (
        <>
          <HoverLine
            text={hovered ? `${hourLabel(hovered.hour)} – ${hourLabel((hovered.hour + 1) % 24)}: ${compact(hovered.visits)} users` : null}
            fallback={`Busiest: ${hourLabel(peak.hour)} – ${hourLabel((peak.hour + 1) % 24)} (${compact(peak.visits)} users). Each user counts once per hour.`}
          />
          <Bars
            values={data.byHour.map((h) => [h.visits])}
            colors={['#7FD3A1']}
            labels={data.byHour.map((h) => (h.hour % 6 === 0 ? hourLabel(h.hour) : null))}
            highlight={peak.hour}
            onHover={setHover}
          />
        </>
      )}
    </Card>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. EARNINGS BY MONTH                                                       */
/* -------------------------------------------------------------------------- */
type EarningsFilter = 'both' | 'wallet' | 'doctor';
const FILTERS: Array<{ value: EarningsFilter; label: string }> = [
  { value: 'both', label: 'Wallet + Doctor consultation' },
  { value: 'wallet', label: 'Wallet (premium AI doctors)' },
  { value: 'doctor', label: 'Doctor consultation (commission)' },
];
const WALLET_COLOR = '#2BB566';
const DOCTOR_COLOR = '#0E7490';

const EarningsChart: React.FC<{ data: DashboardData['earnings'] }> = ({ data }) => {
  const [filter, setFilter] = useState<EarningsFilter>('both');
  const [hover, setHover] = useState<number | null>(null);

  const rows = useMemo(
    () =>
      data.map((m) => ({
        ...m,
        parts: filter === 'both' ? [m.wallet, m.doctor] : filter === 'wallet' ? [m.wallet] : [m.doctor],
      })),
    [data, filter]
  );
  const amount = (parts: number[]) => parts.reduce((a, b) => a + b, 0);
  const total = rows.reduce((t, r) => t + amount(r.parts), 0);
  const current = rows[rows.length - 1];
  const hovered = hover !== null ? rows[hover] : null;
  const colors = filter === 'both' ? [WALLET_COLOR, DOCTOR_COLOR] : filter === 'wallet' ? [WALLET_COLOR] : [DOCTOR_COLOR];

  return (
    <Card className="xl:col-span-2">
      <Header
        icon={<IndianRupee className="w-[18px] h-[18px]" />}
        title="Earnings by Month"
        subtitle="VaidyaCure's income (as on the Earnings page) · last 12 months"
        wrap
        right={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="text-right">
              <p className="text-xl font-extrabold text-gray-900 leading-none">{rupees(total)}</p>
              <p className="text-[10.5px] text-gray-400 mt-1">in 12 months</p>
            </div>
            {current && (
              <div className="text-right">
                <p className="text-[14px] font-bold text-gray-800 leading-none">{rupees(amount(current.parts))}</p>
                <p className="text-[10.5px] text-gray-400 mt-1">{monthLabel(current.month, true)} so far</p>
              </div>
            )}
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as EarningsFilter)}
              className="text-[12px] font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-emerald-600 cursor-pointer"
              aria-label="Which earnings to show"
            >
              {FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        }
      />
      {total === 0 ? (
        <Empty text="No earnings in the last 12 months yet." />
      ) : (
        <>
          <HoverLine
            text={
              hovered
                ? `${monthLabel(hovered.month, true)}: ${rupees(amount(hovered.parts))}${
                    filter === 'both' ? ` (wallet ${rupees(hovered.wallet)} + doctor ${rupees(hovered.doctor)})` : ''
                  }`
                : null
            }
            fallback="Point at a month to see its amount."
            extra={
              filter === 'both' ? (
                <div className="flex items-center gap-3 text-[11px] text-gray-500 shrink-0">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: WALLET_COLOR }} /> Wallet
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: DOCTOR_COLOR }} /> Doctor consultation
                  </span>
                </div>
              ) : undefined
            }
          />
          <Bars
            values={rows.map((r) => r.parts)}
            colors={colors}
            labels={rows.map((r, i) => monthLabel(r.month, i === 0 || r.month.endsWith('-01')))}
            onHover={setHover}
          />
        </>
      )}
    </Card>
  );
};

/* -------------------------------------------------------------------------- */
/* LAYOUT                                                                     */
/* -------------------------------------------------------------------------- */
// On a desktop screen the two chart rows share the height left under the cards,
// so the dashboard fits on one screen
const GRID = 'grid grid-cols-1 xl:grid-cols-2 xl:grid-rows-2 gap-3 xl:flex-1 xl:min-h-0';

export default function DashboardCharts({ data }: { data: DashboardData | null }) {
  if (!data) {
    return (
      <div className={GRID}>
        {[0, 1, 2].map((i) => (
          <div key={i} className={`h-56 xl:h-auto rounded-2xl bg-white border border-[#E3ECE6] animate-pulse ${i === 2 ? 'xl:col-span-2' : ''}`} />
        ))}
      </div>
    );
  }
  return (
    <div className={GRID}>
      <AiCreditsChart data={data.aiCredits} since={data.trackingSince} />
      <AppUsageChart data={data.appUsage} since={data.trackingSince} />
      <EarningsChart data={data.earnings} />
    </div>
  );
}
