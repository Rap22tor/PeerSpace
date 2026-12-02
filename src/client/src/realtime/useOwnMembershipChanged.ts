import { useSocketEvent } from "./useSocketEvent";

// The signed-in user's own membership changed: a request was approved or declined, they were removed,
// or the group was deleted.
export function useOwnMembershipChanged(onChange: () => void): void {
  useSocketEvent("join request approved", onChange);
  useSocketEvent("join request declined", onChange);
  useSocketEvent("kicked", onChange);
  useSocketEvent("group deleted", onChange);
}
