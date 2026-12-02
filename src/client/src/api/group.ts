import { del, get, post, put } from "../backendRaw";
import type {
  CreateGroupRequest,
  UpdateGroupRequest,
} from "../../../shared/groupSchemas";
import type {
  JoinRequestListResponse,
  MembershipStatusResponse,
  PendingMembershipRequestItem,
} from "../../../shared/groupMemberTypes";
import type {
  CatalogGroupItem,
  CreateGroupResponse,
  GroupDetail,
  GroupDetailResponse,
  GroupListResponse,
  GroupWithMembership,
  MyGroupsResponse,
  UpdateGroupResponse,
  UserGroupCardItem,
} from "../../../shared/groupTypes";

export type { CreateGroupRequest, UpdateGroupRequest };

export interface GroupListFilters {
  q?: string;
  isPrivate?: boolean;
}

export async function fetchGroups(
  filters: GroupListFilters = {},
): Promise<CatalogGroupItem[]> {
  let isPrivateParam: number | undefined;
  if (filters.isPrivate !== undefined) {
    isPrivateParam = filters.isPrivate ? 1 : 0;
  }

  const response = await get<GroupListResponse>("/groups", {
    q: filters.q,
    isPrivate: isPrivateParam,
  });
  return response.groups;
}

export async function fetchMyGroups(): Promise<UserGroupCardItem[]> {
  const response = await get<MyGroupsResponse>("/groups/me");
  return response.groups;
}

export async function fetchGroupById(groupId: number): Promise<GroupDetail> {
  const response = await get<GroupDetailResponse>(`/groups/${groupId}`);
  return response.group;
}

export async function createGroup(
  input: CreateGroupRequest,
): Promise<GroupWithMembership> {
  const response = await post<CreateGroupResponse>("/groups", input);
  return response.group;
}

export async function updateGroup(
  groupId: number,
  input: UpdateGroupRequest,
): Promise<GroupWithMembership> {
  const response = await put<UpdateGroupResponse>(`/groups/${groupId}`, input);
  return response.group;
}

export async function deleteGroup(groupId: number): Promise<void> {
  await del<null>(`/groups/${groupId}`);
}

// creates a pending request for private groups, joins a public one
export async function joinGroup(
  groupId: number,
): Promise<"approved" | "pending"> {
  const response = await post<MembershipStatusResponse>(
    `/groups/${groupId}/join`,
  );
  return response.status;
}

export async function fetchJoinRequests(
  groupId: number,
): Promise<PendingMembershipRequestItem[]> {
  const response = await get<JoinRequestListResponse>(
    `/groups/${groupId}/requests`,
  );
  return response.requests;
}

export async function approveJoinRequest(
  groupId: number,
  userId: number,
): Promise<void> {
  await post<MembershipStatusResponse>(
    `/groups/${groupId}/requests/${userId}/approve`,
  );
}

export async function removeMember(
  groupId: number,
  userId: number,
): Promise<void> {
  await del<null>(`/groups/${groupId}/members/${userId}`);
}
