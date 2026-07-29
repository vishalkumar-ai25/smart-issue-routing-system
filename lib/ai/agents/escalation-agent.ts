// lib/ai/agents/escalation-agent.ts
// =============================================================================
// ESCALATION AGENT & SLA ENGINE
// =============================================================================
// Manages Service Level Agreement (SLA) deadlines based on issue priority and
// automatically detects and logs SLA breaches for supervisor notification.
// =============================================================================

import { TicketPriority, TicketStatus, EscalationType } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export class EscalationAgent {
  /**
   * Calculates dynamic SLA deadline based on ticket priority.
   * - CRITICAL: 2 Hours (Urgent safety or business disruption)
   * - HIGH: 6 Hours (Important operational impact)
   * - MEDIUM: 24 Hours (Standard maintenance)
   * - LOW: 48 Hours (Minor cosmetic issue)
   */
  calculateSLADeadline(priority: TicketPriority, createdAt: Date = new Date()): Date {
    const deadline = new Date(createdAt);

    switch (priority) {
      case TicketPriority.CRITICAL:
        deadline.setHours(deadline.getHours() + 2);
        break;
      case TicketPriority.HIGH:
        deadline.setHours(deadline.getHours() + 6);
        break;
      case TicketPriority.MEDIUM:
        deadline.setHours(deadline.getHours() + 24);
        break;
      case TicketPriority.LOW:
        deadline.setHours(deadline.getHours() + 48);
        break;
      default:
        deadline.setHours(deadline.getHours() + 24);
    }

    return deadline;
  }

  /**
   * Scans PostgreSQL database for open tickets that have exceeded their SLA deadline
   * and automatically logs Escalation audit records.
   */
  async checkAndEscalateBreachedTickets() {
    const now = new Date();

    // Query un-resolved tickets past their SLA deadline
    const breachedTickets = await prisma.ticket.findMany({
      where: {
        sla_deadline: { lt: now },
        status: { notIn: [TicketStatus.RESOLVED, TicketStatus.CLOSED, TicketStatus.ESCALATED] },
      },
      include: { store: true },
    });

    console.log(`⏱️ SLA Monitor Scan: Found ${breachedTickets.length} breached tickets.`);

    const escalationResults = [];

    for (const ticket of breachedTickets) {
      // Execute atomic transaction: Update ticket status & Insert Escalation record
      const result = await prisma.$transaction(async (tx) => {
        const escalation = await tx.escalation.create({
          data: {
            ticket_id: ticket.id,
            type: EscalationType.SLA_BREACH,
            reason: `SLA Deadline of ${ticket.sla_deadline.toISOString()} was breached for ${ticket.ai_priority} priority ticket.`,
          },
        });

        const updatedTicket = await tx.ticket.update({
          where: { id: ticket.id },
          data: { status: TicketStatus.ESCALATED },
        });

        return { ticketId: ticket.id, escalationId: escalation.id };
      });

      escalationResults.push(result);
    }

    return escalationResults;
  }
}

export const escalationAgent = new EscalationAgent();
