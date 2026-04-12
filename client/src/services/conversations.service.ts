/**
 * Conversations Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function getConversations(
  request: dto.GetConversationsRequest,
): Promise<dto.GetConversationsResponse> {
  const api = await createServerApi("private");
  return await api.messaging.GetConversations(request);
}

export async function getConversation(
  id: string,
  request: dto.GetConversationRequest,
): Promise<dto.GetConversationResponse> {
  const api = await createServerApi("private");
  return await api.messaging.GetConversation(id, request);
}

export async function getMessages(
  request: dto.GetMessagesRequest,
): Promise<dto.GetMessagesResponse> {
  const api = await createServerApi("private");
  return await api.messaging.GetMessages(request);
}

export async function updateConversation(
  id: string,
  request: dto.UpdateConversationRequest,
): Promise<dto.UpdateConversationResponse> {
  const api = await createServerApi("private");
  return await api.messaging.UpdateConversation(id, request);
}
