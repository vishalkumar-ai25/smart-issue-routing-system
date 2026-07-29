// lib/auth.ts
// =============================================================================
// NEXTAUTH & ROLE-BASED ACCESS CONTROL (RBAC) CONFIGURATION
// =============================================================================
// This file configures NextAuth.js with a Credentials Provider.
// It handles user authentication, password verification via bcrypt, and
// embedding Role-Based Access Control (RBAC) user claims into JWT tokens.
// =============================================================================

import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { UserRole } from '@prisma/client';

export const authOptions: NextAuthOptions = {
  // Use JSON Web Tokens (JWT) for session management instead of database sessions
  session: {
    strategy: 'jwt',
  },
  pages: {
    signIn: '/login', // Custom login page URL
  },
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        username: { label: 'Username', type: 'text', placeholder: 'admin' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          throw new Error('Please enter your username and password');
        }

        // 1. Fetch user from PostgreSQL database
        const user = await prisma.user.findUnique({
          where: { username: credentials.username },
          include: {
            store: true,
            service_provider: true,
          },
        });

        // 2. Verify user existence and account status
        if (!user || !user.is_active) {
          throw new Error('Invalid username or account is deactivated');
        }

        // 3. Compare password hash using bcrypt
        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.password_hash
        );

        if (!isPasswordValid) {
          throw new Error('Invalid password');
        }

        // 4. Return user object to be encoded into JWT
        return {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          associated_store_id: user.associated_store_id,
          associated_provider_id: user.associated_provider_id,
        };
      },
    }),
  ],
  callbacks: {
    // The jwt callback is triggered whenever a JWT token is created or updated
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        token.role = user.role;
        token.associated_store_id = user.associated_store_id;
        token.associated_provider_id = user.associated_provider_id;
      }
      return token;
    },
    // The session callback is triggered whenever a session is checked on client or server
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.username = token.username as string;
        session.user.role = token.role as UserRole;
        session.user.associated_store_id = token.associated_store_id as string | null;
        session.user.associated_provider_id = token.associated_provider_id as string | null;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};
