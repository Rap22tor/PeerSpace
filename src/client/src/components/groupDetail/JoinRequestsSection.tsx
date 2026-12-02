import { useEffect, useRef, useState } from "react";
import type { PendingMembershipRequestItem } from "../../../../shared/groupMemberTypes";
import { approveJoinRequest, fetchJoinRequests, removeMember } from "../../api/group";
import { getFormErrorMessage } from "../../auth/errors";
import { useReload } from "../../hooks/useReload";
import { useSocketEvent } from "../../realtime/useSocketEvent";
import { useToast } from "../../toast/ToastContext";
import { Avatar } from "../Avatar";
import { RowActionButton } from "./RowActionButton";

interface JoinRequestsSectionProps {
  groupId: number;
  isPrivate: boolean;
  onApproved: () => void; // callback after request approval
}

// Admins only
export function JoinRequestsSection({ groupId, isPrivate, onApproved }: JoinRequestsSectionProps) {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<PendingMembershipRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reloadCount, reloadRequests] = useReload();
  // Requests whose approve or decline is still being sent
  const handlingUserIds = useRef(new Set<number>());

  useEffect(() => {
    let cancelled = false;

    fetchJoinRequests(groupId)
      .then((loadedRequests) => {
        if (!cancelled) {
          setRequests(loadedRequests);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          showToast(getFormErrorMessage(err));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [groupId, reloadCount, showToast]);

  useSocketEvent("join requests changed", reloadRequests);

  // Takes a handled request out of the list shown here
  function removeFromList(userId: number) {
    setRequests((current) => {
      return current.filter((request) => {
        return request.user_id !== userId;
      });
    });
  }

  async function handleApprove(request: PendingMembershipRequestItem) {
    // A double click (or approve and decline at once) must not send a second request
    if (handlingUserIds.current.has(request.user_id)) {
      return;
    }
    handlingUserIds.current.add(request.user_id);
    try {
      await approveJoinRequest(groupId, request.user_id);
      showToast(`${request.username} is now a member.`);
      removeFromList(request.user_id);
      onApproved();
    } catch (err) {
      showToast(getFormErrorMessage(err));
    } finally {
      handlingUserIds.current.delete(request.user_id);
    }
  }

  async function handleDecline(request: PendingMembershipRequestItem) {
    if (handlingUserIds.current.has(request.user_id)) {
      return;
    }
    handlingUserIds.current.add(request.user_id);
    try {
      // Declining deletes the pending membership, same endpoint as removing a member
      await removeMember(groupId, request.user_id);
      showToast(`Request from ${request.username} declined.`);
      removeFromList(request.user_id);
    } catch (err) {
      showToast(getFormErrorMessage(err));
    } finally {
      handlingUserIds.current.delete(request.user_id);
    }
  }

  if (!isPrivate && requests.length === 0) {
    // not required for public groups
    return null;
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-lg font-medium">Join requests</h2>
        <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-muted">
          {requests.length}
        </span>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted">Loading requests…</p>
      ) : requests.length === 0 ? (
        <p className="text-sm text-muted">No open requests.</p>
      ) : (
        <ul className="divide-y divide-line">
          {requests.map((request) => {
            return (
              <li key={request.user_id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={request.username} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{request.username}</p>
                    <p className="text-xs text-muted">Requested {new Date(request.joined_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex gap-2 pl-9">
                  <RowActionButton
                    onClick={() => {
                      void handleApprove(request);
                    }}
                  >
                    Approve
                  </RowActionButton>
                  <RowActionButton
                    tone="danger"
                    onClick={() => {
                      void handleDecline(request);
                    }}
                  >
                    Decline
                  </RowActionButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
