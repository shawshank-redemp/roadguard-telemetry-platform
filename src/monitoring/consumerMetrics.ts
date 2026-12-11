
import {
    Counter,
    Histogram,
    Registry,
    collectDefaultMetrics
} from "prom-client";

import { createServer } from "node:http";

export const register = new Registry();

// Collect Node.js metrics such as memory and CPU usage.
collectDefaultMetrics({ register });

// Count successfully processed telemetry messages.
export const telemetryProcessed = new Counter({
    name: "roadguard_telemetry_processed_total",
    help: "Total number of successfully processed telemetry messages",
    registers: [register]
});

// Count processing failures.
export const telemetryProcessingErrors = new Counter({
    name: "roadguard_telemetry_processing_errors_total",
    help: "Total number of telemetry processing failures",
    registers: [register]
});

// Measure how long telemetry processing takes.
export const telemetryProcessingDuration = new Histogram({
    name: "roadguard_telemetry_processing_duration_seconds",
    help: "Time taken to process telemetry messages in seconds",
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
    registers: [register]
});

// Expose metrics through an HTTP endpoint.
export function startConsumerMetricsServer() {
    const server = createServer(async (req, res) => {
        if (req.url !== "/metrics") {
            res.statusCode = 404;
            res.end("Not found");
            return;
        }

        try {
            res.setHeader("Content-Type", register.contentType);
            res.end(await register.metrics());
        } catch {
            res.statusCode = 500;
            res.end("Failed to collect metrics");
        }
    });

    server.listen(9101, () => {
        console.log("Consumer metrics available at http://localhost:9101/metrics");
    });

    return server;
}
