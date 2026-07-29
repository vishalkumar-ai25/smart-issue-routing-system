// app/api/tickets/route.ts
// =============================================================================
// TICKETS API ROUTE (POST / GET) WITH AI ORCHESTRATION
// =============================================================================

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { TicketStatus, UserRole } from '@prisma/client';
import { z } from 'zod';
import { aiOrchestrator } from '@/lib/ai/orchestrator';

const createTicketSchema = z.object({
  description: z.string().min(5, 'Description must be at least 5 characters'),
  location_in_store: z.string().min(2, 'Location in store is required'),
  qr_asset_id: z.string().optional(),
  store_id: z.string().optional(),
});

// GET /api/tickets — List Tickets (Role Filtered)
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { role, associated_store_id, associated_provider_id } = session.user;
    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get('status') as TicketStatus | null;

    let whereClause: any = {};

    if (statusFilter) {
      whereClause.status = statusFilter;
    }

    if (role === UserRole.STORE_REGISTER) {
      if (!associated_store_id) {
        return NextResponse.json({ error: 'Store user has no associated store' }, { status: 400 });
      }
      whereClause.store_id = associated_store_id;
    } else if (role === UserRole.SERVICE_PROVIDER_USER) {
      if (!associated_provider_id) {
        return NextResponse.json({ error: 'Provider user has no associated provider' }, { status: 400 });
      }
      whereClause.assigned_provider_id = associated_provider_id;
    }

    const tickets = await prisma.ticket.findMany({
      where: whereClause,
      include: {
        store: { select: { name: true, store_id: true, city: true } },
        reporter: { select: { username: true, email: true } },
        assigned_provider: { select: { company_name: true, unique_company_id: true } },
        escalations: true,
      },
      orderBy: { created_at: 'desc' },
    });

    return NextResponse.json({ tickets });
  } catch (error) {
    console.error('Error fetching tickets:', error);
    return NextResponse.json({ error: 'Failed to fetch tickets' }, { status: 500 });
  }
}

// POST /api/tickets — Process ticket via AI Orchestrator
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const validatedData = createTicketSchema.parse(body);

    let targetStoreId = session.user.associated_store_id;

    if (session.user.role === UserRole.ADMIN || session.user.role === UserRole.MODERATOR) {
      if (validatedData.store_id) {
        targetStoreId = validatedData.store_id;
      }
    }

    if (!targetStoreId) {
      return NextResponse.json(
        { error: 'Store ID is required for creating a ticket' },
        { status: 400 }
      );
    }

    // Trigger AI Orchestrator Pipeline
    const result = await aiOrchestrator.processNewTicket({
      description: validatedData.description,
      location_in_store: validatedData.location_in_store,
      qr_asset_id: validatedData.qr_asset_id,
      reporter_user_id: session.user.id,
      store_id: targetStoreId,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Error creating ticket:', error);
    return NextResponse.json({ error: 'Failed to process ticket via AI Orchestrator' }, { status: 500 });
  }
}
