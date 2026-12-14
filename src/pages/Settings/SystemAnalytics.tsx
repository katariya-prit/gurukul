import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { useTheme } from "../../components/theme/ThemeContext";
import { systemService, type SystemMetricsData } from "../../services/systemService";
import {
  LuCpu,
  LuServer,
  LuDatabase,
  LuHardDrive,
  LuClock,
  LuRefreshCw,
  LuShieldCheck,
  LuZap,
  LuPlay,
  LuGauge,
  LuRadio,
} from "react-icons/lu";
import {
  FiCheckCircle,
  FiAlertTriangle,
  FiXCircle,
  FiLayers,
  FiTerminal,
} from "react-icons/fi";
import { toast } from "sonner";

interface CircularGaugeProps {
  percentage: number;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
  theme: boolean;
  type: "usage" | "health";
  size?: number;
}

function CircularGauge({
  percentage,
  label,
  sublabel,
  icon,
  theme,
  type,
  size = 140,
}: CircularGaugeProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const getColorClasses = () => {
    if (type === "health") {
      if (clamped >= 80) {
        return {
          stroke: "stroke-emerald-500",
          text: "text-emerald-500",
        };
      }
      if (clamped >= 50) {
        return {
          stroke: "stroke-amber-500",
          text: "text-amber-500",
        };
      }
      return {
        stroke: "stroke-red-500",
        text: "text-red-500",
      };
    }

    if (clamped < 60) {
      return {
        stroke: theme ? "stroke-blue-500" : "stroke-[#9b001c]",
        text: theme ? "text-blue-400" : "text-[#9b001c]",
      };
    }
    if (clamped < 80) {
      return {
        stroke: "stroke-amber-500",
        text: "text-amber-500",
      };
    }
    return {
      stroke: "stroke-red-500",
      text: "text-red-500",
    };
  };

  const colors = getColorClasses();

  return (
    <div
      className={`relative flex flex-col items-center justify-between p-4 rounded-2xl border transition-all duration-300 ${
        theme
          ? "bg-slate-900/60 border-slate-800 shadow-lg shadow-black/20 hover:border-slate-700"
          : "bg-white border-slate-200/80 shadow-md shadow-slate-100 hover:border-slate-300"
      }`}
    >
      <div className="w-full flex items-center justify-between mb-2">
        <span
          className={`flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${
            theme ? "text-slate-400" : "text-slate-500"
          }`}
        >
          <span className={colors.text}>{icon}</span>
          {label}
        </span>
        <span
          className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
            theme
              ? "bg-slate-800 text-slate-300 border border-slate-700"
              : "bg-slate-100 text-slate-600 border border-slate-200"
          }`}
        >
          {sublabel}
        </span>
      </div>

      <div className="relative flex items-center justify-center my-2">
        <svg
          width={size}
          height={size}
          className="transform -rotate-90 drop-shadow-sm"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            className={theme ? "text-slate-800/80" : "text-slate-100"}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className={`${colors.stroke} transition-all duration-700 ease-out`}
          />
        </svg>

        <div className="absolute flex flex-col items-center justify-center text-center">
          <span className={`text-2xl font-extrabold tracking-tight ${colors.text}`}>
            {clamped}%
          </span>
          <span
            className={`text-[9px] font-semibold uppercase tracking-wider mt-0.5 ${
              theme ? "text-slate-400" : "text-slate-400"
            }`}
          >
            {clamped > 80 ? "Heavy" : clamped > 50 ? "Moderate" : "Light"}
          </span>
        </div>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

function formatSeconds(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${hours}h`);
  if (minutes > 0 || hours > 0 || days > 0) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);

  return parts.join(" ");
}

