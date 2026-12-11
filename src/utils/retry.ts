
interface RetryOptions {
    maxRetries?: number;
    initialDelayMs?: number;
}

export async function retry<T>(
    operation: () => Promise<T>,
    options: RetryOptions = {}
): Promise<T> {
    const {
        maxRetries = 5,
        initialDelayMs = 1000
    } = options;

    let attempt = 0;

    while (true) {
        try {
            return await operation();
        } catch (error) {
            if (attempt >= maxRetries) {
                throw error;
            }

            const delay = initialDelayMs * Math.pow(2, attempt);

            console.log(
                `Operation failed. Retrying in ${delay}ms...`
            );

            await new Promise(resolve => setTimeout(resolve, delay));

            attempt++;
        }
    }
}
