// lib/ai/agents/availability-agent.ts
// =============================================================================
// AVAILABILITY AGENT
// =============================================================================
// Filters active service providers by skill set matching and remaining daily capacity.
// =============================================================================

import { prisma } from '@/lib/prisma';
import { ServiceProviderStatus } from '@prisma/client';

export interface ProviderCandidate {
  id: string;
  company_name: string;
  skills: string[];
  capacity_per_day: number;
  current_load: number;
  primary_location_coordinates: { latitude: number; longitude: number };
  skillMatchScore: number;
}

export class AvailabilityAgent {
  /**
   * Maps issue classification categories to required service technician skills.
   */
  getRequiredSkills(category: string, subcategory: string): string[] {
    const skillMap: Record<string, string[]> = {
      'Facilities_Cold Storage': ['Refrigeration', 'HVAC'],
      'Facilities_Electrical': ['Electrical'],
      'Facilities_Plumbing': ['Plumbing'],
      'Facilities_HVAC': ['HVAC'],
      'IT_POS Systems': ['POS Systems', 'IT Support'],
      'IT_Network': ['Network', 'IT Support'],
      'General_General Maintenance': ['General Maintenance'],
    };

    const key = `${category}_${subcategory}`;
    return skillMap[key] || ['General Maintenance'];
  }

  /**
   * Queries PostgreSQL database for approved service providers with remaining daily capacity
   * and calculates skill match scores.
   */
  async getAvailableProviders(
    requiredSkills: string[],
    storeLocation: { latitude: number; longitude: number }
  ): Promise<ProviderCandidate[]> {
    // 1. Fetch approved providers whose current load is less than their daily capacity limit
    const providers = await prisma.serviceProvider.findMany({
      where: {
        status: ServiceProviderStatus.APPROVED,
      },
    });

    // Filter by capacity (current_load < capacity_per_day)
    const capacityAvailableProviders = providers.filter(
      (p) => p.current_load < p.capacity_per_day
    );

    // 2. Compute skill match score for each provider candidate
    const candidates: ProviderCandidate[] = capacityAvailableProviders.map((provider) => {
      const providerSkills = provider.skills || [];
      const matchingSkills = requiredSkills.filter((skill) =>
        providerSkills.includes(skill)
      );

      const skillMatchScore =
        requiredSkills.length > 0
          ? matchingSkills.length / requiredSkills.length
          : 0.5;

      const coords = provider.primary_location_coordinates as { latitude: number; longitude: number };

      return {
        id: provider.id,
        company_name: provider.company_name,
        skills: providerSkills,
        capacity_per_day: provider.capacity_per_day,
        current_load: provider.current_load,
        primary_location_coordinates: coords,
        skillMatchScore,
      };
    });

    // Sort by skill match score descending
    candidates.sort((a, b) => b.skillMatchScore - a.skillMatchScore);

    return candidates;
  }
}

export const availabilityAgent = new AvailabilityAgent();
