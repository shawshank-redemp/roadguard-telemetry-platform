
-- 1. Store registered vehicles
CREATE TABLE IF NOT EXISTS vehicles (
    vehicle_id VARCHAR(50) PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Store vehicle telemetry
CREATE TABLE IF NOT EXISTS telemetry (
    id BIGSERIAL PRIMARY KEY,
    vehicle_id VARCHAR(50) REFERENCES vehicles(vehicle_id),
    timestamp TIMESTAMPTZ NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    speed DOUBLE PRECISION NOT NULL,
    heading DOUBLE PRECISION NOT NULL
);

-- 3. Store safety incidents
CREATE TABLE IF NOT EXISTS safety_incidents (
    id BIGSERIAL PRIMARY KEY,
    vehicle_id VARCHAR(50) REFERENCES vehicles(vehicle_id),
    incident_type VARCHAR(50) NOT NULL,
    message TEXT NOT NULL,
    speed DOUBLE PRECISION NOT NULL,
    risk_score INTEGER NOT NULL,
    risk_level VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_telemetry_vehicle_timestamp
ON telemetry(vehicle_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_incidents_vehicle
ON safety_incidents(vehicle_id);

CREATE INDEX IF NOT EXISTS idx_incidents_created_at
ON safety_incidents(created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_telemetry_unique_event
ON telemetry(vehicle_id, timestamp);
CREATE TABLE IF NOT EXISTS vehicle_risk (
    vehicle_id VARCHAR(50) PRIMARY KEY
        REFERENCES vehicles(vehicle_id),

    risk_score INTEGER NOT NULL,
    risk_level VARCHAR(20) NOT NULL,

    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_vehicle_risk_level
ON vehicle_risk(risk_level);