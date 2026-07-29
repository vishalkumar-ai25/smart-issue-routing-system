// test-ai-orchestrator.ts
// E2E Test Script for AI Multi-Agent Pipeline & Escalation Engine
import { aiOrchestrator } from './lib/ai/orchestrator';
import { escalationAgent } from './lib/ai/agents/escalation-agent';
import { prisma } from './lib/prisma';

async function runAIPipelineTests() {
  console.log('🤖 Starting End-to-End AI Multi-Agent Pipeline Verification...\n');

  // Fetch test store and reporter user
  const store = await prisma.store.findUnique({ where: { store_id: 'STORE-001' } });
  const reporter = await prisma.user.findUnique({ where: { username: 'store_dallas' } });

  if (!store || !reporter) {
    console.error('❌ Missing seeded store or user in database');
    process.exit(1);
  }

  const testCases = [
    {
      name: 'Test Case 1: Critical Freezer Failure (Cold Storage)',
      description: 'Walk-in freezer in bakery section is leaking water and temperature rose to 46F.',
      location: 'Aisle 4 - Bakery Freezer Unit #2',
    },
    {
      name: 'Test Case 2: POS System Outage (IT Support)',
      description: 'POS Register #3 screen is completely frozen and receipt printer disconnected.',
      location: 'Front Checkout - Register 3',
    },
    {
      name: 'Test Case 3: Door Sensor Maintenance (General)',
      description: 'Main entrance sliding glass door sensor is sticking and opening slowly.',
      location: 'Store Front Entrance',
    },
  ];

  for (const test of testCases) {
    console.log(`----------------------------------------------------------------`);
    console.log(`📌 ${test.name}`);
    console.log(`   Description: "${test.description}"`);
    console.log(`----------------------------------------------------------------`);

    const result = await aiOrchestrator.processNewTicket({
      description: test.description,
      location_in_store: test.location,
      reporter_user_id: reporter.id,
      store_id: store.id,
    });

    const score = result.routingScore ? (result.routingScore * 100).toFixed(1) : 'N/A';

    console.log(`\n  📊 PIPELINE RESULTS:`);
    console.log(`     Category:        ${result.classification.category} (${result.classification.subcategory})`);
    console.log(`     Priority:        ${result.classification.priority}`);
    console.log(`     SLA Deadline:    ${result.ticket.sla_deadline.toISOString()}`);
    console.log(`     Assigned To:     ${result.assignedProvider || 'Unassigned'} (Score: ${score}/100)`);
    console.log(`     Reasoning:       ${result.reasoning || 'N/A'}\n`);
  }

  // Test Escalation Monitor Scan
  console.log('================================================================');
  console.log('⏱️ Testing Escalation Agent SLA Monitor Scan...');
  console.log('================================================================');
  const escalations = await escalationAgent.checkAndEscalateBreachedTickets();
  console.log(`  ✅ SLA Scan Complete. Total Breached Escalations logged: ${escalations.length}`);

  await prisma.$disconnect();
}

runAIPipelineTests();
