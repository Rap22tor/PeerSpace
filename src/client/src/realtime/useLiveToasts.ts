import { useEffect } from "react";
import { useToast } from "../toast/ToastContext";
import { socket } from "./socket";

// Toasts for live events that can arrive on any page. Kicked needs its payload, so these listen directly.
export function useLiveToasts(): void {
  const { showToast } = useToast();

  useEffect(() => {
    function handleKicked(data: { groupId: number; groupName: string }) {
      showToast(`You were removed from ${data.groupName}.`);
    }
    function handleApproved() {
      showToast("Your request to join a group was approved.");
    }
    function handleDeclined() {
      showToast("Your request to join a group was declined.");
    }

    socket.on("kicked", handleKicked);
    socket.on("join request approved", handleApproved);
    socket.on("join request declined", handleDeclined);

    return () => {
      socket.off("kicked", handleKicked);
      socket.off("join request approved", handleApproved);
      socket.off("join request declined", handleDeclined);
    };
  }, [showToast]);
}
