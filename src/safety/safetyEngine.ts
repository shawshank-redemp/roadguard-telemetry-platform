
import type { VehicleTelemetry } from "../types/vehicle.ts";

// Demo safety configuration
const SPEED_LIMIT = 80; // km/h

const GEOFENCE = {
    centerLatitude: 12.9716,
    centerLongitude: 77.5946,
    radiusMeters: 4000
};

// Track current conditions to avoid generating
// a new alert for every telemetry message.
const overspeedingVehicles = new Set<string>();
const outsideGeofenceVehicles = new Set<string>();

export interface SafetyAlert {
    vehicleId: string;
    type: "OVERSPEED" | "GEOFENCE_VIOLATION";
    message: string;
    timestamp: string;
    speed: number;
}

export interface SafetyResult {
    vehicleId: string;
    riskScore: number;
    riskLevel: "LOW" | "MEDIUM" | "HIGH";
    alerts: SafetyAlert[];
}

// Calculate distance between two GPS coordinates
function calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number {
    const earthRadius = 6371000;

    const toRadians = (degrees: number) =>
        degrees * Math.PI / 180;

    const dLat = toRadians(lat2 - lat1);
    const dLon = toRadians(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(dLon / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return earthRadius * c;
}

export function evaluateTelemetry(
    telemetry: VehicleTelemetry
): SafetyResult {
    const alerts: SafetyAlert[] = [];

    // 1. Overspeed detection
    const isOverspeeding = telemetry.speed > SPEED_LIMIT;
    const wasOverspeeding = overspeedingVehicles.has(
        telemetry.vehicleId
    );

    if (isOverspeeding && !wasOverspeeding) {
        alerts.push({
            vehicleId: telemetry.vehicleId,
            type: "OVERSPEED",
            message: `Vehicle exceeded speed limit of ${SPEED_LIMIT} km/h`,
            timestamp: telemetry.timestamp,
            speed: telemetry.speed
        });
    }

    if (isOverspeeding) {
        overspeedingVehicles.add(telemetry.vehicleId);
    } else {
        overspeedingVehicles.delete(telemetry.vehicleId);
    }

    // 2. Geofence detection
    const distanceFromCenter = calculateDistance(
        GEOFENCE.centerLatitude,
        GEOFENCE.centerLongitude,
        telemetry.latitude,
        telemetry.longitude
    );

    const isOutsideGeofence =
        distanceFromCenter > GEOFENCE.radiusMeters;

    const wasOutsideGeofence = outsideGeofenceVehicles.has(
        telemetry.vehicleId
    );

    if (isOutsideGeofence && !wasOutsideGeofence) {
        alerts.push({
            vehicleId: telemetry.vehicleId,
            type: "GEOFENCE_VIOLATION",
            message: "Vehicle exited the configured geofence",
            timestamp: telemetry.timestamp,
            speed: telemetry.speed
        });
    }

    if (isOutsideGeofence) {
        outsideGeofenceVehicles.add(telemetry.vehicleId);
    } else {
        outsideGeofenceVehicles.delete(telemetry.vehicleId);
    }

    // 3. Risk scoring
    let riskScore = 0;

    if (isOverspeeding) {
        riskScore += 60;
    }

    if (isOutsideGeofence) {
        riskScore += 40;
    }

    riskScore = Math.min(riskScore, 100);

    let riskLevel: SafetyResult["riskLevel"];

    if (riskScore >= 60) {
        riskLevel = "HIGH";
    } else if (riskScore >= 30) {
        riskLevel = "MEDIUM";
    } else {
        riskLevel = "LOW";
    }

    return {
        vehicleId: telemetry.vehicleId,
        riskScore,
        riskLevel,
        alerts
    };
}