export default function SystemAnalytics() {
  const { theme } = useTheme();
  const [metrics, setMetrics] = useState<SystemMetricsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [refreshIntervalSec, setRefreshIntervalSec] = useState<number>(3);
  const [isSimulatingLoad, setIsSimulatingLoad] = useState<boolean>(false);
  const [simulateDurationSec, setSimulateDurationSec] = useState<number>(3);
  const [history, setHistory] = useState<
    Array<{ time: string; serverLoad: number; cpu: number; ram: number }>
  >([]);

  const intervalTimerRef = useRef<NodeJS.Timeout | null>(null);

  const fetchMetrics = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await systemService.getMetrics();
        if (res.success && res.data) {
          setMetrics(res.data);
          const nowStr = new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          });
          setHistory((prev) => {
            const next = [
              ...prev,
              {
                time: nowStr,
                serverLoad: res.data.serverLoad.serverLoadPercentage,
                cpu: res.data.cpu.usagePercent,
                ram: res.data.memory.usagePercent,
              },
            ];
            return next.slice(-15);
          });
        }
      } catch {
        if (isManual) {
          toast.error("Failed to refresh server load metrics");
        }
      } finally {
        setLoading(false);
        if (isManual) setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchMetrics(false);
  }, [fetchMetrics]);

  useEffect(() => {
    if (!autoRefresh) {
      if (intervalTimerRef.current) clearInterval(intervalTimerRef.current);
      return;
    }

    intervalTimerRef.current = setInterval(() => {
      fetchMetrics(false);
    }, refreshIntervalSec * 1000);

    return () => {
      if (intervalTimerRef.current) clearInterval(intervalTimerRef.current);
    };
  }, [autoRefresh, refreshIntervalSec, fetchMetrics]);

  const handleSimulateLoad = async () => {
    if (isSimulatingLoad) return;
    setIsSimulatingLoad(true);
    toast.info(`Generating ${simulateDurationSec}s server workload burst...`);

    try {
      const res = await systemService.simulateLoad(simulateDurationSec);
      if (res.success) {
        toast.success(`Server load test completed (${res.data.iterations.toLocaleString()} operations)`);
        await fetchMetrics(false);
      }
    } catch {
      toast.error("Server load stress test failed");
    } finally {
      setIsSimulatingLoad(false);
    }
  };

  if (loading && !metrics) {
    return (
      <div className="w-full min-h-[60vh] flex flex-col items-center justify-center gap-3">
        <LuRefreshCw
          className={`text-3xl animate-spin ${
            theme ? "text-blue-400" : "text-[#9b001c]"
          }`}
        />
        <p className={`text-sm ${theme ? "text-slate-400" : "text-slate-600"}`}>
          Gathering live server load and performance diagnostics...
        </p>
      </div>
    );
  }

  if (!metrics) {
    return (
      <div
        className={`w-full p-8 rounded-2xl border text-center ${
          theme ? "bg-slate-900 border-slate-800 text-slate-300" : "bg-white border-slate-200 text-slate-700"
        }`}
      >
        <FiAlertTriangle className="text-3xl text-amber-500 mx-auto mb-3" />
        <h3 className="text-base font-semibold">Metrics Unavailable</h3>
        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
          Could not communicate with the backend metrics agent. Please ensure the server is running.
        </p>
        <button
          onClick={() => fetchMetrics(true)}
          className={`mt-4 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            theme ? "bg-blue-600 text-white hover:bg-blue-500" : "bg-[#9b001c] text-white hover:bg-red-800"
          }`}
        >
          Try Again
        </button>
      </div>
    );
  }

  const loadPercent = metrics.serverLoad.serverLoadPercentage;
  const loadLevel = metrics.serverLoad.loadLevel;

  const getLoadBadgeColor = () => {
    switch (loadLevel) {
      case "IDLE":
        return "bg-emerald-500/10 text-emerald-500 border-emerald-500/20";
      case "OPTIMAL":
        return theme ? "bg-blue-500/10 text-blue-400 border-blue-500/20" : "bg-blue-50 text-blue-700 border-blue-200";
      case "MODERATE":
        return "bg-amber-500/10 text-amber-500 border-amber-500/20";
      case "HIGH":
        return "bg-orange-500/10 text-orange-500 border-orange-500/20";
      case "CRITICAL":
        return "bg-red-500/15 text-red-500 border-red-500/30 animate-pulse";
    }
  };

  return (
    <div className="w-full space-y-6 pb-12">
      <div
        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border ${
          theme
            ? "bg-slate-900/70 border-slate-800 backdrop-blur-md"
            : "bg-white border-slate-200 shadow-sm"
        }`}
      >
        <div>
          <div className="flex items-center gap-3">
            <div
              className={`p-2.5 rounded-xl ${
                theme
                  ? "bg-blue-500/10 text-blue-400 border border-blue-500/20"
                  : "bg-red-50 text-[#9b001c] border border-red-100"
              }`}
            >
              <LuGauge className="text-2xl" />
            </div>
            <div>
              <h1
                className={`text-xl font-bold tracking-tight ${
                  theme ? "text-white" : "text-slate-900"
                }`}
              >
                Server Load & Real-Time Analytics
              </h1>
              <p className={`text-xs ${theme ? "text-slate-400" : "text-slate-500"}`}>
                Live server traffic, in-flight load, event loop latency, and performance diagnostics
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs ${
              theme
                ? "bg-slate-800/80 border-slate-700 text-slate-300"
                : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                autoRefresh ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
              }`}
            />
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded accent-blue-600"
              />
              Auto-refresh
            </label>
            {autoRefresh && (
              <select
                value={refreshIntervalSec}
                onChange={(e) => setRefreshIntervalSec(Number(e.target.value))}
                className={`text-xs font-semibold bg-transparent border-0 outline-none cursor-pointer ${
                  theme ? "text-blue-400" : "text-[#9b001c]"
                }`}
              >
                <option value={1} className={theme ? "bg-slate-900 text-white" : "bg-white text-slate-900"}>
                  1s
                </option>
                <option value={2} className={theme ? "bg-slate-900 text-white" : "bg-white text-slate-900"}>
                  2s
                </option>
                <option value={3} className={theme ? "bg-slate-900 text-white" : "bg-white text-slate-900"}>
                  3s
                </option>
                <option value={5} className={theme ? "bg-slate-900 text-white" : "bg-white text-slate-900"}>
                  5s
                </option>
              </select>
            )}
          </div>

          <button
            onClick={() => fetchMetrics(true)}
            disabled={refreshing}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
              theme
                ? "bg-blue-600 text-white hover:bg-blue-500 active:scale-95 shadow-md shadow-blue-900/30"
                : "bg-[#9b001c] text-white hover:bg-red-800 active:scale-95 shadow-md shadow-red-900/20"
            }`}
          >
            <LuRefreshCw className={`text-sm ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      <div
        className={`p-6 rounded-2xl border transition-all ${
          theme
            ? "bg-linear-to-br from-slate-900/90 via-slate-900/60 to-slate-950 border-slate-800 shadow-xl"
            : "bg-linear-to-br from-white via-slate-50/50 to-slate-100/60 border-slate-200 shadow-lg shadow-slate-100"
        }`}
      >
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <div className="relative flex items-center justify-center">
              <svg width={150} height={150} className="transform -rotate-90 drop-shadow-md">
                <circle
                  cx={75}
                  cy={75}
                  r={60}
                  stroke="currentColor"
                  strokeWidth={13}
                  fill="transparent"
                  className={theme ? "text-slate-800/80" : "text-slate-200"}
                />
                <circle
                  cx={75}
                  cy={75}
                  r={60}
                  stroke="currentColor"
                  strokeWidth={13}
                  fill="transparent"
                  strokeDasharray={2 * Math.PI * 60}
                  strokeDashoffset={2 * Math.PI * 60 * (1 - loadPercent / 100)}
                  strokeLinecap="round"
                  className={`transition-all duration-700 ease-out ${
                    loadPercent > 85
                      ? "stroke-red-500"
                      : loadPercent > 65
                      ? "stroke-amber-500"
                      : theme
                      ? "stroke-blue-500"
                      : "stroke-[#9b001c]"
                  }`}
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center">
                <span
                  className={`text-3xl font-extrabold tracking-tight ${
                    loadPercent > 85
                      ? "text-red-500"
                      : loadPercent > 65
                      ? "text-amber-500"
                      : theme
                      ? "text-blue-400"
                      : "text-[#9b001c]"
                  }`}
                >
                  {loadPercent}%
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Current Load
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border tracking-wide uppercase ${getLoadBadgeColor()}`}
                >
                  {loadLevel} Load
                </span>
                <span
                  className={`text-xs font-mono font-semibold ${
                    theme ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  {metrics.serverLoad.activeRequests} in-flight request(s)
                </span>
              </div>
              <h2
                className={`text-lg font-bold tracking-tight ${
                  theme ? "text-white" : "text-slate-800"
                }`}
              >
                Server Workload Index
              </h2>
              <p
                className={`text-xs max-w-md ${
                  theme ? "text-slate-400" : "text-slate-600"
                }`}
              >
                Computed from real-time CPU saturation, event loop latency ({metrics.serverLoad.eventLoopLagMs}ms),
                active connections, and memory allocation pressure.
              </p>
            </div>
          </div>

          <div
            className={`p-4 rounded-xl border flex flex-col gap-2 min-w-[240px] ${
              theme ? "bg-slate-800/40 border-slate-700/60" : "bg-white border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-700/40">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Stress Load Tester</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400">
                Backend Worker
              </span>
            </div>

            <div className="flex items-center gap-2 my-1">
              <label className={`text-xs ${theme ? "text-slate-300" : "text-slate-700"}`}>Duration:</label>
              <select
                value={simulateDurationSec}
                onChange={(e) => setSimulateDurationSec(Number(e.target.value))}
                disabled={isSimulatingLoad}
                className={`text-xs font-semibold px-2 py-1 rounded-lg border outline-none cursor-pointer ${
                  theme
                    ? "bg-slate-900 border-slate-700 text-white"
                    : "bg-slate-50 border-slate-300 text-slate-800"
                }`}
              >
                <option value={1}>1 Second Burst</option>
                <option value={2}>2 Seconds</option>
                <option value={3}>3 Seconds</option>
                <option value={5}>5 Seconds Stress</option>
              </select>
            </div>

            <button
              onClick={handleSimulateLoad}
              disabled={isSimulatingLoad}
              className={`w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 shadow-md ${
                isSimulatingLoad
                  ? "bg-amber-600 text-white animate-pulse"
                  : theme
                  ? "bg-blue-600 text-white hover:bg-blue-500 shadow-blue-900/30"
                  : "bg-[#9b001c] text-white hover:bg-red-800 shadow-red-900/20"
              }`}
            >
              {isSimulatingLoad ? (
                <>
                  <LuRefreshCw className="animate-spin text-sm" />
                  Generating Server Load...
                </>
              ) : (
                <>
                  <LuPlay className="text-sm" />
                  Simulate Server Load
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-200/80 dark:border-slate-800">
          <div
            className={`p-3 rounded-xl border text-center ${
              theme ? "bg-slate-800/30 border-slate-800" : "bg-slate-50/70 border-slate-200/80"
            }`}
          >
            <span className={`block text-[11px] ${theme ? "text-slate-400" : "text-slate-500"}`}>
              Requests / Sec (RPS)
            </span>
            <span
              className={`text-base font-extrabold mt-0.5 block ${
                theme ? "text-blue-400" : "text-[#9b001c]"
              }`}
            >
              {metrics.serverLoad.requestsPerSecond} /s
            </span>
          </div>

          <div
            className={`p-3 rounded-xl border text-center ${
              theme ? "bg-slate-800/30 border-slate-800" : "bg-slate-50/70 border-slate-200/80"
            }`}
          >
            <span className={`block text-[11px] ${theme ? "text-slate-400" : "text-slate-500"}`}>
              Avg Response Time
            </span>
            <span
              className={`text-base font-extrabold mt-0.5 block ${
                metrics.serverLoad.avgResponseTimeMs < 50
                  ? "text-emerald-500"
                  : metrics.serverLoad.avgResponseTimeMs < 200
                  ? "text-amber-500"
                  : "text-red-500"
              }`}
            >
              {metrics.serverLoad.avgResponseTimeMs} ms
            </span>
          </div>

          <div
            className={`p-3 rounded-xl border text-center ${
              theme ? "bg-slate-800/30 border-slate-800" : "bg-slate-50/70 border-slate-200/80"
            }`}
          >
            <span className={`block text-[11px] ${theme ? "text-slate-400" : "text-slate-500"}`}>
              Event Loop Delay
            </span>
            <span
              className={`text-base font-extrabold mt-0.5 block ${
                metrics.serverLoad.eventLoopLagMs < 10
                  ? "text-emerald-500"
                  : metrics.serverLoad.eventLoopLagMs < 30
                  ? "text-amber-500"
                  : "text-red-500"
              }`}
            >
              {metrics.serverLoad.eventLoopLagMs} ms
            </span>
          </div>

          <div
            className={`p-3 rounded-xl border text-center ${
              theme ? "bg-slate-800/30 border-slate-800" : "bg-slate-50/70 border-slate-200/80"
            }`}
          >
            <span className={`block text-[11px] ${theme ? "text-slate-400" : "text-slate-500"}`}>
              Peak Concurrency
            </span>
            <span
              className={`text-base font-extrabold mt-0.5 block ${
                theme ? "text-slate-200" : "text-slate-800"
              }`}
            >
              {metrics.serverLoad.peakConcurrentRequests} concurrent
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <CircularGauge
          percentage={metrics.cpu.usagePercent}
          label="CPU Load"
          sublabel={`${metrics.cpu.cores} Cores`}
          icon={<LuCpu className="text-sm" />}
          theme={theme}
          type="usage"
        />

        <CircularGauge
          percentage={metrics.memory.usagePercent}
          label="System RAM"
          sublabel={`${formatBytes(metrics.memory.usedBytes)} / ${formatBytes(metrics.memory.totalBytes)}`}
          icon={<LuHardDrive className="text-sm" />}
          theme={theme}
          type="usage"
        />

        <CircularGauge
          percentage={metrics.memory.heapUsagePercent}
          label="Node Heap"
          sublabel={`${formatBytes(metrics.memory.heapUsedBytes)} / ${formatBytes(metrics.memory.heapTotalBytes)}`}
          icon={<FiLayers className="text-sm" />}
          theme={theme}
          type="usage"
        />

        <CircularGauge
          percentage={metrics.healthScore}
          label="System Health"
          sublabel={`DB ${metrics.database.latencyMs >= 0 ? `${metrics.database.latencyMs}ms` : "Down"}`}
          icon={<LuShieldCheck className="text-sm" />}
          theme={theme}
          type="health"
        />
      </div>

      <div
        className={`p-5 rounded-2xl border ${
          theme ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200 shadow-sm"
        }`}
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/80 dark:border-slate-800">
          <span
            className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
              theme ? "text-slate-300" : "text-slate-700"
            }`}
          >
            <FiTerminal className={theme ? "text-blue-400" : "text-[#9b001c]"} />
            Real-Time Server Load Diagnostic Analysis
          </span>
          <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-500">
            <LuRadio className="text-xs animate-pulse" /> Live Telemetry
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {metrics.serverLoad.bottlenecks.map((item, index) => (
            <div
              key={index}
              className={`flex items-start gap-3 p-3 rounded-xl border ${
                theme ? "bg-slate-800/40 border-slate-700/60" : "bg-slate-50 border-slate-200"
              }`}
            >
              <FiCheckCircle className="text-emerald-500 text-sm mt-0.5 shrink-0" />
              <span className={`text-xs font-medium leading-relaxed ${theme ? "text-slate-200" : "text-slate-700"}`}>
                {item}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div
          className={`p-5 rounded-2xl border ${
            theme ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200 shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/80 dark:border-slate-800">
            <span
              className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
                theme ? "text-slate-300" : "text-slate-700"
              }`}
            >
              <LuCpu className={theme ? "text-blue-400" : "text-[#9b001c]"} />
              CPU & Workload Details
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                theme ? "bg-slate-800 text-blue-300" : "bg-red-50 text-[#9b001c]"
              }`}
            >
              {metrics.cpu.speedMhz ? `${metrics.cpu.speedMhz} MHz` : "Dynamic"}
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Processor Model</span>
              <span className={`font-semibold text-right max-w-[180px] truncate ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {metrics.cpu.model}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Logical CPU Cores</span>
              <span className={`font-semibold ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {metrics.cpu.cores} Cores
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Current CPU Usage</span>
              <span className={`font-bold ${theme ? "text-blue-400" : "text-[#9b001c]"}`}>
                {metrics.cpu.usagePercent}%
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/80">
              <span className={`block mb-1.5 text-[11px] font-semibold ${theme ? "text-slate-400" : "text-slate-500"}`}>
                Load Averages (1m, 5m, 15m)
              </span>
              <div className="grid grid-cols-3 gap-2">
                {metrics.cpu.loadAverage.map((avg, i) => (
                  <div
                    key={i}
                    className={`p-2 rounded-xl text-center border ${
                      theme
                        ? "bg-slate-800/50 border-slate-700/60 text-slate-200"
                        : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <span className="block text-[10px] text-slate-400">
                      {i === 0 ? "1 min" : i === 1 ? "5 min" : "15 min"}
                    </span>
                    <span className="text-xs font-bold">{avg}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl border ${
            theme ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200 shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/80 dark:border-slate-800">
            <span
              className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
                theme ? "text-slate-300" : "text-slate-700"
              }`}
            >
              <LuHardDrive className={theme ? "text-blue-400" : "text-[#9b001c]"} />
              Memory Allocation Breakdown
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                theme ? "bg-slate-800 text-slate-300" : "bg-slate-100 text-slate-700"
              }`}
            >
              Total {formatBytes(metrics.memory.totalBytes)}
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Used System RAM</span>
              <span className={`font-semibold ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {formatBytes(metrics.memory.usedBytes)} ({metrics.memory.usagePercent}%)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Free Available RAM</span>
              <span className="font-semibold text-emerald-500">
                {formatBytes(metrics.memory.freeBytes)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Node.js Resident Set (RSS)</span>
              <span className={`font-semibold ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {formatBytes(metrics.memory.rssBytes)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Node.js Heap Used</span>
              <span className={`font-semibold ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {formatBytes(metrics.memory.heapUsedBytes)} of {formatBytes(metrics.memory.heapTotalBytes)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>External C++ Buffers</span>
              <span className={`font-semibold ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {formatBytes(metrics.memory.externalBytes)}
              </span>
            </div>
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl border ${
            theme ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200 shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/80 dark:border-slate-800">
            <span
              className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
                theme ? "text-slate-300" : "text-slate-700"
              }`}
            >
              <LuServer className={theme ? "text-blue-400" : "text-[#9b001c]"} />
              Host & Runtime Environment
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                theme ? "bg-slate-800 text-blue-300" : "bg-red-50 text-[#9b001c]"
              }`}
            >
              PID {metrics.system.pid}
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Host Machine</span>
              <span className={`font-semibold ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {metrics.system.hostname}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Platform & Architecture</span>
              <span className={`font-semibold ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {metrics.system.platform} ({metrics.system.arch})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Total Cumulative Requests</span>
              <span className={`font-semibold ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {metrics.serverLoad.totalRequests.toLocaleString()} requests
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Node.js Engine</span>
              <span className={`font-semibold ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {metrics.system.nodeVersion}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Server Uptime</span>
              <span className={`font-semibold flex items-center gap-1 ${theme ? "text-emerald-400" : "text-emerald-600"}`}>
                <LuClock className="text-xs" />
                {formatSeconds(metrics.system.uptimeSeconds)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className={theme ? "text-slate-400" : "text-slate-500"}>Process Uptime</span>
              <span className={`font-semibold ${theme ? "text-slate-200" : "text-slate-800"}`}>
                {formatSeconds(metrics.system.nodeUptimeSeconds)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div
        className={`p-5 rounded-2xl border ${
          theme ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200 shadow-sm"
        }`}
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/80 dark:border-slate-800">
          <span
            className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
              theme ? "text-slate-300" : "text-slate-700"
            }`}
          >
            <LuDatabase className={theme ? "text-blue-400" : "text-[#9b001c]"} />
            Database & Connectivity Health
          </span>
          <div className="flex items-center gap-2">
            {metrics.database.status === "healthy" ? (
              <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                <FiCheckCircle className="text-xs" /> Connected
              </span>
            ) : metrics.database.status === "degraded" ? (
              <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <FiAlertTriangle className="text-xs" /> Degraded
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-red-500/10 text-red-500 border border-red-500/20">
                <FiXCircle className="text-xs" /> Down
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            className={`p-3.5 rounded-xl border ${
              theme ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200/80"
            }`}
          >
            <span className={`block text-xs ${theme ? "text-slate-400" : "text-slate-500"}`}>
              Database Roundtrip Latency
            </span>
            <span
              className={`text-lg font-extrabold mt-1 block ${
                metrics.database.latencyMs >= 0 && metrics.database.latencyMs < 100
                  ? "text-emerald-500"
                  : metrics.database.latencyMs < 300
                  ? "text-amber-500"
                  : "text-red-500"
              }`}
            >
              {metrics.database.latencyMs >= 0 ? `${metrics.database.latencyMs} ms` : "Unreachable"}
            </span>
          </div>

          <div
            className={`p-3.5 rounded-xl border ${
              theme ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200/80"
            }`}
          >
            <span className={`block text-xs ${theme ? "text-slate-400" : "text-slate-500"}`}>
              Database Provider
            </span>
            <span
              className={`text-lg font-extrabold mt-1 block ${
                theme ? "text-slate-200" : "text-slate-800"
              }`}
            >
              PostgreSQL (Lucid ORM)
            </span>
          </div>

          <div
            className={`p-3.5 rounded-xl border ${
              theme ? "bg-slate-800/40 border-slate-800" : "bg-slate-50 border-slate-200/80"
            }`}
          >
            <span className={`block text-xs ${theme ? "text-slate-400" : "text-slate-500"}`}>
              Telemetry Timestamp
            </span>
            <span
              className={`text-xs font-mono font-semibold mt-2 block truncate ${
                theme ? "text-slate-300" : "text-slate-700"
              }`}
            >
              {new Date(metrics.timestamp).toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {history.length > 1 && (
        <div
          className={`p-5 rounded-2xl border ${
            theme ? "bg-slate-900/60 border-slate-800" : "bg-white border-slate-200 shadow-sm"
          }`}
        >
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/80 dark:border-slate-800">
            <span
              className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
                theme ? "text-slate-300" : "text-slate-700"
              }`}
            >
              <LuZap className={theme ? "text-blue-400" : "text-[#9b001c]"} />
              Live Server Load & Resource Trend ({history.length} samples)
            </span>
            <div className="flex items-center gap-4 text-[11px] font-semibold">
              <span className="flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${theme ? "bg-blue-500" : "bg-[#9b001c]"}`} />
                Server Load
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                RAM
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                CPU
              </span>
            </div>
          </div>

          <div className="h-32 flex items-end gap-2 pt-4 px-2">
            {history.map((h, i) => (
              <div key={i} className="flex-1 flex items-end justify-center gap-1 h-full">
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(4, h.serverLoad)}%` }}
                  transition={{ duration: 0.3 }}
                  title={`Server Load: ${h.serverLoad}% at ${h.time}`}
                  className={`w-full max-w-[12px] rounded-t-sm transition-all ${
                    theme ? "bg-blue-500 hover:bg-blue-400" : "bg-[#9b001c] hover:bg-red-700"
                  }`}
                />
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(4, h.ram)}%` }}
                  transition={{ duration: 0.3 }}
                  title={`RAM: ${h.ram}% at ${h.time}`}
                  className="w-full max-w-[12px] rounded-t-sm bg-emerald-500/80 hover:bg-emerald-400 transition-all"
                />
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(4, h.cpu)}%` }}
                  transition={{ duration: 0.3 }}
                  title={`CPU: ${h.cpu}% at ${h.time}`}
                  className="w-full max-w-[12px] rounded-t-sm bg-amber-500/80 hover:bg-amber-400 transition-all"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between items-center text-[10px] text-slate-400 mt-2 px-1 font-mono">
            <span>{history[0]?.time}</span>
            <span>{history[history.length - 1]?.time}</span>
          </div>
        </div>
      )}
    </div>
  );
}
