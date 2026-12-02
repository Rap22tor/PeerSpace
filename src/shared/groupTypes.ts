import type { ApprovedGroupMemberItem } from "./groupMemberTypes";

// basic type
export interface GroupSummary {
  group_id: number;
  title: string;
  tags?: string | null;
  description?: string | null;
  is_private: number;
  max_capacity: number;
  owner_id: number;
  created_at: string;
}

// null means the user has no membership or request
export type MembershipStatus = "approved" | "pending" | null;

// Catalog item for HomePage: group fields + approved members count + current user's status
// used in fetchGroups(), getGroups()
export interface CatalogGroupItem extends GroupSummary {
  member_count: number;
  membership_status: MembershipStatus;
}

// Detailed group payload returned by GET /api/groups/:id (never includes invite_code).
export interface GroupDetail extends GroupSummary {
  member_count: number;
  members: ApprovedGroupMemberItem[];
  // The current user's own status. `members` only lists approved members.
  membership_status: MembershipStatus;
}

// User group item for GroupsPage: membership fields + approved member count
export interface UserGroupCardItem extends UserGroupItem {
  member_count: number;
}

// TO DELETE LATER (?)
// Caralogue item for My Groups Page
// used in getUserGroups() (membership status = "approved")
export interface UserGroupItem extends GroupSummary {
  role: "admin" | "member";
  status: "approved" | "pending";
  joined_at: string;
}

// basic group info + membership info (role, request status, joined_at datetime)
// for getGroupWithUserMembership, so null is necessary if User is not in the group
export interface GroupWithMembership extends GroupSummary {
  role?: "admin" | "member" | null;
  status?: "approved" | "pending" | null;
}

// can be used for creating new group
export interface CreateGroupInput {
  title: string;
  description?: string | null;
  tags?: string | null;
  isPrivate: number;
  maxCapacity: number;
  inviteCode: string;
  ownerId: number;
}

// response body of GET /api/groups, shared so server and client agree on it
export interface GroupListResponse {
  groups: CatalogGroupItem[];
}

// response body of GET /api/groups/me
export interface MyGroupsResponse {
  groups: UserGroupCardItem[];
}

// response body of GET /api/groups/:id
export interface GroupDetailResponse {
  group: GroupDetail;
}

// response body of POST /api/groups: the new group with the creator's membership
export interface CreateGroupResponse {
  group: GroupWithMembership;
}

// response body of PUT /api/groups/:id: the changed group with the editor's membership
export interface UpdateGroupResponse {
  group: GroupWithMembership;
}

// can be used for updating group info
export interface UpdateGroupMetadataInput {
  title: string;
  description?: string | null;
  tags?: string | null;
  maxCapacity: number;
  isPrivate: number;
}
