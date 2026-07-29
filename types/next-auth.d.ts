// types/next-auth.d.ts
import { UserRole } from '@prisma/client';
import NextAuth, { DefaultSession } from 'next-auth';

declare module 'next-auth' {
  interface User {
    id: string;
    username: string;
    role: UserRole;
    associated_store_id?: string | null;
    associated_provider_id?: string | null;
  }

  interface Session {
    user: {
      id: string;
      username: string;
      role: UserRole;
      associated_store_id?: string | null;
      associated_provider_id?: string | null;
    } & DefaultSession['user'];
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    username: string;
    role: UserRole;
    associated_store_id?: string | null;
    associated_provider_id?: string | null;
  }
}
