export interface ClientToServerEvents {
  "join group": (groupId: number) => void;
  "leave group": (groupId: number) => void;
}

export interface ServerToClientEvents {
  "comments changed": () => void;
  "members changed": () => void;
  "group changed": () => void;
  "group deleted": (data: { groupId: number; groupName: string }) => void;
  "join requests changed": () => void;
  "join request approved": (data: { groupId: number }) => void;
  "join request declined": (data: { groupId: number }) => void;
  kicked: (data: { groupId: number; groupName: string }) => void;
}
