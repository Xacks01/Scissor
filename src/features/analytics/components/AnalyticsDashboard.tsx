import React from "react";
import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { Card } from "../../../components/ui/Card";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
  PieChart,
  Pie,
} from "recharts";

// Premium color palette for chart segments
const CHART_COLORS = [
  "#6366f1", // indigo
  "#a855f7", // purple
  "#ec4899", // pink
  "#14b8a6", // teal
  "#06b6d4", // cyan
  "#eab308", // yellow
];

interface AnalyticsDashboardProps {
  linkId?: string; // If undefined, show stats for all links
  dateRange?: string; // "all" | "today" | "7days" | "30days"
}

export const AnalyticsDashboard = ({ linkId, dateRange = "all" }: AnalyticsDashboardProps) => {
  const stats = useQuery(api.analytics.getStats, {
    linkId: linkId as any,
    dateRange,
  });

  if (stats === undefined) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-400 text-sm font-semibold animate-pulse">Loading live analytics...</p>
      </div>
    );
  }

  // Card stats config
  const metrics = [
    { label: "Total Clicks", value: stats.totalClicks, color: "text-indigo-400" },
    { label: "Unique Visitors", value: stats.uniqueClicks, color: "text-purple-400" },
    { label: "Clicks Today", value: stats.clicksToday, color: "text-teal-400" },
    { label: "This Week", value: stats.clicksThisWeek, color: "text-cyan-400" },
    { label: "This Month", value: stats.clicksThisMonth, color: "text-pink-400" },
  ];

  return (
    <div className="flex flex-col gap-8">
      {/* Real-time metrics grid */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {metrics.map((m, idx) => (
          <Card key={idx} className="border-slate-800 bg-slate-900/40 p-5 text-center flex flex-col justify-center">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              {m.label}
            </span>
            <span className={`text-2xl md:text-3xl font-extrabold mt-2 ${m.color}`}>
              {m.value.toLocaleString()}
            </span>
          </Card>
        ))}
      </div>

      {stats.totalClicks === 0 ? (
        <Card className="border-slate-800 bg-slate-900/30 p-12 text-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="1"
            stroke="currentColor"
            className="w-16 h-16 text-slate-600 mx-auto mb-4"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
          </svg>
          <h3 className="text-base font-bold text-slate-300">No Clicks Logged Yet</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Once visitors start clicking on your short links, real-time analytics data will populate here instantly.
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Clicks over time */}
          <Card className="border-slate-800 bg-slate-900/30">
            <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider mb-6">
              Clicks Over Time
            </h4>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.clicksOverTime}>
                  <defs>
                    <linearGradient id="colorClicks" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.5} />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "12px",
                      color: "#f8fafc",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="clicks"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#colorClicks)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Referrer Breakdown */}
            <Card className="border-slate-800 bg-slate-900/30">
              <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider mb-6">
                Referrer Domains
              </h4>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.referrers.slice(0, 5)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" opacity={0.4} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        borderRadius: "12px",
                      }}
                    />
                    <Bar dataKey="value" fill="#818cf8" radius={[4, 4, 0, 0]}>
                      {stats.referrers.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Geographic Distribution */}
            <Card className="border-slate-800 bg-slate-900/30">
              <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider mb-6">
                Geographic Distribution
              </h4>
              <div className="h-64 w-full flex items-center justify-between gap-4">
                <div className="flex-1 h-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.countries.slice(0, 5)}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={75}
                        paddingAngle={4}
                      >
                        {stats.countries.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          borderRadius: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-col gap-2.5 max-w-[160px] w-full text-xs">
                  {stats.countries.slice(0, 5).map((c, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                      ></div>
                      <span className="text-slate-300 font-medium truncate flex-1">{c.name}</span>
                      <span className="text-slate-500 font-semibold">{c.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Device breakdown */}
            <Card className="border-slate-800 bg-slate-900/30">
              <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider mb-6">
                Devices
              </h4>
              <div className="h-56 w-full flex flex-col justify-center items-center gap-4">
                <div className="h-32 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.devices}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={60}
                        paddingAngle={3}
                      >
                        {stats.devices.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          borderRadius: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-center gap-4 text-[10px] w-full flex-wrap">
                  {stats.devices.map((d, index) => (
                    <div key={index} className="flex items-center gap-1.5">
                      <div
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                      ></div>
                      <span className="text-slate-300 capitalize font-medium">{d.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* Browser breakdown */}
            <Card className="border-slate-800 bg-slate-900/30">
              <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider mb-6">
                Browsers
              </h4>
              <div className="h-56 w-full flex flex-col justify-center items-center gap-4">
                <div className="h-32 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.browsers.slice(0, 4)}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={60}
                        paddingAngle={3}
                      >
                        {stats.browsers.slice(0, 4).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[(index + 1) % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          borderRadius: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-center gap-4 text-[10px] w-full flex-wrap">
                  {stats.browsers.slice(0, 4).map((b, index) => (
                    <div key={index} className="flex items-center gap-1.5">
                      <div
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[(index + 1) % CHART_COLORS.length] }}
                      ></div>
                      <span className="text-slate-300 font-medium">{b.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>

            {/* OS breakdown */}
            <Card className="border-slate-800 bg-slate-900/30">
              <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider mb-6">
                Operating Systems
              </h4>
              <div className="h-56 w-full flex flex-col justify-center items-center gap-4">
                <div className="h-32 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.operatingSystems.slice(0, 4)}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={60}
                        paddingAngle={3}
                      >
                        {stats.operatingSystems.slice(0, 4).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={CHART_COLORS[(index + 2) % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          borderColor: "#334155",
                          borderRadius: "12px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-center gap-4 text-[10px] w-full flex-wrap">
                  {stats.operatingSystems.slice(0, 4).map((o, index) => (
                    <div key={index} className="flex items-center gap-1.5">
                      <div
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[(index + 2) % CHART_COLORS.length] }}
                      ></div>
                      <span className="text-slate-300 font-medium">{o.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};
