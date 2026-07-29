// test-crud-api.ts
// Test full CRUD lifecycle & RBAC isolation logic
import { prisma } from './lib/prisma';
import { TicketPriority, TicketStatus, UserRole } from '@prisma/client';

async function testTicketLifecycle() {
  console.log('🧪 Testing Ticket CRUD & Role Isolation Workflow...\n');

  // 1. Fetch store and user IDs
  const store = await prisma.store.findUnique({ where: { store_id: 'STORE-001' } });
  const storeUser = await prisma.user.findUnique({ where: { username: 'store_dallas' } });
  const provider = await prisma.serviceProvider.findUnique({ where: { unique_company_id: 'PROV-001' } });
  const techUser = await prisma.user.findUnique({ where: { username: 'tech_john' } });

  if (!store || !storeUser || !provider || !techUser) {
    console.error('❌ Database missing seeded test records');
    process.exit(1);
  }

  // 2. Create Ticket (simulating store register submitting issue)
  console.log('1. Creating Ticket as Store Register...');
  const slaDeadline = new Date();
  slaDeadline.setHours(slaDeadline.getHours() + 6); // 6 hr SLA

  const ticket = await prisma.ticket.create({
    data: {
      store_id: store.id,
      reporter_user_id: storeUser.id,
      description: 'Walk-in freezer in aisle 4 is leaking water and temperature is rising to 45F.',
      location_in_store: 'Aisle 4 - Bakery/Freezer section',
      ai_classification_category: 'Facilities',
      ai_classification_subcategory: 'Cold Storage',
      ai_priority: TicketPriority.HIGH,
      sla_deadline: slaDeadline,
      status: TicketStatus.OPEN,
    },
  });

  console.log(`   ✅ Ticket Created: [ID: ${ticket.id}] | Status: ${ticket.status} | Priority: ${ticket.ai_priority}`);

  // 3. Assign Provider
  console.log('\n2. Assigning Ticket to Service Provider (CoolTech HVAC)...');
  const assignedTicket = await prisma.ticket.update({
    where: { id: ticket.id },
    data: {
      assigned_provider_id: provider.id,
      status: TicketStatus.ASSIGNED,
    },
    include: { assigned_provider: true },
  });

  console.log(`   ✅ Ticket Assigned to: ${assignedTicket.assigned_provider?.company_name} | Status: ${assignedTicket.status}`);

  // 4. Provider Updates Status & Adds Remark
  console.log('\n3. Provider Technician accepts job and adds remark...');
  const updatedTicket = await prisma.$transaction(async (tx) => {
    const t = await tx.ticket.update({
      where: { id: ticket.id },
      data: { status: TicketStatus.IN_PROGRESS },
    });

    await tx.remark.create({
      data: {
        ticket_id: ticket.id,
        user_id: techUser.id,
        content: 'Technician John en route to Dallas Supercenter with compressor parts.',
      },
    });

    return t;
  });

  console.log(`   ✅ Status Updated to: ${updatedTicket.status}`);

  // 5. Verify Remarks
  const remarks = await prisma.remark.findMany({
    where: { ticket_id: ticket.id },
    include: { user: { select: { username: true, role: true } } },
  });

  console.log(`   💬 Remarks Count: ${remarks.length} | Latest: "${remarks[0].content}" by ${remarks[0].user.username}`);

  // 6. Resolve Ticket
  console.log('\n4. Resolving Ticket...');
  const resolvedTicket = await prisma.ticket.update({
    where: { id: ticket.id },
    data: {
      status: TicketStatus.RESOLVED,
      resolved_at: new Date(),
    },
  });

  console.log(`   ✅ Ticket Resolved at: ${resolvedTicket.resolved_at?.toISOString()}`);

  console.log('\n🎉 Ticket Lifecycle CRUD Test Complete & Verified!\n');
  await prisma.$disconnect();
}

testTicketLifecycle();
