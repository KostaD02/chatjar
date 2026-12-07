export type UserRole = 'user' | 'admin';

export interface UserSummary {
  id: string;
  username: string;
  role: UserRole;
  createdAt: string;
}

export interface UserPage {
  users: UserSummary[];
  hasMore: boolean;
}
