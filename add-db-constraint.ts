// add-db-constraint.ts
// Enforces database-level CHECK constraint on service_providers table
import { prisma } from './lib/prisma';

async function addDatabaseCheckConstraint() {
  console.log('🛡️ Applying PostgreSQL CHECK constraint for provider max capacity...');

  try {
    // Add CHECK constraint to database table
    await prisma.$executeRawUnsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'check_max_capacity'
        ) THEN
          ALTER TABLE service_providers 
          ADD CONSTRAINT check_max_capacity 
          CHECK (current_load <= capacity_per_day);
        END IF;
      END $$;
    `);

    console.log('✅ PostgreSQL CHECK constraint (check_max_capacity) successfully enforced!');
  } catch (error) {
    console.error('❌ Failed to apply DB constraint:', error);
  } finally {
    await prisma.$disconnect();
  }
}

addDatabaseCheckConstraint();
