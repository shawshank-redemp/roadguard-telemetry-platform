
import express from "express";
import { performance } from "node:perf_hooks";
import type { VehicleTelemetry } from "../types/vehicle.ts";
import { redisClient } from "../cache/redisClient.ts";
import { publishTelemetry } from "../messaging/producer.ts";

const app = express();

// Aggregate HTTP request timing.
let requestSamples = 0;
let totalRequestMs = 0;
let maxRequestMs = 0;

// This middleware runs before JSON parsing.
app.use((req, res, next) => {
    if (req.method !== "POST" || req.path !== "/api/telemetry") {
        next();
        return;
    }

    const startedAt = performance.now();

    res.once("finish", () => {
        const durationMs = performance.now() - startedAt;

        requestSamples++;
        totalRequestMs += durationMs;
        maxRequestMs = Math.max(maxRequestMs, durationMs);

        if (requestSamples >= 100) {
            console.log(
                `[EXPRESS] Last ${requestSamples} requests | ` +
                `Average: ${(totalRequestMs / requestSamples).toFixed(2)} ms | ` +
                `Maximum: ${maxRequestMs.toFixed(2)} ms`
            );

            requestSamples = 0;
            totalRequestMs = 0;
            maxRequestMs = 0;
        }
    });

    next();
});

app.use(express.json({ limit: "1mb" }));

function isValidTelemetry(data: any): data is VehicleTelemetry {
    return (
        typeof data.vehicleId === "string" &&
        typeof data.timestamp === "string" &&
        !Number.isNaN(Date.parse(data.timestamp)) &&
        typeof data.latitude === "number" &&
        data.latitude >= -90 &&
        data.latitude <= 90 &&
        typeof data.longitude === "number" &&
        data.longitude >= -180 &&
        data.longitude <= 180 &&
        typeof data.speed === "number" &&
        Number.isFinite(data.speed) &&
        data.speed >= 0 &&
        data.speed <= 300 &&
        typeof data.heading === "number" &&
        Number.isFinite(data.heading) &&
        data.heading >= 0 &&
        data.heading <= 360
    );
}

app.post("/api/telemetry", async (req, res) => {
    const telemetryBatch = req.body;

    if (!Array.isArray(telemetryBatch)) {
        return res.status(400).json({
            error: "Expected an array of telemetry records"
        });
    }

    if (telemetryBatch.length === 0) {
        return res.status(400).json({
            error: "Telemetry batch cannot be empty"
        });
    }

    const invalidIndex = telemetryBatch.findIndex(
        (record) => !isValidTelemetry(record)
    );

    if (invalidIndex !== -1) {
        return res.status(400).json({
            error: "Invalid telemetry record",
            invalidRecordIndex: invalidIndex
        });
    }

    try {
        await publishTelemetry(telemetryBatch);

        return res.status(200).json({
            message: "Telemetry published successfully",
            received: telemetryBatch.length
        });
    } catch (error) {
        console.error("Failed to publish telemetry:", error);

        return res.status(503).json({
            error: "Telemetry publishing temporarily unavailable"
        });
    }
});

// Retrieve latest vehicle state from Redis.
app.get("/api/vehicles/:vehicleId/latest", async (req, res) => {
    try {
        const vehicleId = req.params.vehicleId;
        const key = `vehicle:${vehicleId}:latest`;

        const vehicleState = await redisClient.hGetAll(key);

        if (Object.keys(vehicleState).length === 0) {
            return res.status(404).json({
                error: "Vehicle not found"
            });
        }

        return res.status(200).json(vehicleState);
    } catch (error) {
        console.error("Failed to fetch vehicle state:", error);

        return res.status(500).json({
            error: "Failed to retrieve vehicle state"
        });
    }
});

export function startServer() {
    app.listen(3000, () => {
        console.log("Backend server running on port 3000");
    });
}

// Do not call startServer() here.
// src/index.ts controls application startup.
