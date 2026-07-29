// app/api/tickets/[id]/route.ts
// =============================================================================
// INDIVIDUAL TICKET API ROUTE (GET / PATCH)
// =============================================================================
// Handles single ticket fetching and status updates/assignments/remarks.
// =============================================================================

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { TicketStatus, UserRole } from '@prisma/client';
import { z } from 'zod';

const updateTicketSchema = z.object({
  status: z.nativeEnum(TicketStatus).optional(),
  assigned_provider_id: z.string().optional(),
  remark: z.string().optional(),
});

// GET /api/tickets/[id]
export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const ticket = await prisma.ticket.findUnique({
      where: { id: params.id },
      include: {
        store: true,
        reporter: { select: { id: true, username: true, email: true } },
        assigned_provider: true,
        assignments: {
          include: { service_provider: true },
          orderBy: { proposed_at: 'desc' },
        },
        escalations: true,
        remarks: {
          include: { user: { select: { username: true, role: true } } },
          orderBy: { created_at: 'asc' },
        },
      },
    });

    if (!ticket) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    // Role-Based Security Guard
    const { role, associated_store_id, associated_provider_id } = session.user;

    if (role === UserRole.STORE_REGISTER && ticket.store_id !== associated_store_id) {
      return NextResponse.json({ error: 'Forbidden: Access denied to other store tickets' }, { status: 403 });
    }

    if (role === UserRole.SERVICE_PROVIDER_USER && ticket.assigned_provider_id !== associated_provider_id) {
      return NextResponse.json({ error: 'Forbidden: Access denied to unassigned tickets' }, { status: 403 });
    }

    return NextResponse.json({ ticket });
  } catch (error) {
    console.error('Error fetching ticket details:', error);
    return NextResponse.json({ error: 'Failed to fetch ticket' }, { status: 500 });
  }
}

// PATCH /api/tickets/[id]
export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const validatedData = updateTicketSchema.parse(body);

    const ticket = await prisma.ticket.findUnique({
      where: { id: params.id },
    });

    if (!ticket) {
      return NextResponse.json({ error: 'Ticket not found' }, { status: 404 });
    }

    // Prepare update payload
    const updateData: any = {};

    if (validatedData.status) {
      updateData.status = validatedData.status;
      if (validatedData.status === TicketStatus.RESOLVED) {
        updateData.resolved_at = new Date();
      }
    }

    if (validatedData.assigned_provider_id) {
      updateData.assigned_provider_id = validatedData.assigned_provider_id;
      updateData.status = TicketStatus.ASSIGNED;
    }

    // Perform database transaction for ticket update and optional remark creation
    const updatedTicket = await prisma.$transaction(async (tx) => {
      const updated = await tx.ticket.update({
        where: { id: params.id },
        data: updateData,
        include: {
          store: true,
          assigned_provider: true,
        },
      });

      if (validatedData.remark) {
        await tx.remark.create({
          data: {
            ticket_id: params.id,
            user_id: session.user.id,
            content: validatedData.remark,
          },
        });
      }

      return updated;
    });

    return NextResponse.json({ ticket: updatedTicket });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Error updating ticket:', error);
    return NextResponse.json({ error: 'Failed to update ticket' }, { status: 500 });
  }
}
