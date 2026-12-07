import { randomUUID } from "crypto";
import redisClient from "../config/redis";

export class LockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LockError";
  }
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export const withRestaurantLock = async <T>(
  restaurantId: string,
  operation: () => Promise<T>
): Promise<T> => {
  const key = `lock:restaurant:${restaurantId}`;
  const token = randomUUID();

  const ttl = 60000;
  const waitTimeout = 5000;
  const retryInterval = 100;

  const deadline = Date.now() + waitTimeout;

  let acquired = false;

  while (Date.now() < deadline) {
    const result = await redisClient.set(key, token, {
      NX: true,
      PX: ttl,
    });

    if (result === "OK") {
      acquired = true;
      break;
    }

    await sleep(retryInterval);
  }

  if (!acquired) {
    throw new LockError(
      "Restaurant is currently being updated. Please try again."
    );
  }

  try {
    return await operation();
  } finally {
    try {
      await redisClient.eval(
        `
        if redis.call("GET", KEYS[1]) == ARGV[1] then
          return redis.call("DEL", KEYS[1])
        else
          return 0
        end
        `,
        {
          keys: [key],
          arguments: [token],
        }
      );
    } catch (error) {
      console.error("Failed to release restaurant lock:", error);
    }
  }
};