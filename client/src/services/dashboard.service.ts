/**
 * Dashboard Service - Real Implementation
 * 
 * Using Encore-generated TypeScript client.
 * Combines agents, conversations, scheduling, and stats.
 */

import { createServerApi } from '@/lib/encore-client';
import type { Service } from '@/types';

export interface Agent {
  id: string;
  name: string;
  description?: string;
  status: 'active' | 'inactive' | 'training';
  avatarUrl?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  participants: string[];
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCount: number;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  timestamp: string;
  read: boolean;
}

export interface ScheduleSlot {
  id: string;
  startTime: string;
  endTime: string;
  available: boolean;
  serviceId?: string;
}

export interface DashboardStats {
  totalAgents: number;
  activeConversations: number;
  pendingTasks: number;
  todayAppointments: number;
  unreadMessages: number;
  revenue?: number;
}

export interface ActivityItem {
  id: string;
  type: 'agent' | 'conversation' | 'appointment' | 'payment';
  title: string;
  description?: string;
  timestamp: string;
}

// ============================================================================
// Agents Service
// ============================================================================

export const agentsService = {
  async getAgents(): Promise<Agent[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetAgents();
    return response.agents.map(a => ({
      id: a.id,
      name: a.name,
      description: a.description,
      status: a.status as Agent['status'],
      avatarUrl: a.avatar_url,
      createdAt: a.created_at,
    }));
  },

  async createAgent(data: { name: string; description?: string }): Promise<Agent> {
    const api = await createServerApi('private');
    const response = await api.authentication.CreateAgent(data);
    return {
      id: response.agent.id,
      name: response.agent.name,
      description: response.agent.description,
      status: response.agent.status as Agent['status'],
      avatarUrl: response.agent.avatar_url,
      createdAt: response.agent.created_at,
    };
  },
};

// ============================================================================
// Conversations Service
// ============================================================================

export const conversationsService = {
  async getConversations(): Promise<Conversation[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetConversations();
    return response.conversations.map(c => ({
      id: c.id,
      participants: c.participants,
      lastMessage: c.last_message,
      lastMessageAt: c.last_message_at,
      unreadCount: c.unread_count,
    }));
  },

  async sendMessage(conversationId: string, content: string): Promise<Message> {
    const api = await createServerApi('private');
    const response = await api.authentication.SendMessage(conversationId, { content });
    return {
      id: response.message.id,
      conversationId: response.message.conversation_id,
      senderId: response.message.sender_id,
      content: response.message.content,
      timestamp: response.message.timestamp,
      read: response.message.read,
    };
  },

  async markAsRead(conversationId: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.MarkConversationAsRead(conversationId);
  },
};

// ============================================================================
// Scheduling Service
// ============================================================================

export const schedulingService = {
  async getAvailableSlots(date: string, serviceId?: string): Promise<ScheduleSlot[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetAvailableSlots({ date, service_id: serviceId });
    return response.slots.map(s => ({
      id: s.id,
      startTime: s.start_time,
      endTime: s.end_time,
      available: s.available,
      serviceId: s.service_id,
    }));
  },

  async createAppointment(data: { slotId: string; serviceId: string; notes?: string }): Promise<{ id: string }> {
    const api = await createServerApi('private');
    const response = await api.authentication.CreateAppointment(data);
    return { id: response.appointment.id };
  },

  async cancelAppointment(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.CancelAppointment(id);
  },
};

// ============================================================================
// Dashboard Stats Service
// ============================================================================

export const dashboardStatsService = {
  async getStats(): Promise<DashboardStats> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetDashboardStats();
    return {
      totalAgents: response.stats.total_agents,
      activeConversations: response.stats.active_conversations,
      pendingTasks: response.stats.pending_tasks,
      todayAppointments: response.stats.today_appointments,
      unreadMessages: response.stats.unread_messages,
      revenue: response.stats.revenue,
    };
  },

  async getRecentActivity(limit = 10): Promise<ActivityItem[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetRecentActivity({ limit });
    return response.activities.map(a => ({
      id: a.id,
      type: a.type as ActivityItem['type'],
      title: a.title,
      description: a.description,
      timestamp: a.timestamp,
    }));
  },
};

// ============================================================================
// Combined Dashboard Service
// ============================================================================

export const dashboardService = {
  agents: agentsService,
  conversations: conversationsService,
  scheduling: schedulingService,
  stats: dashboardStatsService,
};

export default dashboardService;

// ============================================================================
// Standalone Function Exports (for hooks)
// ============================================================================

export async function getDashboardStats(dateRange?: { start: string; end: string }) {
  return dashboardStatsService.getStats(dateRange);
}

export async function getRecentActivity(limit = 10) {
  return dashboardStatsService.getRecentActivity(limit);
}

export async function getServices(): Promise<Service[]> {
  // TODO: Implement when services service is available
  // This is a placeholder - services would come from a different service
  return [];
}

export async function getScheduleSlots(date: string, serviceId?: string) {
  return schedulingService.getAvailableSlots(date, serviceId);
}

export async function getCustomers(limit = 100) {
  return await import('@/services/other-services.service').then(m => m.customersService.getCustomers(limit));
}
