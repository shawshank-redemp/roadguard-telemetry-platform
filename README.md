# RoadGuard — Real-Time Vehicle Telemetry Platform

**A distributed backend system for real-time vehicle telemetry ingestion, safety-event detection and asynchronous stream processing.**

RoadGuard simulates connected vehicles, ingests GPS and vehicle telemetry, detects safety violations and processes events through a distributed messaging pipeline.

**Built with:** TypeScript, Node.js, Express, MQTT, Mosquitto, Redpanda, KafkaJS, PostgreSQL, Redis, Prometheus, Grafana and Docker.

---

## System Architecture
             ROADGUARD SYSTEM ARCHITECTURE
             =============================

  VEHICLE INGESTION                 HTTP INGESTION
  -----------------                 --------------

  1,000 Simulated Vehicles          k6 Virtual Users
          |                                |
          | MQTT                           | HTTP
          v                                v
     Mosquitto                         Express API
     MQTT Broker                    (Batch Validation)
          |                                |
          v                                |
    MQTT Subscriber                       |
          |                                |
          +---------------+----------------+
                          |
                          v
                   KafkaJS Producer
                          |
                          | Kafka Protocol
                          v
                     REDPANDA
                (vehicle-telemetry topic)
                          |
                          v
                   Kafka Consumer
                  (Background Worker)
                          |
                          v
                    SAFETY ENGINE
                 -------------------
                 Overspeed Detection
                 Geofence Detection
                    Risk Scoring
                          |
                 +--------+--------+
                 |                 |
                 v                 v
             PostgreSQL          Redis
            (History,           (Latest
             Incidents,          Vehicle
             Risk Scores)         State)


             MONITORING & OBSERVABILITY
              -------------------------

                  Kafka Consumer
                         |
                         v
                  Prometheus
                  (Metrics)
                         |
                         v
                     Grafana
                   (Dashboard)
### Architecture Overview

**1. Telemetry Ingestion**

RoadGuard has two independent ingestion paths:

- **MQTT:** Simulated vehicles publish telemetry to Mosquitto. An MQTT subscriber receives the messages and forwards them to the KafkaJS producer.
- **HTTP:** Express accepts telemetry batches, validates records and forwards them to the same KafkaJS producer. k6 generates traffic for load testing.

**2. Message Streaming**

The KafkaJS producer maps telemetry records into Kafka messages and publishes them to Redpanda's `vehicle-telemetry` topic using the Kafka protocol.

**3. Background Processing**

A separate Kafka consumer reads messages from Redpanda and invokes the safety engine. Processed telemetry and safety results are persisted in PostgreSQL, while Redis maintains the latest vehicle state.

**4. Monitoring and Observability**

The consumer exposes processing metrics through an HTTP endpoint. Prometheus collects these metrics, and Grafana visualizes processing performance and errors.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| TypeScript | Backend development |
| Node.js | Application runtime |
| Express.js | HTTP API and telemetry ingestion |
| MQTT | Lightweight vehicle messaging |
| Mosquitto | MQTT broker |
| KafkaJS | Kafka producer and consumer |
| Redpanda | Distributed event streaming |
| PostgreSQL | Historical telemetry and incident storage |
| Redis | Latest vehicle state caching |
| Prometheus | Metrics collection |
| Grafana | Monitoring dashboards |
| k6 | Load and performance testing |
| Docker Compose | Infrastructure orchestration |

---

## Core Features

### 1. Vehicle Telemetry Simulation

Simulates 1,000 independent vehicles generating telemetry every second.

Each telemetry record contains:

- Vehicle ID
- Timestamp
- Latitude and longitude
- Speed
- Heading

The current simulator runs for 10 ticks, generating up to **10,000 telemetry events per simulation run**.

Vehicle telemetry is published through MQTT using QoS 1.

### 2. Real-Time Safety Engine

RoadGuard evaluates incoming telemetry using configurable safety rules.

**Overspeed Detection**
- Configured speed limit: 80 km/h.
- Detects vehicles exceeding the configured limit.
- Generates `OVERSPEED` alerts.

**Geofence Detection**
- Circular geofence centred around Bengaluru.
- Configured radius: 4 km.
- Detects vehicles outside the configured area.
- Generates `GEOFENCE_VIOLATION` alerts.

**Risk Scoring**

| Condition | Risk Points |
|---|---:|
| Overspeeding | +60 |
| Outside geofence | +40 |

Risk classification:

| Risk Score | Risk Level |
|---|---|
| 0–29 | LOW |
| 30–59 | MEDIUM |
| 60–100 | HIGH |

Repeated alerts are suppressed while a vehicle remains in the same violation state.

### 3. Asynchronous Message Processing

- Separates telemetry ingestion from background processing.
- Uses Redpanda to buffer and distribute telemetry events.
- Processes messages independently through a Kafka consumer.
- The HTTP ingestion API waits for the producer's broker acknowledgement, not for database processing to finish.

### 4. Reliability and Data Integrity

- Exponential backoff retries for failed PostgreSQL and Redis operations.
- PostgreSQL transactions with rollback on failure.
- Unique database constraints to prevent duplicate telemetry records.
- Duplicate events do not create duplicate safety incidents.
- Latest vehicle risk scores are persisted in PostgreSQL.

### 5. Redis-Based Vehicle State

Redis stores the latest state of each vehicle, including:

- GPS coordinates
- Speed and heading
- Risk score and risk level
- Latest timestamp

This allows the API to retrieve the latest vehicle state without querying historical telemetry.

---

## Database Design

PostgreSQL is used for persistent storage.

