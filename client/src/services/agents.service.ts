/**
 * Agents Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/encore-client";
import type { Agent } from "@/types";
import type { dto } from "@/generated/client";

/**
 * Get all agents
 */
export async function getAgents(
  limit?: number,
  search?: string,
): Promise<Agent[]> {
  const api = await createServerApi("private");
  const request: dto.GetAgentsRequest = {};
  const response = await api.agents.GetAgents(request);

  let agents = response.agents.map((a) => ({
    id: a.id,
    name: a.name,
    status: (a.status as Agent["status"]) || "active",
    type: (a.type as Agent["type"]) || "custom",
    organizationId: a.organization_id,
    description: a.description,
    createdAt: a.created_at,
  }));

  // Filter by search if provided
  if (search) {
    const searchLower = search.toLowerCase();
    agents = agents.filter((agent) =>
      agent.name.toLowerCase().includes(searchLower),
    );
  }

  // Apply limit
  if (limit) {
    agents = agents.slice(0, limit);
  }

  return agents;
}

/**
 * Get agent by ID
 */
export async function getAgentById(id: string): Promise<Agent | null> {
  const api = await createServerApi("private");
  const request: dto.GetAgentRequest = { agent_id: id };
  const response = await api.agents.GetAgent(id, request);

  return {
    id: response.agent.id,
    name: response.agent.name,
    status: (response.agent.status as Agent["status"]) || "active",
    type: (response.agent.type as Agent["type"]) || "custom",
    organizationId: response.agent.organization_id,
    description: response.agent.description,
    createdAt: response.agent.created_at,
  };
}

/**
 * Create a new agent
 */
export async function createAgent(data: {
  name: string;
  description?: string;
  type?: string;
}): Promise<Agent> {
  const api = await createServerApi("private");
  const request: dto.CreateAgentRequest = {
    name: data.name,
    ...(data.description && { description: data.description }),
    ...(data.type && { type: data.type }),
  };
  const response = await api.agents.CreateAgent(request);

  return {
    id: response.agent.id,
    name: response.agent.name,
    status: (response.agent.status as Agent["status"]) || "pending",
    type: (response.agent.type as Agent["type"]) || "custom",
    organizationId: response.agent.organization_id,
    description: response.agent.description,
    createdAt: response.agent.created_at,
  };
}

/**
 * Update an agent
 */
export async function updateAgent(
  id: string,
  data: Partial<Agent>,
): Promise<Agent> {
  const api = await createServerApi("private");
  const request: dto.UpdateAgentRequest = {
    ...(data.name && { name: data.name }),
    ...(data.description && { description: data.description }),
    ...(data.status && { status: data.status }),
    ...(data.type && { type: data.type }),
  };
  const response = await api.agents.UpdateAgent(id, request);

  return {
    id: response.agent.id,
    name: response.agent.name,
    status: (response.agent.status as Agent["status"]) || "active",
    type: (response.agent.type as Agent["type"]) || "custom",
    organizationId: response.agent.organization_id,
    description: response.agent.description,
    createdAt: response.agent.created_at,
  };
}

/**
 * Delete an agent
 */
export async function deleteAgent(id: string): Promise<void> {
  const api = await createServerApi("private");
  await api.agents.DeleteAgent(id);
}

/**
 * Agents service singleton
 */
export const agentsService = {
  getAgents,
  getAgentById,
  createAgent,
  updateAgent,
  deleteAgent,
};

export default agentsService;
