import { retry } from "./retry.ts";

async function testRetry() {
    let attempts = 0;

    try {
        const result = await retry(
            async () => {
                attempts++;

                console.log(`Attempt ${attempts}`);

                if (attempts < 3) {
                    throw new Error("Temporary database failure");
                }

                return "Database operation successful!";
            },
            {
                maxRetries: 5,
                initialDelayMs: 100
            }
        );

        console.log(result);
        console.log("Total attempts:", attempts);

    } catch (error) {
        console.error("All retries failed:", error);
    }
}

testRetry();
