import React, { useCallback, useEffect, useState } from 'react';
import { Bot, Building2, PhoneCall, TrendingUp } from 'lucide-react';
import { adminApi, type DashboardSummary } from '../api/admin';
import { useAuth } from '../context/AuthContext';

export const DashboardPage: React.FC = () => {
  const { admin, hasPermission } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    if (!hasPermission('dashboard.view')) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await adminApi.getDashboard({
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      });
      setSummary(res.data);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, hasPermission]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (!hasPermission('dashboard.view')) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Welcome, {admin?.name}</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Signed in with role <strong>{admin?.role?.label}</strong>. Use the sidebar to manage Organizations, AI Agents, and Campaigns.
        </p>
      </div>
    );
  }

  const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthMap = new Map<number, { revenue: number; cost: number; profit: number }>();
  for (const item of summary?.monthly_series ?? []) {
    const parts = item.month.split('-');
    const mIdx = Number(parts[1]) - 1;
    if (mIdx >= 0 && mIdx < 12) {
      const prev = monthMap.get(mIdx) ?? { revenue: 0, cost: 0, profit: 0 };
      monthMap.set(mIdx, {
        revenue: prev.revenue + Number(item.revenue),
        cost: prev.cost + Number(item.cost),
        profit: prev.profit + Number(item.profit),
      });
    }
  }

  const chartData = monthLabels.map((label, idx) => {
    const vals = monthMap.get(idx) ?? { revenue: 0, cost: 0, profit: 0 };
    return {
      month: label,
      Revenue: vals.revenue,
      Cost: vals.cost,
      Profit: vals.profit,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Analytics Dashboard</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time database metrics across organizations, AI agents, and call financials.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {loading || !summary ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading analytics...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                <span>Organizations</span>
                <Building2 className="h-4 w-4 text-indigo-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {summary.active_organizations} <span className="text-sm font-normal text-slate-400">active</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">{summary.inactive_organizations} inactive</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                <span>Active AI Agents</span>
                <Bot className="h-4 w-4 text-cyan-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{summary.active_agents}</p>
              <p className="mt-1 text-xs text-slate-500">Across all organizations</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                <span>Total Calls</span>
                <PhoneCall className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{summary.total_calls.toLocaleString()}</p>
              <p className="mt-1 text-xs text-slate-500">Revenue: ${Number(summary.total_revenue).toFixed(2)}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
                <span>Net Profit</span>
                <TrendingUp className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                ${Number(summary.total_profit).toFixed(2)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Cost: ${Number(summary.total_cost).toFixed(2)}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">Monthly Revenue & Profit</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Smooth trend across Jan – Dec from call_transactions</p>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  <span className="h-2 w-2 rounded-full bg-indigo-500" />
                  Revenue
                </span>
                <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Profit
                </span>
              </div>
            </div>

            {(() => {
              const width = 840;
              const height = 250;
              const padX = 52;
              const padY = 20;
              const plotW = width - padX * 2;
              const plotH = height - padY * 2;
              const minVal = Math.min(0, ...chartData.flatMap((d) => [d.Revenue, d.Profit]));
              const maxVal = Math.max(1, ...chartData.flatMap((d) => [d.Revenue, d.Profit])) * 1.15;
              const span = Math.max(1, maxVal - minVal);

              const getX = (idx: number) => padX + (idx / (chartData.length - 1)) * plotW;
              const getY = (val: number) => padY + ((maxVal - val) / span) * plotH;

              const buildSmoothPath = (pts: Array<{ x: number; y: number }>) => {
                if (pts.length === 0) return '';
                let d = `M ${pts[0].x} ${pts[0].y}`;
                for (let i = 0; i < pts.length - 1; i++) {
                  const p0 = pts[i];
                  const p1 = pts[i + 1];
                  const cx = (p0.x + p1.x) / 2;
                  d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
                }
                return d;
              };

              const revPts = chartData.map((d, i) => ({ x: getX(i), y: getY(d.Revenue) }));
              const profPts = chartData.map((d, i) => ({ x: getX(i), y: getY(d.Profit) }));
              const revLine = buildSmoothPath(revPts);
              const profLine = buildSmoothPath(profPts);
              const baseY = getY(0);
              const revArea = `${revLine} L ${revPts[revPts.length - 1].x} ${baseY} L ${revPts[0].x} ${baseY} Z`;
              const profArea = `${profLine} L ${profPts[profPts.length - 1].x} ${baseY} L ${profPts[0].x} ${baseY} Z`;

              const gridSteps = [0, 0.25, 0.5, 0.75, 1];
              const hovered = hoveredIdx !== null ? chartData[hoveredIdx] : null;

              return (
                <div className="relative w-full overflow-x-auto">
                  {hovered && hoveredIdx !== null && (
                    <div className="mb-2 flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/80">
                      <span className="font-bold text-slate-900 dark:text-white">{hovered.month}</span>
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">
                        Revenue: ${hovered.Revenue.toFixed(4)}
                      </span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">
                        Profit: ${hovered.Profit.toFixed(4)}
                      </span>
                      <span className="font-mono text-slate-500">
                        Cost: ${hovered.Cost.toFixed(4)}
                      </span>
                    </div>
                  )}

                  <svg
                    viewBox={`0 0 ${width} ${height + 28}`}
                    className="h-72 w-full min-w-[600px]"
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366f1" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                      </linearGradient>
                      <linearGradient id="profGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {gridSteps.map((step) => {
                      const y = padY + step * plotH;
                      const labelVal = maxVal - step * span;
                      return (
                        <g key={step}>
                          <line
                            x1={padX}
                            y1={y}
                            x2={width - padX}
                            y2={y}
                            stroke="currentColor"
                            className="text-slate-200 dark:text-slate-800"
                            strokeDasharray="4 4"
                          />
                          <text
                            x={padX - 10}
                            y={y + 4}
                            textAnchor="end"
                            className="fill-slate-400 text-[11px] font-mono"
                          >
                            ${labelVal.toFixed(2)}
                          </text>
                        </g>
                      );
                    })}

                    <path d={revArea} fill="url(#revGrad)" />
                    <path d={profArea} fill="url(#profGrad)" />

                    <path d={revLine} fill="none" stroke="#6366f1" strokeWidth="2.75" strokeLinecap="round" />
                    <path d={profLine} fill="none" stroke="#10b981" strokeWidth="2.75" strokeLinecap="round" />

                    {hoveredIdx !== null && (
                      <line
                        x1={getX(hoveredIdx)}
                        y1={padY}
                        x2={getX(hoveredIdx)}
                        y2={padY + plotH}
                        stroke="currentColor"
                        className="text-slate-300 dark:text-slate-700"
                        strokeDasharray="3 3"
                      />
                    )}

                    {chartData.map((d, i) => {
                      const x = getX(i);
                      const yRev = getY(d.Revenue);
                      const yProf = getY(d.Profit);
                      const isActive = hoveredIdx === i;
                      return (
                        <g key={d.month} onMouseEnter={() => setHoveredIdx(i)} className="cursor-pointer">
                          <rect x={x - 24} y={padY} width="48" height={plotH + 24} fill="transparent" />
                          <circle
                            cx={x}
                            cy={yRev}
                            r={isActive ? 5.5 : 3.5}
                            fill="#6366f1"
                            stroke="#ffffff"
                            strokeWidth="1.5"
                          />
                          <circle
                            cx={x}
                            cy={yProf}
                            r={isActive ? 5.5 : 3.5}
                            fill="#10b981"
                            stroke="#ffffff"
                            strokeWidth="1.5"
                          />
                          <text
                            x={x}
                            y={height + 16}
                            textAnchor="middle"
                            className={`text-[11px] font-medium ${
                              isActive
                                ? 'fill-indigo-600 dark:fill-indigo-400 font-bold'
                                : 'fill-slate-500 dark:fill-slate-400'
                            }`}
                          >
                            {d.month}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              );
            })()}
          </div>
        </>
      )}
    </div>
  );
};
