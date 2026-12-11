
import type { VehicleTelemetry } from "../types/vehicle.ts";
import { publishMqttTelemetry } from "../messaging/mqttClient.ts";

const METERS_PER_DEGREE = 111320;

const TOTAL_VEHICLES = 1000;
const MAX_TICKS = 10;

interface VehicleState {
    vehicleId: string;
    latitude: number;
    longitude: number;
    speed: number;
    heading: number;
}

const vehicles: VehicleState[] = Array.from(
    { length: TOTAL_VEHICLES },
    (_, index) => ({
        vehicleId: `VEHICLE_${String(index + 1).padStart(3, "0")}`,
        latitude: 12.9716 + (Math.random() - 0.5) * 0.1,
        longitude: 77.5946 + (Math.random() - 0.5) * 0.1,
        speed: Math.random() * 100,
        heading: Math.random() * 360
    })
);

export function startVehicleSimulation() {
    console.log(`Starting ${TOTAL_VEHICLES} vehicles...`);

    let tick = 0;
    let isPublishing = false;

    const intervalId = setInterval(async () => {
        // Prevent overlapping simulation ticks
        if (isPublishing) {
            console.log("Previous tick still publishing. Skipping this tick.");
            return;
        }

        isPublishing = true;
        tick++;

        const telemetryBatch: VehicleTelemetry[] = [];

        try {
            // Generate telemetry for every vehicle
            for (const vehicle of vehicles) {

                // Randomly update speed
                const change = Math.random() * 10 - 5;

                vehicle.speed = Math.max(
                    0,
                    Math.min(100, vehicle.speed + change)
                );

                // Convert speed from km/h to metres/second
                const speedMps = vehicle.speed * 1000 / 3600;

                // Calculate distance travelled in one second
                const distance = speedMps;

                // Convert heading to radians
                const headingRadians = vehicle.heading * Math.PI / 180;

                // Calculate movement
                const northMovement = distance * Math.cos(headingRadians);
                const eastMovement = distance * Math.sin(headingRadians);

                vehicle.latitude += northMovement / METERS_PER_DEGREE;

                vehicle.longitude += eastMovement /
                    (METERS_PER_DEGREE *
                    Math.cos(vehicle.latitude * Math.PI / 180));

                // Create telemetry object
                const telemetry: VehicleTelemetry = {
                    vehicleId: vehicle.vehicleId,
                    timestamp: new Date().toISOString(),
                    latitude: vehicle.latitude,
                    longitude: vehicle.longitude,
                    speed: Number(vehicle.speed.toFixed(2)),
                    heading: Number(vehicle.heading.toFixed(2))
                };

                telemetryBatch.push(telemetry);
            }

            console.log(
                `Second ${tick}: Generated ${telemetryBatch.length} telemetry records`
            );

            // Publish telemetry through MQTT
            await Promise.all(
                telemetryBatch.map((telemetry) =>
                    publishMqttTelemetry(telemetry)
                )
            );

            console.log(
                `Published ${telemetryBatch.length} telemetry records through MQTT`
            );

        } catch (error) {
            console.error("Failed to publish telemetry:", error);

        } finally {
            isPublishing = false;
        }

        // Stop after MAX_TICKS
        if (tick >= MAX_TICKS) {
            clearInterval(intervalId);

            console.log("\nVehicle simulation completed!");
            console.log(`Total vehicles: ${TOTAL_VEHICLES}`);
            console.log(`Total events generated: ${TOTAL_VEHICLES * tick}`);
        }

    }, 1000);
}
