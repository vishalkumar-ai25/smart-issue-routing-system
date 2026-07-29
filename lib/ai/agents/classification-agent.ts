// lib/ai/agents/classification-agent.ts
// =============================================================================
// CLASSIFICATION AGENT
// =============================================================================
// Analyzes natural language issue descriptions filed by store registers and
// classifies them into structured categories, subcategories, and priority levels.
// =============================================================================

import { TicketPriority } from '@prisma/client';

export interface ClassificationResult {
  category: string;
  subcategory: string;
  priority: TicketPriority;
  confidence: number;
  reasoning: string;
}

export class ClassificationAgent {
  /**
   * Classifies a natural language ticket description using intelligent pattern recognition
   * and structured categorization rules.
   */
  async classify(description: string): Promise<ClassificationResult> {
    const text = description.toLowerCase();

    // 1. Cold Storage / Refrigeration Issues (Highest Risk for Grocery/Retail)
    if (
      text.includes('freezer') ||
      text.includes('cooler') ||
      text.includes('refrigerat') ||
      text.includes('ice') ||
      text.includes('cold storage') ||
      text.includes('temperature rising') ||
      text.includes('leaking water')
    ) {
      const isUrgent = text.includes('temperature') || text.includes('leaking') || text.includes('warm') || text.includes('melt');
      return {
        category: 'Facilities',
        subcategory: 'Cold Storage',
        priority: isUrgent ? TicketPriority.CRITICAL : TicketPriority.HIGH,
        confidence: 0.95,
        reasoning: 'Issue involves cold storage/refrigeration unit failure, risking perishable inventory loss.',
      };
    }

    // 2. IT & Point of Sale (POS) Systems (High Risk for Store Transactions)
    if (
      text.includes('pos') ||
      text.includes('register') ||
      text.includes('checkout') ||
      text.includes('scanner') ||
      text.includes('card reader') ||
      text.includes('payment') ||
      text.includes('terminal')
    ) {
      const isSystemDown = text.includes('down') || text.includes('frozen') || text.includes('crash') || text.includes('offline');
      return {
        category: 'IT',
        subcategory: 'POS Systems',
        priority: isSystemDown ? TicketPriority.CRITICAL : TicketPriority.HIGH,
        confidence: 0.92,
        reasoning: 'Issue impacts point-of-sale customer checkout processing.',
      };
    }

    // 3. Electrical & Power Issues
    if (
      text.includes('spark') ||
      text.includes('smoke') ||
      text.includes('power outage') ||
      text.includes('blackout') ||
      text.includes('breaker') ||
      text.includes('wire') ||
      text.includes('electrical')
    ) {
      const isHazard = text.includes('spark') || text.includes('smoke') || text.includes('outage');
      return {
        category: 'Facilities',
        subcategory: 'Electrical',
        priority: isHazard ? TicketPriority.CRITICAL : TicketPriority.HIGH,
        confidence: 0.90,
        reasoning: 'Potential electrical safety hazard or facility power disruption.',
      };
    }

    // 4. Plumbing & Restrooms
    if (
      text.includes('pipe') ||
      text.includes('toilet') ||
      text.includes('sink') ||
      text.includes('drain') ||
      text.includes('sewage') ||
      text.includes('flood') ||
      text.includes('plumbing')
    ) {
      const isOverflowing = text.includes('flood') || text.includes('overflow') || text.includes('sewage');
      return {
        category: 'Facilities',
        subcategory: 'Plumbing',
        priority: isOverflowing ? TicketPriority.HIGH : TicketPriority.MEDIUM,
        confidence: 0.88,
        reasoning: 'Facility plumbing fixture malfunction or water drainage issue.',
      };
    }

    // 5. HVAC & Climate Control
    if (
      text.includes('hvac') ||
      text.includes('ac') ||
      text.includes('air conditioning') ||
      text.includes('heater') ||
      text.includes('ventilation')
    ) {
      return {
        category: 'Facilities',
        subcategory: 'HVAC',
        priority: TicketPriority.MEDIUM,
        confidence: 0.85,
        reasoning: 'Climate control system temperature adjustment or ventilation required.',
      };
    }

    // 6. Network & Connectivity
    if (
      text.includes('wifi') ||
      text.includes('network') ||
      text.includes('internet') ||
      text.includes('router') ||
      text.includes('switch')
    ) {
      return {
        category: 'IT',
        subcategory: 'Network',
        priority: TicketPriority.HIGH,
        confidence: 0.87,
        reasoning: 'Network connectivity or store infrastructure communication issue.',
      };
    }

    // Default Fallback: General Maintenance
    return {
      category: 'General',
      subcategory: 'General Maintenance',
      priority: TicketPriority.MEDIUM,
      confidence: 0.70,
      reasoning: 'Standard store maintenance issue categorized under general repairs.',
    };
  }
}

export const classificationAgent = new ClassificationAgent();
