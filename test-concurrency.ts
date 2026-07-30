// test-concurrency.ts
// Concurrent Ticket Processing Test — Simulates simultaneous ticket submission race conditions
import { aiOrchestrator } from './lib/ai/orchestrator';
import { prisma } from './lib/prisma';

async function testConcurrencyRaceCondition() {
  console.log('⚡ Starting Concurrency Race Condition Test...\n');

  const store = await prisma.store.findUnique({ where: { store_id: 'STORE-001' } });
  const reporter = await prisma.user.findUnique({ where: { username: 'store_dallas' } });

  if (!store || !reporter) {
    console.error('❌ Missing seeded store or user in database');
    process.exit(1);
  }

  // Set provider capacity = 1 for testing
  const provider = await prisma.serviceProvider.findUnique({ where: { unique_company_id: 'PROV-001' } });
  if (provider) {
    await prisma.serviceProvider.update({
      where: { id: provider.id },
      data: { capacity_per_day: 1, current_load: 0 },
    });
    console.log(`🔧 Set ${provider.company_name} capacity = 1/1 for race condition test.`);
  }

  console.log('\n🚀 Triggering 2 CONCURRENT ticket processing requests at the exact same millisecond...\n');

  const ticket1Req = aiOrchestrator.processNewTicket({
    description: 'Walk-in freezer in aisle 4 leaking water and temperature at 45F.',
    location_in_store: 'Aisle 4',
    reporter_user_id: reporter.id,
    store_id: store.id,
  });

  const ticket2Req = aiOrchestrator.processNewTicket({
    description: 'Walk-in freezer in aisle 5 leaking water and temperature at 48F.',
    location_in_store: 'Aisle 5',
    reporter_user_id: reporter.id,
    store_id: store.id,
  });

  const [res1, res2] = await Promise.all([ticket1Req, ticket2Req]);

  console.log('\n📊 CONCURRENCY RESULTS:');
  console.log(`   Ticket 1 Assigned Provider: ${res1.assignedProvider}`);
  console.log(`   Ticket 2 Assigned Provider: ${res2.assignedProvider}`);

  // Re-verify provider current_load in database
  const updatedProvider = await prisma.serviceProvider.findUnique({ where: { unique_company_id: 'PROV-001' } });
  console.log(`\n🛡️ Verified Database State for ${updatedProvider?.company_name}:`);
  console.log(`   Current Load: ${updatedProvider?.current_load} / ${updatedProvider?.capacity_per_day}`);

  if (updatedProvider && updatedProvider.current_load <= updatedProvider.capacity_per_day) {
    console.log('\n🎉 SUCCESS: Database load remained strictly within capacity limits! Zero overbooking occurred.\n');
  } else {
    console.error('\n❌ FAILURE: Overbooking detected!');
  }

  // Reset capacity back to 5 for normal operation
  if (provider) {
    await prisma.serviceProvider.update({
      where: { id: provider.id },
      data: { capacity_per_day: 5, current_load: 0 },
    });
  }

  await prisma.$disconnect();
}

testConcurrencyRaceCondition();
