import pg from "pg";
import { env } from "../config/env.ts";

const { Pool } = pg;

export const pool = new Pool({
    connectionString: env.databaseUrl,
    max: 10
});

pool.on("connect", () => {
    console.log("Connected to PostgreSQL!");
});

pool.on("error", (error) => {
    console.error("Unexpected PostgreSQL error:", error);
});