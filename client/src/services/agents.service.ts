/**
 * Agents Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import type { dto } from "@/generated/client";
import { createServerApi } from "@/lib/api";

/**
 * Get all agents
 */
export async function getAgents(
  request: dto.GetAgentsRequest,
): Promise<dto.GetAgentsResponse> {
  const api = await createServerApi("private");
  return await api.agents.GetAgents(request);
}

/**
 * Get agent by ID
 */
export async function getAgentById(
  request: dto.GetAgentRequest,
): Promise<dto.GetAgentResponse> {
  const api = await createServerApi("private");
  return await api.agents.GetAgent(request);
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
