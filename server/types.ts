export type Role = 'user' | 'moderator' | 'admin' | 'owner';

export const ROLE_RANK: Record<Role, number> = {
  user: 1,
  moderator: 2,
  admin: 3,
  owner: 4,
};

export const ROLES: Role[] = ['user', 'moderator', 'admin', 'owner'];

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: string;
  emailVerified: boolean;
  createdAt: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      sessionId?: string;
      csrfToken?: string;
    }
  }
}
