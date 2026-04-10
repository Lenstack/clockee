/**
 * Conversations Service
 * 
 * Phase 3: Placeholder implementation with mock data
 * All functions return mock data for UI testing
 * 
 * TODO: Replace with actual API calls to conversations endpoints
 */

import type { Conversation, Message } from '@/types';

/**
 * Get all conversations
 * 
 * @param limit - Maximum number of conversations to return
 * @param status - Filter by conversation status
 * @returns Promise resolving to array of conversations
 * 
 * TODO: Implement API call to /conversations endpoint
 */
export async function getConversations(limit?: number, status?: string): Promise<Conversation[]> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.conversations.list({ limit, status });
  
  console.log('[ConversationsService] Mock getConversations', { limit, status });
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  // Mock conversations data
  const mockConversations: Conversation[] = [
    {
      id: 'conv-1',
      title: 'Product inquiry',
      channel: 'instagram',
      contactName: 'John Doe',
      contactAvatarUrl: null,
      lastMessage: 'What are your pricing plans?',
      lastMessageAt: '2024-04-10T10:30:00Z',
      unreadCount: 2,
      status: 'open',
      assignedAgentId: 'agent-1',
      organizationId: 'org-1',
      createdAt: '2024-04-10T09:00:00Z',
      updatedAt: '2024-04-10T10:30:00Z',
      messages: [
        {
          id: 'msg-1',
          content: 'Hello! I need help with scheduling.',
          role: 'user',
          createdAt: '2024-04-10T09:00:00Z',
        },
        {
          id: 'msg-2',
          content: "Hi! I'd be happy to help you with that.",
          role: 'assistant',
          createdAt: '2024-04-10T09:05:00Z',
        },
      ],
    },
    {
      id: 'conv-2',
      title: 'Appointment booking',
      channel: 'facebook',
      contactName: 'Jane Smith',
      contactAvatarUrl: null,
      lastMessage: 'Can I reschedule my appointment?',
      lastMessageAt: '2024-04-10T11:15:00Z',
      unreadCount: 0,
      status: 'open',
      assignedAgentId: 'agent-2',
      organizationId: 'org-1',
      createdAt: '2024-04-10T08:30:00Z',
      updatedAt: '2024-04-10T11:15:00Z',
      messages: [
        {
          id: 'msg-3',
          content: 'I need to reschedule my appointment for tomorrow.',
          role: 'user',
          createdAt: '2024-04-10T08:30:00Z',
        },
      ],
    },
    {
      id: 'conv-3',
      title: 'General question',
      channel: 'whatsapp',
      contactName: 'Bob Johnson',
      contactAvatarUrl: null,
      lastMessage: 'Thank you for your help!',
      lastMessageAt: '2024-04-09T16:45:00Z',
      unreadCount: 0,
      status: 'closed',
      assignedAgentId: 'agent-1',
      organizationId: 'org-1',
      createdAt: '2024-04-09T15:00:00Z',
      updatedAt: '2024-04-09T16:45:00Z',
      messages: [],
    },
    {
      id: 'conv-4',
      title: 'Service inquiry',
      channel: 'instagram',
      contactName: 'Alice Brown',
      contactAvatarUrl: null,
      lastMessage: 'What services do you offer?',
      lastMessageAt: '2024-04-10T12:00:00Z',
      unreadCount: 1,
      status: 'pending',
      organizationId: 'org-1',
      createdAt: '2024-04-10T11:30:00Z',
      updatedAt: '2024-04-10T12:00:00Z',
      messages: [],
    },
    {
      id: 'conv-5',
      title: 'Follow-up call',
      channel: 'facebook',
      contactName: 'Charlie Wilson',
      contactAvatarUrl: null,
      lastMessage: 'Please call me back.',
      lastMessageAt: '2024-04-10T09:45:00Z',
      unreadCount: 3,
      status: 'open',
      assignedAgentId: 'agent-2',
      organizationId: 'org-1',
      createdAt: '2024-04-10T09:30:00Z',
      updatedAt: '2024-04-10T09:45:00Z',
      messages: [],
    },
  ];
  
  // Filter by status if provided
  let filtered = mockConversations;
  if (status) {
    filtered = mockConversations.filter(conv => conv.status === status);
  }
  
  // Apply limit
  if (limit) {
    filtered = filtered.slice(0, limit);
  }
  
  return filtered;
}

/**
 * Get conversation by ID
 * 
 * @param id - Conversation identifier
 * @returns Promise resolving to conversation or undefined
 * 
 * TODO: Implement API call to /conversations/:id endpoint
 */
export async function getConversationById(id: string): Promise<Conversation | undefined> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.conversations.get(id);
  
  console.log('[ConversationsService] Mock getConversationById', id);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  const conversations = await getConversations();
  return conversations.find(conv => conv.id === id);
}

/**
 * Create a new conversation
 * 
 * @param data - Conversation creation data
 * @returns Promise resolving to created conversation
 * 
 * TODO: Implement API call to POST /conversations endpoint
 */
export async function createConversation(data: Partial<Conversation>): Promise<Conversation> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.conversations.create(data);
  
  console.log('[ConversationsService] Mock createConversation', data);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  const now = new Date().toISOString();
  return {
    id: `conv-${Date.now()}`,
    title: data.title || 'New Conversation',
    channel: data.channel || 'unknown',
    status: data.status || 'open',
    organizationId: data.organizationId || 'org-1',
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Update a conversation
 * 
 * @param id - Conversation identifier
 * @param data - Conversation update data
 * @returns Promise resolving to updated conversation
 * 
 * TODO: Implement API call to PUT /conversations/:id endpoint
 */
export async function updateConversation(id: string, data: Partial<Conversation>): Promise<Conversation> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.conversations.update(id, data);
  
  console.log('[ConversationsService] Mock updateConversation', { id, data });
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));
  
  return {
    id,
    title: data.title || 'Updated Conversation',
    channel: data.channel || 'unknown',
    status: data.status || 'open',
    organizationId: data.organizationId || 'org-1',
    createdAt: '2024-04-10T09:00:00Z',
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Delete a conversation
 * 
 * @param id - Conversation identifier
 * @returns Promise resolving when deletion is complete
 * 
 * TODO: Implement API call to DELETE /conversations/:id endpoint
 */
export async function deleteConversation(id: string): Promise<void> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // await api.conversations.delete(id);
  
  console.log('[ConversationsService] Mock deleteConversation', id);
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
}

/**
 * Send a message in a conversation
 * 
 * @param conversationId - Conversation identifier
 * @param content - Message content
 * @param role - Message sender role
 * @returns Promise resolving to created message
 * 
 * TODO: Implement API call to POST /conversations/:id/messages endpoint
 */
export async function sendMessage(
  conversationId: string,
  content: string,
  role: 'user' | 'assistant' | 'agent' = 'assistant'
): Promise<Message> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.conversations.sendMessage(conversationId, { content, role });
  
  console.log('[ConversationsService] Mock sendMessage', { conversationId, content, role });
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  return {
    id: `msg-${Date.now()}`,
    content,
    role,
    createdAt: new Date().toISOString(),
  };
}
