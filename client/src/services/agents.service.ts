/**
 * Agents Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function getAgents(
  request: dto.GetAgentsRequest,
): Promise<dto.GetAgentsResponse> {
  const api = await createServerApi("private");
  return await api.agents.GetAgents(request);
}

export async function getAgentById(
  id: string,
  request: dto.GetAgentRequest,
): Promise<dto.GetAgentResponse> {
  const api = await createServerApi("private");
  return await api.agents.GetAgent(id, request);
}

export async function createAgent(
  request: dto.CreateAgentRequest,
): Promise<dto.CreateAgentResponse> {
  const api = await createServerApi("private");
  return await api.agents.CreateAgent(request);
}

export async function updateAgent(
  id: string,
  request: dto.UpdateAgentRequest,
): Promise<dto.UpdateAgentResponse> {
  const api = await createServerApi("private");
  return await api.agents.UpdateAgent(id, request);
}

export async function deleteAgent(id: string): Promise<void> {
  const api = await createServerApi("private");
  await api.agents.DeleteAgent(id);
}
