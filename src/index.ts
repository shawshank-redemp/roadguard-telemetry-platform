
import { startServer } from "./server/server.ts";
import { startVehicleSimulation } from "./simulator/vehicleSimulator.ts";
import { connectProducer } from "./messaging/producer.ts";
import { startMqttSubscriber } from "./messaging/mqttSubscriber.ts";
import { mqttClient } from "./messaging/mqttClient.ts";
import { connectRedis } from "./cache/redisClient.ts";

async function main() {
    // 1. Connect to Redpanda
    await connectProducer();
    console.log("Redpanda producer ready!");
    // Connect to Redis
    await connectRedis();
    console.log("Redis ready!");

    await new Promise<void>((resolve, reject) => {
    if (mqttClient.connected) {
        resolve();
        return;
    }

    mqttClient.once("connect", () => resolve());
    mqttClient.once("error", reject);
});

    console.log("MQTT broker ready!");

    // 3. Start Express backend
    startServer();

    // 4. Start MQTT subscriber
    startMqttSubscriber();

    // 5. Start vehicle simulator
    startVehicleSimulation();

    console.log("RoadGuard Started!");
}

main().catch((error) => {
    console.error("RoadGuard startup failed:", error);
    process.exit(1);
});
