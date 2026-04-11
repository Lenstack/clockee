/**
 * Conversations Service
 *
 * Real implementation using Encore-generated TypeScript client (messaging namespace).
 */

import { createServerApi } from "@/lib/encore-client";
import type { Conversation, Message } from "@/types";
import type { dto } from "@/generated/client";

/**
 * Get all conversations
 */
export async function getConversations(
  limit?: number,
  status?: string,
): Promise<Conversation[]> {
  const api = await createServerApi("private");
  const request: dto.GetConversationsRequest = {
    ...(status && { status: status as dto.GetConversationsRequest["status"] }),
  };
  const response = await api.messaging.GetConversations(request);

  let conversations = response.conversations.map((c) => ({
    id: c.id,
    title: c.title || "Untitled",
    channel: (c.channel as Conversation["channel"]) || "unknown",
    contactName: c.contact_name,
    contactAvatarUrl: c.contact_avatar_url,
    lastMessage: c.last_message,
    lastMessageAt: c.last_message_at,
    unreadCount: c.unread_count || 0,
    status: (c.status as Conversation["status"]) || "open",
    assignedAgentId: c.assigned_to,
    organizationId: c.organization_id,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
    messages: [],
  }));

  // Apply limit
  if (limit) {
    conversations = conversations.slice(0, limit);
  }

  return conversations;
}

/**
 * Get conversation by ID
 */
export async function getConversationById(
  id: string,
): Promise<Conversation | null> {
  const api = await createServerApi("private");
  const request: dto.GetConversationRequest = { conversation_id: id };
  const response = await api.messaging.GetConversation(id, request);

  return {
    id: response.conversation.id,
    title: response.conversation.title || "Untitled",
    channel:
      (response.conversation.channel as Conversation["channel"]) || "unknown",
    contactName: response.conversation.contact_name,
    contactAvatarUrl: response.conversation.contact_avatar_url,
    lastMessage: response.conversation.last_message,
    lastMessageAt: response.conversation.last_message_at,
    unreadCount: response.conversation.unread_count || 0,
    status: (response.conversation.status as Conversation["status"]) || "open",
    assignedAgentId: response.conversation.assigned_to,
    organizationId: response.conversation.organization_id,
    createdAt: response.conversation.created_at,
    updatedAt: response.conversation.updated_at,
    messages: [],
  };
}

/**
 * Get messages in a conversation
 */
export async function getMessages(conversationId: string): Promise<Message[]> {
  const api = await createServerApi("private");
  const request: dto.GetMessagesRequest = {
    conversation_id: conversationId,
  };
  const response = await api.messaging.GetMessages(request);

  return response.messages.map((m) => ({
    id: m.id,
    content: m.content,
    role: (m.role as Message["role"]) || "assistant",
    createdAt: m.created_at,
  }));
}

/**
 * Update a conversation (e.g., change status, assign agent)
 */
export async function updateConversation(
  id: string,
  data: Partial<{ status: string; assignedTo: string }>,
): Promise<Conversation> {
  const api = await createServerApi("private");
  const request: dto.UpdateConversationRequest = {
    ...(data.status && { status: data.status }),
    ...(data.assignedTo && { assigned_to: data.assignedTo }),
  };
  const response = await api.messaging.UpdateConversation(id, request);

  return {
    id: response.conversation.id,
    title: response.conversation.title || "Untitled",
    channel:
      (response.conversation.channel as Conversation["channel"]) || "unknown",
    contactName: response.conversation.contact_name,
    contactAvatarUrl: response.conversation.contact_avatar_url,
    lastMessage: response.conversation.last_message,
    lastMessageAt: response.conversation.last_message_at,
    unreadCount: response.conversation.unread_count || 0,
    status: (response.conversation.status as Conversation["status"]) || "open",
    assignedAgentId: response.conversation.assigned_to,
    organizationId: response.conversation.organization_id,
    createdAt: response.conversation.created_at,
    updatedAt: response.conversation.updated_at,
    messages: [],
  };
}

/**
 * Delete a conversation
 */
export async function deleteConversation(id: string): Promise<void> {
  // Note: May need to check if DeleteConversation endpoint exists
  console.log(
    "[Conversations] Delete may need alternative implementation:",
    id,
  );
}

/**
 * Create a new conversation
 * Note: Backend endpoint not yet available - mock implementation
 */
export async function createConversation(
  data: Partial<{ title: string; channel: string; contactName: string }>,
): Promise<Conversation> {
  // TODO: Replace with real API call when endpoint is available
  console.log("[Conversations] createConversation mock:", data);

  const now = new Date().toISOString();
  return {
    id: `conv-${Date.now()}`,
    title: data.title || "New Conversation",
    channel: (data.channel as Conversation["channel"]) || "unknown",
    contactName: data.contactName || "Unknown",
    contactAvatarUrl: null,
    lastMessage: "",
    lastMessageAt: now,
    unreadCount: 0,
    status: "open",
    assignedAgentId: null,
    organizationId: null,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

/**
 * Send a message in a conversation
 * Note: Backend endpoint not yet available - mock implementation
 */
export async function sendMessage(
  conversationId: string,
  content: string,
): Promise<Message> {
  // TODO: Replace with real API call when endpoint is available
  // Current messaging namespace only has GetMessages, no CreateMessage/SendMessage
  console.log("[Conversations] sendMessage mock:", { conversationId, content });

  return {
    id: `msg-${Date.now()}`,
    conversationId: conversationId,
    content,
    role: "user",
    createdAt: new Date().toISOString(),
  };
}

/**
 * Mark conversation as read
 * Note: Backend endpoint not yet available - mock implementation
 */
export async function markAsRead(conversationId: string): Promise<void> {
  // TODO: Replace with real API call when endpoint is available
  console.log("[Conversations] markAsRead mock:", conversationId);
}

/**
 * Conversations service singleton
 */
export const conversationsService = {
  getConversations,
  getConversationById,
  getMessages,
  updateConversation,
  deleteConversation,
  createConversation,
  sendMessage,
  markAsRead,
};

export default conversationsService;
