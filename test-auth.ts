// test-auth.ts
// Test authentication logic against seeded database users
import { prisma } from './lib/prisma';
import bcrypt from 'bcryptjs';

async function testAuthentication() {
  console.log('🔐 Testing Authentication & RBAC user lookup...\n');

  const testAccounts = [
    { username: 'admin', pass: 'admin123', expectedRole: 'ADMIN' },
    { username: 'moderator_dallas', pass: 'moderator123', expectedRole: 'MODERATOR' },
    { username: 'store_dallas', pass: 'store123', expectedRole: 'STORE_REGISTER' },
    { username: 'tech_john', pass: 'tech123', expectedRole: 'SERVICE_PROVIDER_USER' },
    { username: 'invalid_user', pass: 'wrongpass', expectedRole: 'NONE' }
  ];

  for (const acc of testAccounts) {
    const user = await prisma.user.findUnique({
      where: { username: acc.username }
    });

    if (!user) {
      if (acc.expectedRole === 'NONE') {
        console.log(`✅ Passed: User '${acc.username}' correctly not found.`);
      } else {
        console.log(`❌ Failed: User '${acc.username}' should exist.`);
      }
      continue;
    }

    const isValid = await bcrypt.compare(acc.pass, user.password_hash);
    if (isValid && user.role === acc.expectedRole) {
      console.log(`✅ Auth Success: ${user.username} → Role: [${user.role}] | Store: ${user.associated_store_id || 'N/A'} | Provider: ${user.associated_provider_id || 'N/A'}`);
    } else {
      console.log(`❌ Auth Failed for ${user.username}`);
    }
  }

  await prisma.$disconnect();
}

testAuthentication();
