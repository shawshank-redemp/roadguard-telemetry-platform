import { pool } from "./db.ts";

async function testConnection() {
    try {
        const result = await pool.query("SELECT NOW()");
        console.log("Database connection successful:", result.rows[0]);
    } catch (error) {
        console.error("Database connection failed:", error);
    } finally {
        await pool.end();
    }
}

testConnection();