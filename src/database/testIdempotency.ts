
import { pool } from "./db.ts";
import { saveTelemetry } from "./telemetryRepository.ts";
import type { VehicleTelemetry } from "../types/vehicle.ts";
import type { SafetyResult } from "../safety/safetyEngine.ts";

async function testIdempotency() {
    const telemetry: VehicleTelemetry = {
        vehicleId: "TEST_VEHICLE_001",
        timestamp: "2026-12-11T05:00:00.000Z",
        latitude: 12.9716,
        longitude: 77.5946,
        speed: 95,
        heading: 180
    };

    const safetyResult: SafetyResult = {
        vehicleId: telemetry.vehicleId,
        riskScore: 60,
        riskLevel: "HIGH",
        alerts: []
    };

    try {
        console.log("First delivery...");
        await saveTelemetry(telemetry, safetyResult);

        console.log("Second delivery (same event)...");
        await saveTelemetry(telemetry, safetyResult);

        const result = await pool.query(
            `SELECT COUNT(*)
             FROM telemetry
             WHERE vehicle_id = $1 AND timestamp = $2`,
            [telemetry.vehicleId, telemetry.timestamp]
        );

        console.log("Records stored:", result.rows[0].count);
    } catch (error) {
        console.error("Test failed:", error);
    } finally {
        await pool.end();
    }
}

testIdempotency();
