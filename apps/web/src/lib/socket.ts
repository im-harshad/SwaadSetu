import { io, type Socket } from "socket.io-client";
import { SOCKET_BASE_URL } from "./api";

export function createStaffSocket(): Socket {
  return io(SOCKET_BASE_URL, {
    withCredentials: true,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
  });
}

export function createCustomerSocket(tableSessionToken: string): Socket {
  return io(SOCKET_BASE_URL, {
    withCredentials: true,
    auth: { tableSessionToken },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
  });
}
