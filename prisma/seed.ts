// prisma/seed.ts
// =============================================================================
// DATABASE SEED SCRIPT
// =============================================================================
// This script populates the database with demo data for all user roles.
// Run with: npm run db:seed
//
// WHAT THIS CREATES:
// - 1 Admin user (system-wide access)
// - 1 Moderator user (manages stores and approves providers)
// - 1 Store Register user (reports maintenance issues)
// - 2 Service Provider users (technicians who fix issues)
// - 2 Stores (retail locations with GPS coordinates)
// - 3 Service Providers (companies with different skills)
// =============================================================================

import { PrismaClient, UserRole, UserRegistrationStatus, StoreStatus, ServiceProviderStatus } from '@prisma/client';

// We use bcryptjs to hash passwords before storing them in the database.
// NEVER store plain text passwords — always hash them.
// bcrypt adds a random "salt" to each password, so even identical passwords
// produce different hashes. This prevents rainbow table attacks.
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Helper function to hash passwords
// The "10" is the salt rounds — higher = more secure but slower.
// 10 is the standard for production apps.
async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

async function main() {
  console.log('🌱 Starting database seed...\n');

  // =========================================================================
  // STEP 1: Create Stores
  // =========================================================================
  // Stores represent physical retail locations.
  // Each store has GPS coordinates used later for distance-based routing.
  // The location_coordinates field is stored as JSON in PostgreSQL.

  console.log('🏪 Creating stores...');

  const store1 = await prisma.store.upsert({
    where: { store_id: 'STORE-001' },
    update: {},
    create: {
      name: 'Dallas Supercenter',
      store_id: 'STORE-001',
      address: '1234 Commerce Street',
      city: 'Dallas',
      state: 'Texas',
      zip_code: '75201',
      // GPS coordinates for Dallas, TX
      // These are used by the Routing Agent to calculate Haversine distance
      location_coordinates: { latitude: 32.7767, longitude: -96.7970 },
      status: StoreStatus.APPROVED,
    },
  });

  const store2 = await prisma.store.upsert({
    where: { store_id: 'STORE-002' },
    update: {},
    create: {
      name: 'Austin Neighborhood Market',
      store_id: 'STORE-002',
      address: '5678 Congress Avenue',
      city: 'Austin',
      state: 'Texas',
      zip_code: '78701',
      location_coordinates: { latitude: 30.2672, longitude: -97.7431 },
      status: StoreStatus.APPROVED,
    },
  });

  console.log(`  ✅ Created store: ${store1.name} (${store1.store_id})`);
  console.log(`  ✅ Created store: ${store2.name} (${store2.store_id})`);

  // =========================================================================
  // STEP 2: Create Service Providers
  // =========================================================================
  // Service Providers are companies/technicians who resolve maintenance issues.
  // KEY FIELDS:
  // - skills[]: Array of skill tags (e.g., ["Plumbing", "HVAC"])
  //   The Availability Agent matches these against ticket requirements.
  // - capacity_per_day: Maximum tickets a provider can handle per day.
  //   Prevents overloading a single technician.
  // - current_load: How many tickets are currently assigned today.
  //   Used to calculate remaining capacity.

  console.log('\n🔧 Creating service providers...');

  const provider1 = await prisma.serviceProvider.upsert({
    where: { unique_company_id: 'PROV-001' },
    update: {},
    create: {
      company_name: 'CoolTech HVAC Solutions',
      primary_location_address: '100 Industrial Blvd, Dallas, TX',
      // Provider location — used for Haversine distance calculation
      primary_location_coordinates: { latitude: 32.8000, longitude: -96.8100 },
      unique_company_id: 'PROV-001',
      // This provider specializes in cooling and refrigeration
      skills: ['HVAC', 'Refrigeration', 'Electrical'],
      capacity_per_day: 5,
      current_load: 0,
      status: ServiceProviderStatus.APPROVED,
    },
  });

  const provider2 = await prisma.serviceProvider.upsert({
    where: { unique_company_id: 'PROV-002' },
    update: {},
    create: {
      company_name: 'FixAll Maintenance Corp',
      primary_location_address: '200 Main Street, Austin, TX',
      primary_location_coordinates: { latitude: 30.2700, longitude: -97.7500 },
      unique_company_id: 'PROV-002',
      // General maintenance provider — handles a wide range of issues
      skills: ['Plumbing', 'General Maintenance', 'Electrical'],
      capacity_per_day: 8,
      current_load: 0,
      status: ServiceProviderStatus.APPROVED,
    },
  });

  const provider3 = await prisma.serviceProvider.upsert({
    where: { unique_company_id: 'PROV-003' },
    update: {},
    create: {
      company_name: 'TechServ IT Solutions',
      primary_location_address: '300 Tech Drive, Dallas, TX',
      primary_location_coordinates: { latitude: 32.7900, longitude: -96.8000 },
      unique_company_id: 'PROV-003',
      skills: ['IT Support', 'POS Systems', 'Network'],
      capacity_per_day: 6,
      current_load: 0,
      status: ServiceProviderStatus.APPROVED,
    },
  });

  console.log(`  ✅ Created provider: ${provider1.company_name} — Skills: ${provider1.skills.join(', ')}`);
  console.log(`  ✅ Created provider: ${provider2.company_name} — Skills: ${provider2.skills.join(', ')}`);
  console.log(`  ✅ Created provider: ${provider3.company_name} — Skills: ${provider3.skills.join(', ')}`);

  // =========================================================================
  // STEP 3: Create Users
  // =========================================================================
  // Users have ROLES that determine what they can access.
  // This is called Role-Based Access Control (RBAC).
  //
  // ROLE HIERARCHY:
  // ┌──────────────────────┐
  // │   ADMIN              │ → Full system access, manage everything
  // ├──────────────────────┤
  // │   MODERATOR          │ → Manages specific stores, approves providers
  // ├──────────────────────┤
  // │   STORE_REGISTER     │ → Reports issues for their assigned store
  // ├──────────────────────┤
  // │   SERVICE_PROVIDER   │ → Receives and resolves assigned tickets
  // └──────────────────────┘

  console.log('\n👤 Creating users...');

  // --- Admin User ---
  // Can access all stores, all providers, all tickets
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      email: 'admin@smartrouting.com',
      password_hash: await hashPassword('admin123'),
      role: UserRole.ADMIN,
      registration_status: UserRegistrationStatus.APPROVED,
    },
  });

  // --- Moderator User ---
  // Can only manage their assigned stores
  // Links to store via the moderated_stores relation
  const moderator = await prisma.user.upsert({
    where: { username: 'moderator_dallas' },
    update: {},
    create: {
      username: 'moderator_dallas',
      email: 'moderator@smartrouting.com',
      password_hash: await hashPassword('moderator123'),
      phone_number: '555-0100',
      role: UserRole.MODERATOR,
      registration_status: UserRegistrationStatus.APPROVED,
    },
  });

  // Link moderator to Dallas store
  await prisma.store.update({
    where: { id: store1.id },
    data: { moderator_user_id: moderator.id },
  });

  // --- Store Register User ---
  // Can only report issues for their assigned store
  const storeRegister = await prisma.user.upsert({
    where: { username: 'store_dallas' },
    update: {},
    create: {
      username: 'store_dallas',
      email: 'store@smartrouting.com',
      password_hash: await hashPassword('store123'),
      phone_number: '555-0200',
      role: UserRole.STORE_REGISTER,
      registration_status: UserRegistrationStatus.APPROVED,
      associated_store_id: store1.id,
    },
  });

  // --- Service Provider Users ---
  // Linked to their provider company via associated_provider_id
  const techUser1 = await prisma.user.upsert({
    where: { username: 'tech_john' },
    update: {},
    create: {
      username: 'tech_john',
      email: 'john@cooltech.com',
      password_hash: await hashPassword('tech123'),
      phone_number: '555-0300',
      role: UserRole.SERVICE_PROVIDER_USER,
      registration_status: UserRegistrationStatus.APPROVED,
      associated_provider_id: provider1.id,
    },
  });

  const techUser2 = await prisma.user.upsert({
    where: { username: 'tech_sarah' },
    update: {},
    create: {
      username: 'tech_sarah',
      email: 'sarah@fixall.com',
      password_hash: await hashPassword('tech123'),
      phone_number: '555-0400',
      role: UserRole.SERVICE_PROVIDER_USER,
      registration_status: UserRegistrationStatus.APPROVED,
      associated_provider_id: provider2.id,
    },
  });

  console.log(`  ✅ Admin:    ${admin.username} / admin123`);
  console.log(`  ✅ Moderator: ${moderator.username} / moderator123`);
  console.log(`  ✅ Store:     ${storeRegister.username} / store123`);
  console.log(`  ✅ Tech:      ${techUser1.username} / tech123`);
  console.log(`  ✅ Tech:      ${techUser2.username} / tech123`);

  console.log('\n✨ Database seeded successfully!\n');
  console.log('Demo Accounts:');
  console.log('─────────────────────────────────────');
  console.log('  Admin:     admin / admin123');
  console.log('  Moderator: moderator_dallas / moderator123');
  console.log('  Store:     store_dallas / store123');
  console.log('  Tech:      tech_john / tech123');
  console.log('  Tech:      tech_sarah / tech123');
  console.log('─────────────────────────────────────\n');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
