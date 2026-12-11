import mqtt from "mqtt";
import type { VehicleTelemetry } from "../types/vehicle.ts";

export const mqttClient = mqtt.connect(
    "mqtt://localhost:1883"
);

mqttClient.on("connect", () => {
    console.log("Connected to MQTT broker!");
});

mqttClient.on("error", (error) => {
    console.error("MQTT error:", error);
});
export function publishMqttTelemetry(
    telemetry: VehicleTelemetry
): Promise<void> {
    return new Promise((resolve, reject) => {
        mqttClient.publish(
            `vehicles/${telemetry.vehicleId}/telemetry`,
            JSON.stringify(telemetry),
            { qos: 1 },
            (error) => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }
        );
    });
}