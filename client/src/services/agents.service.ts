/**
 * Agents Service
 * 
 * Phase 3: Placeholder implementation with mock data
 * All functions return mock data for UI testing
 * 
 * TODO: Replace with actual API calls to agents endpoints
 */

import type { Agent } from '@/types';

/**
 * Get all agents
 * 
 * @param limit - Maximum number of agents to return
 * @param search - Search query for filtering
 * @returns Promise resolving to array of agents
 * 
 * TODO: Implement API call to /agents endpoint
 */
export async function getAgents(limit?: number, search?: string): Promise<Agent[]> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.agents.list({ limit, search });
  
  console.log('[AgentsService] Mock getAgents', { limit, search });
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  // Mock agents data
  const mockAgents: Agent[] = [
    {
      id: 'agent-1',
      name: 'Customer Support Bot',
      status: 'active',
      type: 'custom',
      organizationId: 'org-1',
      createdAt: '2024-01-15T10:00:00Z',
    },
    {
      id: 'agent-2',
      name: 'Sales Assistant',
      status: 'active',
      type: 'template',
      organizationId: 'org-1',
      createdAt: '2024-02-20T14:30:00Z',
    },
    {
      id: 'agent-3',
      name: 'Appointment Scheduler',
      status: 'inactive',
      type: 'custom',
      organizationId: 'org-1',
      createdAt: '2024-03-10T09:15:00Z',
    },
    {
      id: 'agent-4',
      name: 'FAQ Bot',
      status: 'pending',
      type: 'template',
      organizationId: 'org-1',
      createdAt: '2024-04-01T16:45:00Z',
    },
    {
      id: 'agent-5',
      name: 'Lead Qualifier',
      status: 'active',
      type: 'custom',
      organizationId: 'org-1',
      createdAt: '2024-04-05T11:20:00Z',
    },
  ];
  
  // Filter by search if provided
  let filtered = mockAgents;
  if (search) {
    const searchLower = search.toLowerCase();
    filtered = mockAgents.filter(agent => 
      agent.name.toLowerCase().includes(searchLower)
    );
  }
  
  // Apply limit
  if (limit) {
    filtered = filtered.slice(0, limit);
  }
  
  return filtered;
}

/**
 * Get agent by ID
 * 
 * @param id - Agent identifier
 * @returns Promise resolving to agent or undefined
 * 
 * TODO: Implement API call to /agents/:id endpoint
 */
export async function getAgentById(id: string): Promise<Agent | undefined> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.agents.get(id);
  
  console.log('[AgentsService] Mock getAgentById', id);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  const mockAgents: Agent[] = [
    {
      id: 'agent-1',
      name: 'Customer Support Bot',
      status: 'active',
      type: 'custom',
      organizationId: 'org-1',
      createdAt: '2024-01-15T10:00:00Z',
    },
    {
      id: 'agent-2',
      name: 'Sales Assistant',
      status: 'active',
      type: 'template',
      organizationId: 'org-1',
      createdAt: '2024-02-20T14:30:00Z',
    },
  ];
  
  return mockAgents.find(agent => agent.id === id);
}

/**
 * Create a new agent
 * 
 * @param data - Agent creation data
 * @returns Promise resolving to created agent
 * 
 * TODO: Implement API call to POST /agents endpoint
 */
export async function createAgent(data: Partial<Agent>): Promise<Agent> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.agents.create(data);
  
  console.log('[AgentsService] Mock createAgent', data);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  return {
    id: `agent-${Date.now()}`,
    name: data.name || 'New Agent',
    status: data.status || 'pending',
    type: data.type || 'custom',
    organizationId: data.organizationId || 'org-1',
    createdAt: new Date().toISOString(),
  };
}

/**
 * Update an agent
 * 
 * @param id - Agent identifier
 * @param data - Agent update data
 * @returns Promise resolving to updated agent
 * 
 * TODO: Implement API call to PUT /agents/:id endpoint
 */
export async function updateAgent(id: string, data: Partial<Agent>): Promise<Agent> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.agents.update(id, data);
  
  console.log('[AgentsService] Mock updateAgent', { id, data });
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  return {
    id,
    name: data.name || 'Updated Agent',
    status: data.status || 'active',
    type: data.type || 'custom',
    organizationId: data.organizationId || 'org-1',
    createdAt: '2024-01-15T10:00:00Z',
  };
}

/**
 * Delete an agent
 * 
 * @param id - Agent identifier
 * @returns Promise resolving when deletion is complete
 * 
 * TODO: Implement API call to DELETE /agents/:id endpoint
 */
export async function deleteAgent(id: string): Promise<void> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // await api.agents.delete(id);
  
  console.log('[AgentsService] Mock deleteAgent', id);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
}
