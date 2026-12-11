
import { mqttClient } from "./mqttClient.ts";
import { publishTelemetry } from "./producer.ts";
import type { VehicleTelemetry } from "../types/vehicle.ts";

export function startMqttSubscriber() {

    // Subscribe to telemetry from all vehicles
    mqttClient.subscribe("vehicles/+/telemetry", (error) => {
        if (error) {
            console.error("MQTT subscription failed:", error);
            return;
        }

        console.log("Subscribed to vehicle telemetry!");
    });

    // Listen for incoming MQTT messages
    mqttClient.on("message", async (topic, payload) => {
        try {
            const telemetry: VehicleTelemetry = JSON.parse(
                payload.toString()
            );

            console.log(
                "Received MQTT telemetry:",
                telemetry.vehicleId
            );

            // Forward telemetry to Redpanda
            await publishTelemetry([telemetry]);

        } catch (error) {
            console.error("Failed to process MQTT message:", error);
        }
    });
}