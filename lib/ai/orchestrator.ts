// lib/ai/orchestrator.ts
// =============================================================================
// AI MULTI-AGENT ORCHESTRATOR
// =============================================================================
// Coordinates the autonomous multi-agent pipeline:
// Classification Agent → SLA Engine → Availability Agent → Routing Agent → Assignment
// =============================================================================

import { classificationAgent } from './agents/classification-agent';
import { availabilityAgent } from './agents/availability-agent';
import { routingAgent } from './agents/routing-agent';
import { escalationAgent } from './agents/escalation-agent';
import { prisma } from '@/lib/prisma';
import { TicketPriority, TicketStatus, AssignmentStatus } from '@prisma/client';

export class AIOrchestrator {
  /**
   * Processes a raw maintenance issue report through the full AI Multi-Agent Pipeline.
   */
  async processNewTicket(ticketData: {
    description: string;
    store_id: string;
    reporter_user_id: string;
    location_in_store: string;
    qr_asset_id?: string;
  }) {
    try {
      console.log('🤖 [AI Orchestrator] Starting processing for new issue report...');

      // STEP 1: Classify Issue Description
      console.log('  1️⃣ Running Classification Agent...');
      const classification = await classificationAgent.classify(ticketData.description);
      console.log(`     Category: ${classification.category} | Subcategory: ${classification.subcategory} | Priority: ${classification.priority}`);

      // STEP 2: Calculate SLA Deadline
      console.log('  2️⃣ Calculating SLA Deadline...');
      const slaDeadline = escalationAgent.calculateSLADeadline(classification.priority);
      console.log(`     SLA Deadline: ${slaDeadline.toISOString()}`);

      // STEP 3: Create Ticket Record in Database
      console.log('  3️⃣ Persisting Ticket to PostgreSQL...');
      const ticket = await prisma.ticket.create({
        data: {
          store_id: ticketData.store_id,
          reporter_user_id: ticketData.reporter_user_id,
          description: ticketData.description,
          qr_asset_id: ticketData.qr_asset_id,
          location_in_store: ticketData.location_in_store,
          ai_classification_category: classification.category,
          ai_classification_subcategory: classification.subcategory,
          ai_priority: classification.priority,
          sla_deadline: slaDeadline,
          status: TicketStatus.OPEN,
        },
        include: {
          store: true,
        },
      });

      // STEP 4: Query Available Service Providers
      console.log('  4️⃣ Running Availability Agent...');
      const storeLocation = ticket.store.location_coordinates as { latitude: number; longitude: number };
      const requiredSkills = availabilityAgent.getRequiredSkills(
        classification.category,
        classification.subcategory
      );

      const availableCandidates = await availabilityAgent.getAvailableProviders(
        requiredSkills,
        storeLocation
      );

      if (availableCandidates.length === 0) {
        console.log('  ⚠️ No candidate providers currently available.');
        return {
          ticket,
          classification,
          assigned: false,
          reason: 'No available providers found with remaining capacity.',
        };
      }

      // STEP 5: Route & Rank Candidate Providers
      console.log('  5️⃣ Running Routing Agent (Geospatial & Skill Scoring)...');
      const rankedCandidates = routingAgent.rankCandidates(storeLocation, availableCandidates);

      // STEP 6: Execute Concurrency-Safe Atomic Assignment Transaction
      // Uses Optimistic Concurrency Control (Conditional Update WHERE current_load < capacity_per_day)
      console.log('  6️⃣ Finalizing Concurrency-Safe Assignment Transaction...');
      
      let assignedResult = null;

      for (const candidate of rankedCandidates) {
        try {
          const result = await prisma.$transaction(async (tx) => {
            // ATOMIC CONDITIONAL UPDATE: Enforce capacity boundary in WHERE clause
            // Ensures current_load mathematically CANNOT exceed capacity_per_day
            const updateRes = await tx.serviceProvider.updateMany({
              where: {
                id: candidate.providerId,
                current_load: { lt: candidate.capacityPerDay },
              },
              data: {
                current_load: { increment: 1 },
              },
            });

            if (updateRes.count === 0) {
              // Race condition caught! Another concurrent request claimed the last slot.
              throw new Error(`CONCURRENCY_RACE_CONDITION: Provider ${candidate.companyName} reached capacity`);
            }

            // Create Assignment Proposal record
            const assignment = await tx.ticketAssignment.create({
              data: {
                ticket_id: ticket.id,
                service_provider_id: candidate.providerId,
                status: AssignmentStatus.PROPOSED,
                routing_score: candidate.score,
                routing_reasoning: candidate.reasoning,
              },
            });

            // Update ticket assigned provider & status
            const updatedTicket = await tx.ticket.update({
              where: { id: ticket.id },
              data: {
                assigned_provider_id: candidate.providerId,
                status: TicketStatus.ASSIGNED,
              },
            });

            return { assignment, updatedTicket, candidate };
          });

          assignedResult = result;
          break; // Successfully assigned, exit fallback loop!
        } catch (err: any) {
          if (err?.message?.includes('CONCURRENCY_RACE_CONDITION')) {
            console.warn(`  ⚠️ Concurrency race detected for ${candidate.companyName}. Falling back to next candidate...`);
            continue; // Fallback to next best ranked candidate
          }
          throw err;
        }
      }

      if (!assignedResult) {
        console.warn('  ⚠️ All candidates reached capacity during concurrent requests.');
        return {
          ticket,
          classification,
          assigned: false,
          reason: 'All candidate providers reached capacity during processing.',
        };
      }

      const winner = assignedResult.candidate;
      console.log(`  ✅ Ticket successfully routed to ${winner.companyName} (Score: ${(winner.score * 100).toFixed(1)}/100)`);

      return {
        ticket: assignedResult.updatedTicket,
        classification,
        assigned: true,
        assignedProvider: winner.companyName,
        routingScore: winner.score,
        reasoning: winner.reasoning,
      };
    } catch (error) {
      console.error('❌ [AI Orchestrator] Error processing ticket:', error);
      throw error;
    }
  }
}

export const aiOrchestrator = new AIOrchestrator();
