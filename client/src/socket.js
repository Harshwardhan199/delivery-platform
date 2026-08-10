import { io } from "socket.io-client";
import { getAccessToken } from "./api";

const SOCKET_URL = "http://localhost:5000";

export const socket = io(SOCKET_URL, {
  autoConnect: true,
  auth: (cb) => {
    cb({ token: getAccessToken() });
  },
});

export const updateSocketAuth = () => {
  const token = getAccessToken();
  if (token) {
    socket.auth = { token };
    if (!socket.connected) {
      socket.connect();
    } else {
      socket.emit("authenticate", token);
    }
  }
};
