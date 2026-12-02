import type { IncomingMessage, Server as HttpServer, ServerResponse } from "node:http";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { Server } from "socket.io";
import type { ClientToServerEvents, ServerToClientEvents } from "../shared/socketTypes";
import type { Db } from "./db/database";
import { getAdminUserIds, getGroupMembers } from "./repositories/groupMemberRepository";
import { getGroupForCommentAccess } from "./repositories/groupRepository";

type RealtimeServer = Server<ClientToServerEvents, ServerToClientEvents>;

// Stays undefined until initRealtime() runs, so the notify helpers do nothing in tests.
let io: RealtimeServer | undefined;

function userRoom(userId: number): string {
  return `user:${userId}`;
}

function groupRoom(groupId: number): string {
  return `group:${groupId}`;
}

// The handshake request carries the same session cookie as the HTTP requests.
function getSessionUserId(request: IncomingMessage): number | undefined {
  return (request as Request).session?.userId;
}

function isValidGroupId(groupId: unknown): groupId is number {
  return typeof groupId === "number" && Number.isInteger(groupId) && groupId > 0;
}

export function initRealtime(httpServer: HttpServer, sessionMiddleware: RequestHandler, db: Db): void {
  io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer);

  // Share the Express session with Socket.IO, so the server knows who is connecting.
  io.engine.use((req: IncomingMessage, res: ServerResponse, next: NextFunction) => {
    sessionMiddleware(req as Request, res as Response, next);
  });

  // Connections without a signed-in session are refused.
  io.use((socket, next) => {
    if (getSessionUserId(socket.request) === undefined) {
      next(new Error("Not signed in"));
      return;
    }
    next();
  });

  // Runs once for every new connection, like io.on("connection") in the lecture.
  io.on("connection", (socket) => {
    const userId = getSessionUserId(socket.request);
    if (userId === undefined) {
      return;
    }

    // Personal room: updates that only this user should get (kicked, request approved or declined).
    void socket.join(userRoom(userId));

    // Group room: comment updates. Same visibility rule as GET /api/groups/:id/comments.
    socket.on("join group", (groupId) => {
      if (!isValidGroupId(groupId)) {
        return;
      }
      if (getGroupForCommentAccess(db, groupId, userId) === undefined) {
        return;
      }
      void socket.join(groupRoom(groupId));
    });

    socket.on("leave group", (groupId) => {
      if (!isValidGroupId(groupId)) {
        return;
      }
      void socket.leave(groupRoom(groupId));
    });
  });
}

// Sends an event to everyone currently viewing the group.
export function notifyGroup<E extends keyof ServerToClientEvents>(
  groupId: number,
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
): void {
  io?.to(groupRoom(groupId)).emit(event, ...args);
}

// Sends an event to every open browser tab of one user.
export function notifyUser<E extends keyof ServerToClientEvents>(
  userId: number,
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
): void {
  io?.to(userRoom(userId)).emit(event, ...args);
}

// Tells all admins of the group that their join request list changed.
export function notifyGroupAdminsOfRequests(db: Db, groupId: number): void {
  if (!io) {
    return;
  }
  for (const adminId of getAdminUserIds(db, groupId)) {
    io.to(userRoom(adminId)).emit("join requests changed");
  }
}

// Removes a user's open tabs from the group room, so they stop getting comment updates.
export function removeUserFromGroupRoom(userId: number, groupId: number): void {
  void io?.in(userRoom(userId)).socketsLeave(groupRoom(groupId));
}

// Only approved members may stay in a private group's room. Used when a group becomes private.
export function removeNonMembersFromGroupRoom(db: Db, groupId: number): void {
  if (!io) {
    return;
  }
  const memberRooms = getGroupMembers(db, groupId).map((member) => {
    return userRoom(member.user_id);
  });
  void io.in(groupRoom(groupId)).except(memberRooms).socketsLeave(groupRoom(groupId));
}

// Tells everyone viewing the group and all its members (except the one who deleted it) that it's gone,
// then empties its room. Each tab gets the event once, even when it is in several of these rooms.
export function notifyGroupDeleted(groupId: number, groupName: string, memberIds: number[], deletedBy: number): void {
  if (!io) {
    return;
  }
  const rooms = memberIds.map((memberId) => {
    return userRoom(memberId);
  });
  rooms.push(groupRoom(groupId));
  io.to(rooms).except(userRoom(deletedBy)).emit("group deleted", { groupId, groupName });
  void io.socketsLeave(groupRoom(groupId));
}

// Closes every live connection of a user, for example after they sign out.
export function disconnectUser(userId: number): void {
  void io?.in(userRoom(userId)).disconnectSockets(true);
}