| Table | Responsibility |
|---|---|
| `vehicles` | Registered vehicle information |
| `telemetry` | Historical vehicle telemetry |
| `safety_incidents` | Detected safety violations |
| `vehicle_risk` | Latest risk score and risk level |

A unique constraint on `(vehicle_id, timestamp)` prevents duplicate telemetry events.

Redis maintains the latest vehicle state separately from historical records.

---

## Performance Testing

RoadGuard uses **Grafana k6** to simulate concurrent HTTP clients sending telemetry batches to the Express API.

Each k6 iteration sends a batch of 10 telemetry records.

### Recorded Local Benchmarks

| Metric | 250 VUs | 500 VUs |
|---|---:|---:|
| HTTP Requests | 6,551 | 8,946 |
| Telemetry Records | 65,510 | 89,460 |
| Throughput | 210.07 req/s | 287.17 req/s |
| Average Latency | 166.68 ms | 701.16 ms |
| P95 Latency | 393.83 ms | 4.93 sec |
| HTTP Failure Rate | 0% | 0% |

### Observations

- The 250-VU test met the configured P95 latency target of below 500 ms.
- The 500-VU test accepted all HTTP requests without failures, but experienced significant latency degradation.
- Throughput increased with concurrency, while tail latency also increased.

These are measured local development benchmarks, not production capacity guarantees. Results depend on the available hardware and runtime environment.

**Important:** The 1,000 simulated vehicles and k6 virtual users represent different workloads. Vehicle simulation uses MQTT, whereas k6 exercises the HTTP ingestion endpoint.

---

## Monitoring and Observability

RoadGuard exposes consumer metrics through Prometheus.

| Metric | Description |
|---|---|
| `roadguard_telemetry_processed_total` | Successfully processed telemetry messages |
| `roadguard_telemetry_processing_errors_total` | Telemetry processing failures |
| `roadguard_telemetry_processing_duration_seconds` | Message processing duration |

Node.js runtime metrics are also collected.

### Monitoring URLs

| Service | URL |
|---|---|
| Express API | http://localhost:3000 |
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3001 |
| Consumer Metrics | http://localhost:9101/metrics |

---

## Getting Started

### Prerequisites

- Node.js
- npm
- Docker Desktop
- Git
- Grafana k6 (for load testing)

### 1. Clone the Repository

```bash
git clone https://github.com/shawshank-redemp/roadguard-telemetry-platform.git

cd roadguard-telemetry-platform
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

```bash
cp .env.example .env
```

The example configuration contains local development settings for PostgreSQL, Redis, MQTT and Redpanda.

**Configuration note:** PostgreSQL, Redis and the KafkaJS producer currently use the centralized environment configuration. The MQTT client, Express listening port and consumer connection settings still use local defaults in their source files.

### 4. Start Infrastructure Services

```bash
docker compose up -d
```

This starts Redpanda, Mosquitto, PostgreSQL, Redis, Prometheus and Grafana.

### 5. Initialize the PostgreSQL Schema

```bash
docker exec -i roadguard-postgres \
psql -U roadguard -d roadguard \
< src/database/schema.sql
```

### 6. Create the Redpanda Topic

```bash
docker exec roadguard-redpanda \
rpk topic create vehicle-telemetry
```

### 7. Start the Ingestion Application

In the first terminal:

```bash
npm run dev
```

This starts the Express API, MQTT subscriber and vehicle simulator.

### 8. Start the Kafka Consumer

In a second terminal:

```bash
npx tsx src/telemetryConsumer.ts
```

The consumer reads telemetry events from Redpanda, evaluates safety conditions and updates PostgreSQL and Redis.

---

## API Endpoints

### Submit Telemetry

`POST /api/telemetry`

Accepts an array of telemetry records.

Example request:

```json
[
  {
    "vehicleId": "VEHICLE_001",
    "timestamp": "2026-12-11T12:00:00.000Z",
    "latitude": 12.9716,
    "longitude": 77.5946,
    "speed": 75,
    "heading": 180
  }
]
```

### Retrieve Latest Vehicle State

`GET /api/vehicles/:vehicleId/latest`

Example:

```bash
curl http://localhost:3000/api/vehicles/VEHICLE_001/latest
```

Returns the latest cached vehicle state from Redis.

---

## Running Load Tests

Execute the k6 load test:

```bash
k6 run tests/load/telemetry-load-test.js
```

The current test configuration uses 500 virtual users for 30 seconds.

Configured thresholds:

- HTTP failure rate below 1%.
- P95 HTTP request duration below 500 ms.

---

## Project Structure

```text
roadguard/
├── docs/
│   └── roadguard-architecture.png
├── src/
│   ├── cache/
│   ├── config/
│   ├── database/
│   ├── messaging/
│   ├── monitoring/
│   ├── safety/
│   ├── server/
│   ├── simulator/
│   ├── types/
│   ├── utils/
│   ├── index.ts
│   └── telemetryConsumer.ts
├── tests/
│   └── load/
│       └── telemetry-load-test.js
├── docker-compose.yml
├── prometheus.yml
├── package.json
├── tsconfig.json
└── .env.example
```

---

## Future Improvements

- Graceful shutdown and coordinated service lifecycle management.
- Complete environment configuration across all services.
- Dead-letter queues and improved failed-message recovery.
- Database query optimization and connection-pool tuning.
- Producer and consumer performance optimization.
- Distributed deployment and horizontal scaling.

---

**RoadGuard — Building a Reliable Real-Time Vehicle Telemetry Processing System.**

Built with TypeScript, MQTT, Redpanda, PostgreSQL, Redis and Docker.
