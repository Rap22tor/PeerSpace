import { useCallback, useEffect } from "react";
import { socket } from "./socket";
import { useSocketEvent } from "./useSocketEvent";

// Keeps this tab in the live room of one group, so it gets that group's comment and member updates.
export function useGroupRoom(groupId: number): void {
  const joinRoom = useCallback(() => {
    socket.emit("join group", groupId);
  }, [groupId]);

  useEffect(() => {
    joinRoom();
    // Rooms belong to a connection, so join again after a reconnect
    socket.on("connect", joinRoom);

    return () => {
      socket.emit("leave group", groupId);
      socket.off("connect", joinRoom);
    };
  }, [groupId, joinRoom]);

  // An approved user may join a private group's room for the first time
  useSocketEvent("join request approved", joinRoom);
}
