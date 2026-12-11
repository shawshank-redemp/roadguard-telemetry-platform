import { Kafka } from "kafkajs";
import { performance } from "node:perf_hooks";
import type { VehicleTelemetry } from "../types/vehicle.ts";
import { env } from "../config/env.ts";

const kafka = new Kafka({
    clientId: env.kafkaClientId,
    brokers: env.kafkaBrokers
});

const producer = kafka.producer();

let sendSamples = 0;
let totalSendMs = 0;
let maxSendMs = 0;

export async function connectProducer() {
    await producer.connect();
    console.log("Connected to Redpanda!");
}

export async function publishTelemetry(
    telemetryBatch: VehicleTelemetry[]
) {
    const startedAt = performance.now();

    await producer.send({
        topic: "vehicle-telemetry",
        messages: telemetryBatch.map((telemetry) => ({
            key: telemetry.vehicleId,
            value: JSON.stringify(telemetry)
        }))
    });

    const durationMs = performance.now() - startedAt;

    sendSamples++;
    totalSendMs += durationMs;
    maxSendMs = Math.max(maxSendMs, durationMs);

    if (sendSamples >= 100) {
        console.log(
            `[PRODUCER] Last ${sendSamples} batches | ` +
            `Average: ${(totalSendMs / sendSamples).toFixed(2)} ms | ` +
            `Maximum: ${maxSendMs.toFixed(2)} ms`
        );

        sendSamples = 0;
        totalSendMs = 0;
        maxSendMs = 0;
    }
}

export async function disconnectProducer() {
    await producer.disconnect();
}