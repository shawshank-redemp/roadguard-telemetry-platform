
import { pool } from "./db.ts";
import type { VehicleTelemetry } from "../types/vehicle.ts";
import type { SafetyResult } from "../safety/safetyEngine.ts";

export async function saveTelemetry(
    telemetry: VehicleTelemetry,
    safetyResult: SafetyResult
): Promise<void> {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // 1. Register vehicle if it doesn't exist.
        await client.query(
            `INSERT INTO vehicles (vehicle_id)
             VALUES ($1)
             ON CONFLICT (vehicle_id) DO NOTHING`,
            [telemetry.vehicleId]
        );

        // 2. Insert telemetry only if it is new.
        const insertResult = await client.query(
            `INSERT INTO telemetry
             (vehicle_id, timestamp, latitude, longitude, speed, heading)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (vehicle_id, timestamp)
             DO NOTHING`,
            [
                telemetry.vehicleId,
                telemetry.timestamp,
                telemetry.latitude,
                telemetry.longitude,
                telemetry.speed,
                telemetry.heading
            ]
        );

        // 3. If duplicate, don't create duplicate incidents.
        if (insertResult.rowCount === 0) {
            console.log(
                `Duplicate telemetry ignored: ${telemetry.vehicleId}`
            );

            await client.query("COMMIT");
            return;
        }
            // Update the vehicle's latest risk score.
    await client.query(
        `INSERT INTO vehicle_risk
        (vehicle_id, risk_score, risk_level, updated_at)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (vehicle_id)
        DO UPDATE SET
            risk_score = EXCLUDED.risk_score,
            risk_level = EXCLUDED.risk_level,
            updated_at = EXCLUDED.updated_at
        WHERE vehicle_risk.updated_at <= EXCLUDED.updated_at`,
        [
            telemetry.vehicleId,
            safetyResult.riskScore,
            safetyResult.riskLevel,
            telemetry.timestamp
        ]
    );

        // 4. Store safety incidents for new telemetry.
        for (const alert of safetyResult.alerts) {
            await client.query(
                `INSERT INTO safety_incidents
                 (vehicle_id, incident_type, message, speed, risk_score, risk_level)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [
                    alert.vehicleId,
                    alert.type,
                    alert.message,
                    alert.speed,
                    safetyResult.riskScore,
                    safetyResult.riskLevel
                ]
            );
        }

        await client.query("COMMIT");

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
}
