
import { Kafka } from "kafkajs";
import type { VehicleTelemetry } from "./types/vehicle.ts";

import { evaluateTelemetry } from "./safety/safetyEngine.ts";
import { saveTelemetry } from "./database/telemetryRepository.ts";
import { retry } from "./utils/retry.ts";

import {
    connectRedis,
    cacheVehicleState
} from "./cache/redisClient.ts";

import {
    telemetryProcessed,
    telemetryProcessingErrors,
    telemetryProcessingDuration,
    startConsumerMetricsServer
} from "./monitoring/consumerMetrics.ts";

const kafka = new Kafka({
    clientId: "roadguard-consumer",
    brokers: ["localhost:19092"]
});

const consumer = kafka.consumer({
    groupId: "roadguard-telemetry-group"
});

async function startConsumer() {
    // Start Prometheus metrics endpoint.
    startConsumerMetricsServer();

    // Connect to Redis.
    await connectRedis();
    console.log("Redis ready for consumer!");

    // Connect to Redpanda.
    await consumer.connect();
    console.log("Consumer connected to Redpanda!");

    // Subscribe to telemetry topic.
    await consumer.subscribe({
        topic: "vehicle-telemetry",
        fromBeginning: true
    });

    console.log("Subscribed to vehicle-telemetry");

    await consumer.run({
        eachMessage: async ({ message }) => {
            if (!message.value) return;

            // Start measuring processing duration.
            const endTimer = telemetryProcessingDuration.startTimer();

            try {
                const telemetry: VehicleTelemetry = JSON.parse(
                    message.value.toString()
                );

                // Run safety intelligence.
                const result = evaluateTelemetry(telemetry);

                // Save historical telemetry in PostgreSQL.
                await retry(
                    () => saveTelemetry(telemetry, result),
                    {
                        maxRetries: 5,
                        initialDelayMs: 1000
                    }
                );

                // Update latest vehicle state in Redis.
                await retry(
                    () => cacheVehicleState(telemetry, result),
                    {
                        maxRetries: 5,
                        initialDelayMs: 1000
                    }
                );

                // Count successfully processed messages.
                telemetryProcessed.inc();

                // Print safety alerts.
                for (const alert of result.alerts) {
                    console.log("\n========== SAFETY ALERT ==========");
                    console.log("Vehicle:", alert.vehicleId);
                    console.log("Alert type:", alert.type);
                    console.log("Message:", alert.message);
                    console.log("Speed:", alert.speed, "km/h");
                    console.log("Timestamp:", alert.timestamp);
                    console.log("==================================\n");
                }

            } catch (error) {
                // Count failed messages.
                telemetryProcessingErrors.inc();

                console.error(
                    "Failed to process telemetry message:",
                    error
                );

                throw error;

            } finally {
                // Record processing duration, including failed attempts.
                endTimer();
            }
        }
    });
}

startConsumer().catch((error) => {
    console.error("Consumer failed:", error);
    process.exit(1);
});
