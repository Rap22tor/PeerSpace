import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents } from "../../../shared/socketTypes";

// One shared connection for the whole app. Connecting and disconnecting is handled in AuthContext, since
// live updates are only required when signed in
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({ autoConnect: false });
