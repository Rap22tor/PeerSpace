import { useEffect } from "react";
import type { ServerToClientEvents } from "../../../shared/socketTypes";
import { socket } from "./socket";

type SocketEventName = keyof ServerToClientEvents;

// Calls onEvent each time the named event arrives, until the component unmounts.
// onEvent must keep its identity (useCallback), otherwise the listener is re-attached on every render.
export function useSocketEvent(eventName: SocketEventName, onEvent: () => void): void {
  useEffect(() => {
    socket.on(eventName, onEvent);

    return () => {
      socket.off(eventName, onEvent);
    };
  }, [eventName, onEvent]);
}
