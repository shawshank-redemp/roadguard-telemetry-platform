
import { retry } from "../utils/retry.ts";
import { saveTelemetry } from "./telemetryRepository.ts";
import { pool } from "./db.ts";

async function testDatabaseRetry() {
    const telemetry = {
        vehicleId: "RETRY_TEST_VEHICLE_001",
        timestamp: new Date().toISOString(),
        latitude: 12.9716,
        longitude: 77.5946,
        speed: 60,
        heading: 180
    };

    const safetyResult = {
        vehicleId: telemetry.vehicleId,
        riskScore: 0,
        riskLevel: "LOW" as const,
        alerts: []
    };

    try {
        console.log("Testing PostgreSQL recovery...");

        await retry(
            () => saveTelemetry(telemetry, safetyResult),
            {
                maxRetries: 5,
                initialDelayMs: 5000
            }
        );

        console.log("Database operation successful!");

    } catch (error) {
        console.error("Database recovery test failed:", error);
    } finally {
        await pool.end();
    }
}

testDatabaseRetry();
