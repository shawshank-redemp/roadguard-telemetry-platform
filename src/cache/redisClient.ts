import { createClient } from "redis";
import type { VehicleTelemetry } from "../types/vehicle.ts";
import type { SafetyResult } from "../safety/safetyEngine.ts";
import { env } from "../config/env.ts";

export const redisClient = createClient({
    url: env.redisUrl
});

redisClient.on("error", (error) => {
    console.error("Redis connection error:", error);
});

export async function connectRedis() {
    if (!redisClient.isOpen) {
        await redisClient.connect();
        console.log("Connected to Redis!");
    }
}

export async function disconnectRedis() {
    if (redisClient.isOpen) {
        await redisClient.quit();
        console.log("Redis disconnected!");
    }
}

// Store the latest state of a vehicle in Redis.
export async function cacheVehicleState(
    telemetry: VehicleTelemetry,
    safetyResult: SafetyResult
): Promise<void> {
    const key = `vehicle:${telemetry.vehicleId}:latest`;

    await redisClient.hSet(key, {
        vehicleId: telemetry.vehicleId,
        latitude: String(telemetry.latitude),
        longitude: String(telemetry.longitude),
        speed: String(telemetry.speed),
        heading: String(telemetry.heading),
        riskScore: String(safetyResult.riskScore),
        riskLevel: safetyResult.riskLevel,
        timestamp: telemetry.timestamp
    });
}