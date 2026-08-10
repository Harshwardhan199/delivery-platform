const { Server } = require("socket.io");
const { verifyAccessToken } = require("./utils/jwt");

let io = null;

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: "http://localhost:5173",
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.split(" ")[1];

    if (token) {
      try {
        const decoded = verifyAccessToken(token);
        socket.user = decoded;
      } catch (err) {
        console.warn("Socket auth warning:", err.message);
      }
    }
    next();
  });

  io.on("connection", (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user.id}`);
      if (socket.user.role === "DELIVERY_PARTNER") {
        socket.join("delivery_partners");
      }
    }

    socket.on("authenticate", (token) => {
      if (token) {
        try {
          const decoded = verifyAccessToken(token);
          socket.user = decoded;
          socket.join(`user:${socket.user.id}`);
          if (socket.user.role === "DELIVERY_PARTNER") {
            socket.join("delivery_partners");
          }
        } catch (err) {
          console.warn("Socket re-auth warning:", err.message);
        }
      }
    });

    socket.on("disconnect", () => {
      // Disconnect cleanup if necessary
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error("Socket.io has not been initialized!");
  }
  return io;
};

module.exports = { initSocket, getIO };
