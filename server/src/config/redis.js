const { createClient } = require("redis");

let redisClient;

const connectRedis = async () => {
  console.log("\nConnecting Redis...");

  const client = createClient({
    url: process.env.REDIS_URL,

    socket: {
      reconnectStrategy: false,
    },
  });

  client.on("error", (err) => {
    console.error("Redis Client Error:", err);
  });

  try {
    await client.connect();

    redisClient = client;

    console.log("Redis connected");
  } catch (err) {
    redisClient = null;

    console.error("Redis unavailable. Starting without Redis.");
  }
};

const getRedis = () => {
  return redisClient;
};

module.exports = { connectRedis, getRedis };