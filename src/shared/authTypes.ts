// Server only: a users row, including the password hash.
export interface AuthUser {
  user_id: number;
  username: string;
  email: string;
  password_hash: string;
  created_at: string;
}

// The signed-in user as the auth endpoints send it: { user: { id, email, username } }.
export interface CurrentUser {
  id: number;
  username: string;
  email: string;
}
