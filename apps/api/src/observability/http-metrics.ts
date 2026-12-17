import { performance } from 'node:perf_hooks';
import type { Request, RequestHandler } from 'express';

const durationBuckets = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10] as const;

type RequestMetric = { method: string; route: string; statusCode: number; count: number; durationSum: number; buckets: number[] };
const requestMetrics = new Map<string, RequestMetric>();

const escapeLabel = (value: string): string => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
const routeTemplate = (req: Request): string => {
  const routePath = req.route?.path;
  if (!routePath) return 'unmatched';
  const path = Array.isArray(routePath) ? routePath.join('|') : routePath;
  return `${req.baseUrl}${String(path)}`.slice(0, 160) || 'unmatched';
};

export const httpMetricsMiddleware: RequestHandler = (req, res, next) => {
  const startedAt = performance.now();
  res.once('finish', () => {
    const method = req.method;
    const route = routeTemplate(req);
    const statusCode = res.statusCode;
    const key = JSON.stringify([method, route, statusCode]);
    const elapsedSeconds = (performance.now() - startedAt) / 1000;
    const metric = requestMetrics.get(key) ?? {
      method,
      route,
      statusCode,
      count: 0,
      durationSum: 0,
      buckets: durationBuckets.map(() => 0),
    };

    metric.count += 1;
    metric.durationSum += elapsedSeconds;
    durationBuckets.forEach((boundary, index) => {
      if (elapsedSeconds <= boundary) metric.buckets[index] = (metric.buckets[index] ?? 0) + 1;
    });
    requestMetrics.set(key, metric);
  });
  next();
};

export const renderPrometheusMetrics = (): string => {
  const lines = [
    '# HELP portiq_http_requests_total Completed HTTP requests.',
    '# TYPE portiq_http_requests_total counter',
  ];

  for (const metric of requestMetrics.values()) {
    const labels = `method="${escapeLabel(metric.method)}",route="${escapeLabel(metric.route)}",status_code="${metric.statusCode}"`;
    lines.push(`portiq_http_requests_total{${labels}} ${metric.count}`);
  }

  lines.push(
    '# HELP portiq_http_request_duration_seconds HTTP request duration in seconds.',
    '# TYPE portiq_http_request_duration_seconds histogram',
  );
  for (const metric of requestMetrics.values()) {
    const baseLabels = `method="${escapeLabel(metric.method)}",route="${escapeLabel(metric.route)}"`;
    durationBuckets.forEach((boundary, index) => {
      lines.push(`portiq_http_request_duration_seconds_bucket{${baseLabels},le="${boundary}"} ${metric.buckets[index]}`);
    });
    lines.push(`portiq_http_request_duration_seconds_bucket{${baseLabels},le="+Inf"} ${metric.count}`);
    lines.push(`portiq_http_request_duration_seconds_sum{${baseLabels}} ${metric.durationSum.toFixed(6)}`);
    lines.push(`portiq_http_request_duration_seconds_count{${baseLabels}} ${metric.count}`);
  }

  const memory = process.memoryUsage();
  lines.push(
    '# HELP portiq_process_uptime_seconds Process uptime in seconds.',
    '# TYPE portiq_process_uptime_seconds gauge',
    `portiq_process_uptime_seconds ${process.uptime().toFixed(2)}`,
    '# HELP portiq_process_resident_memory_bytes Resident memory in bytes.',
    '# TYPE portiq_process_resident_memory_bytes gauge',
    `portiq_process_resident_memory_bytes ${memory.rss}`,
    '# HELP portiq_process_heap_used_bytes Node.js heap used in bytes.',
    '# TYPE portiq_process_heap_used_bytes gauge',
    `portiq_process_heap_used_bytes ${memory.heapUsed}`,
  );

  return `${lines.join('\n')}\n`;
};
