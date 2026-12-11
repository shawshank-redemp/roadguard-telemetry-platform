
import http from "k6/http";
import { check, sleep } from "k6";
import { Counter } from "k6/metrics";

export const options = {
    vus: 500,
    duration: "30s",

    thresholds: {
        http_req_failed: ["rate<0.01"],
        http_req_duration: ["p(95)<500"]
    }
};

const telemetryRecordsSent = new Counter(
    "roadguard_telemetry_records_sent"
);

export default function () {
    const batch = [];

    for (let i = 0; i < 10; i++) {
        batch.push({
            vehicleId: `K6_VEHICLE_${__VU}_${__ITER}_${i}`,
            timestamp: new Date().toISOString(),
            latitude: 12.9716 + Math.random() * 0.01,
            longitude: 77.5946 + Math.random() * 0.01,
            speed: Math.random() * 100,
            heading: Math.random() * 360
        });
    }

    const response = http.post(
        "http://localhost:3000/api/telemetry",
        JSON.stringify(batch),
        {
            headers: {
                "Content-Type": "application/json"
            }
        }
    );

    const success = check(response, {
        "HTTP status is 200": (r) => r.status === 200
    });

    if (success) {
        telemetryRecordsSent.add(batch.length);
    }

    sleep(1);
}
