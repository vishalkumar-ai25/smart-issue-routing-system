// lib/ai/agents/routing-agent.ts
// =============================================================================
// ROUTING AGENT & GEOSPATIAL SCORING ENGINE
// =============================================================================
// Evaluates candidate service providers using Haversine distance calculations and
// a multi-factor weighted scoring formula (Skills, Proximity, Workload).
// =============================================================================

import { ProviderCandidate } from './availability-agent';
import { TicketPriority } from '@prisma/client';

export interface RoutingResult {
  providerId: string;
  companyName: string;
  score: number;
  distanceKm: number;
  reasoning: string;
  capacityPerDay: number;
}

export class RoutingAgent {
  /**
   * Calculates actual geographical distance in kilometers between two GPS coordinates
   * using the Haversine Formula.
   */
  calculateHaversineDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const EARTH_RADIUS_KM = 6371;

    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) *
        Math.cos(this.toRadians(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return EARTH_RADIUS_KM * c; // Distance in kilometers
  }

  private toRadians(degrees: number): number {
    return (degrees * Math.PI) / 180;
  }

  /**
   * Evaluates candidate providers and ranks ALL of them using multi-factor weighted scoring.
   */
  rankCandidates(
    storeLocation: { latitude: number; longitude: number },
    candidates: ProviderCandidate[]
  ): RoutingResult[] {
    if (candidates.length === 0) {
      return [];
    }

    const scoredCandidates = candidates.map((candidate) => {
      // 1. Calculate Geographical Distance via Haversine Formula
      const distanceKm = this.calculateHaversineDistance(
        storeLocation.latitude,
        storeLocation.longitude,
        candidate.primary_location_coordinates.latitude,
        candidate.primary_location_coordinates.longitude
      );

      // Normalize distance score (0 to 1 scale, where closer distance = higher score)
      const distanceScore = Math.max(0, 1 - distanceKm / 100);

      // 2. Calculate Remaining Capacity Score
      const capacityScore = 1 - candidate.current_load / candidate.capacity_per_day;

      // 3. Multi-Factor Weighted Overall Score (40% skills, 40% distance, 20% capacity)
      const overallScore =
        0.4 * candidate.skillMatchScore +
        0.4 * distanceScore +
        0.2 * capacityScore;

      const reasoning = `Selected ${candidate.company_name} with score ${(
        overallScore * 100
      ).toFixed(1)}/100 (Skill Match: ${(
        candidate.skillMatchScore * 100
      ).toFixed(0)}%, Distance: ${distanceKm.toFixed(1)} km, Current Load: ${
        candidate.current_load
      }/${candidate.capacity_per_day}).`;

      return {
        providerId: candidate.id,
        companyName: candidate.company_name,
        score: overallScore,
        distanceKm,
        reasoning,
        capacityPerDay: candidate.capacity_per_day,
      };
    });

    // Sort by overall score descending
    scoredCandidates.sort((a, b) => b.score - a.score);

    return scoredCandidates;
  }

  /**
   * Evaluates candidate providers and returns top winner.
   */
  async routeTicket(
    ticketId: string,
    category: string,
    subcategory: string,
    priority: TicketPriority,
    storeLocation: { latitude: number; longitude: number },
    candidates: ProviderCandidate[]
  ): Promise<RoutingResult> {
    const ranked = this.rankCandidates(storeLocation, candidates);
    if (ranked.length === 0) {
      throw new Error('No candidate providers available for routing');
    }
    return ranked[0];
  }
}

export const routingAgent = new RoutingAgent();
