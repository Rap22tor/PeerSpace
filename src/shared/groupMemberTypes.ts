export interface ApprovedGroupMemberItem {
  user_id: number;
  username: string;
  role: "admin" | "member";
  joined_at: string;
}

export interface PendingMembershipRequestItem {
  membership_id: number;
  group_id: number;
  user_id: number;
  username: string;
  status: "pending";
  // when the request was sent
  joined_at: string;
}

// response body of GET /api/groups/:id/requests
export interface JoinRequestListResponse {
  requests: PendingMembershipRequestItem[];
}

// response body of POST /api/groups/:id/join and POST /api/groups/:id/requests/:userId/approve.
// "approved" means member right away (public group), "pending" means an admin has to approve.
export interface MembershipStatusResponse {
  status: "approved" | "pending";
}
