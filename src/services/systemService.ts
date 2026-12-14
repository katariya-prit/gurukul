import api from "./apiClient";

export interface ServerLoadMetrics {
  activeRequests: number;
  peakConcurrentRequests: number;
  totalRequests: number;
  requestsPerSecond: number;
  requestsPerMinute: number;
  avgResponseTimeMs: number;
  eventLoopLagMs: number;
  serverLoadPercentage: number;
  loadLevel: "IDLE" | "OPTIMAL" | "MODERATE" | "HIGH" | "CRITICAL";
  bottlenecks: string[];
}

export interface CpuMetrics {
  model: string;
  speedMhz: number;
  cores: number;
  usagePercent: number;
  loadAverage: number[];
}

export interface MemoryMetrics {
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
  usagePercent: number;
  heapTotalBytes: number;
  heapUsedBytes: number;
  rssBytes: number;
  externalBytes: number;
  heapUsagePercent: number;
}

export interface SystemInfo {
  platform: string;
  type: string;
  release: string;
  arch: string;
  hostname: string;
  uptimeSeconds: number;
  nodeUptimeSeconds: number;
  nodeVersion: string;
  pid: number;
}

export interface DatabaseMetrics {
  status: "healthy" | "degraded" | "down";
  latencyMs: number;
}

export interface SystemMetricsData {
  serverLoad: ServerLoadMetrics;
  cpu: CpuMetrics;
  memory: MemoryMetrics;
  system: SystemInfo;
  database: DatabaseMetrics;
  healthScore: number;
  timestamp: string;
}

export interface SystemMetricsResponse {
  success: boolean;
  data: SystemMetricsData;
}

export interface SimulateLoadResponse {
  success: boolean;
  message: string;
  data: {
    iterations: number;
  };
}

export const systemService = {
  async getMetrics(): Promise<SystemMetricsResponse> {
    const response = await api.get<SystemMetricsResponse>("/system/metrics");
    return response.data;
  },

  async simulateLoad(durationSec: number = 2): Promise<SimulateLoadResponse> {
    const response = await api.post<SimulateLoadResponse>("/system/simulate-load", {
      durationSec,
    });
    return response.data;
  },
};
