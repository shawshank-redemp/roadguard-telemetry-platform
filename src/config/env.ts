import "dotenv/config";

function getString(name: string, fallback: string): string {
    return process.env[name]?.trim() || fallback;
}

function getNumber(name: string, fallback: number): number {
    const value = Number(process.env[name] ?? fallback);

    if (!Number.isInteger(value) || value < 1 || value > 65535) {
        throw new Error(`Invalid environment variable: ${name}`);
    }

    return value;
}

export const env = {
    port: getNumber("PORT", 3000),

    kafkaBrokers: getString(
        "KAFKA_BROKERS",
        "localhost:19092"
    ).split(",").map((broker) => broker.trim()),

    kafkaClientId: getString(
        "KAFKA_CLIENT_ID",
        "roadguard-backend"
    ),

    kafkaConsumerGroupId: getString(
        "KAFKA_CONSUMER_GROUP_ID",
        "roadguard-telemetry-group"
    ),

    mqttUrl: getString(
        "MQTT_URL",
        "mqtt://localhost:1883"
    ),

    redisUrl: getString(
        "REDIS_URL",
        "redis://localhost:6379"
    ),

    databaseUrl: getString(
        "DATABASE_URL",
        "postgresql://roadguard:roadguard_dev@localhost:5432/roadguard"
    ),

    metricsPort: getNumber("METRICS_PORT", 9101)
};