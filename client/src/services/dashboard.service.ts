/**
 * Dashboard Service - Real Implementation
 *
 * Using Encore-generated TypeScript client.
 * Combines agents, conversations, scheduling, and stats.
 */

import { createServerApi } from "@/lib/encore-client";
import type { Service } from "@/types";
import type { dto } from "@/generated/client";

export interface Agent {
  id: string;
  name: string;
  description?: string;
  status: "active" | "inactive" | "training";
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
  type: "agent" | "conversation" | "appointment" | "payment";
  title: string;
  description?: string;
  timestamp: string;
}

// ============================================================================
// Agents Service
// ============================================================================

export const agentsService = {
  async getAgents(): Promise<Agent[]> {
    const api = await createServerApi("private");
    const request: dto.GetAgentsRequest = {};
    const response = await api.agents.GetAgents(request);
    return response.agents.map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description,
      status: (a.status as Agent["status"]) || "active",
      avatarUrl: a.avatar_url,
      createdAt: a.created_at,
    }));
  },

  async createAgent(data: {
    name: string;
    description?: string;
  }): Promise<Agent> {
    const api = await createServerApi("private");
    const request: dto.CreateAgentRequest = {
      name: data.name,
      ...(data.description && { description: data.description }),
    };
    const response = await api.agents.CreateAgent(request);
    return {
      id: response.agent.id,
      name: response.agent.name,
      description: response.agent.description,
      status: (response.agent.status as Agent["status"]) || "active",
      avatarUrl: response.agent.avatar_url,
      createdAt: response.agent.created_at,
    };
  },
};

// ============================================================================
// Conversations Service (using messaging namespace)
// ============================================================================

export const conversationsService = {
  async getConversations(): Promise<Conversation[]> {
    const api = await createServerApi("private");
    const request: dto.GetConversationsRequest = {};
    const response = await api.messaging.GetConversations(request);
    return response.conversations.map((c) => ({
      id: c.id,
      participants: c.participants || [],
      lastMessage: c.last_message,
      lastMessageAt: c.last_message_at,
      unreadCount: c.unread_count || 0,
    }));
  },

  async getMessages(conversationId: string): Promise<Message[]> {
    const api = await createServerApi("private");
    const request: dto.GetMessagesRequest = {
      conversation_id: conversationId,
    };
    const response = await api.messaging.GetMessages(request);
    return response.messages.map((m) => ({
      id: m.id,
      conversationId: m.conversation_id,
      senderId: m.sender_id,
      content: m.content,
      timestamp: m.created_at,
      read: m.read || false,
    }));
  },
};

// ============================================================================
// Scheduling Service
// ============================================================================

export const schedulingService = {
  async getAvailableSlots(
    date: string,
    serviceId?: string,
  ): Promise<ScheduleSlot[]> {
    const api = await createServerApi("private");
    // Use GetAppointments or GetAvailabilities from scheduling namespace
    const request: dto.GetAvailabilitiesRequest = {};
    const response = await api.scheduling.GetAvailabilities(request);
    return response.availabilities.map((s) => ({
      id: s.id,
      startTime: s.start_time,
      endTime: s.end_time,
      available: s.is_available ?? true,
      serviceId: s.service_id,
    }));
  },

  async createAppointment(data: {
    startTime: string;
    endTime: string;
    customerId?: string;
    staffId?: string;
    serviceId?: string;
    notes?: string;
  }): Promise<{ id: string }> {
    const api = await createServerApi("private");
    const request: dto.CreateAppointmentRequest = {
      start_time: data.startTime,
      end_time: data.endTime,
      ...(data.customerId && { customer_id: data.customerId }),
      ...(data.staffId && { staff_id: data.staffId }),
      ...(data.serviceId && { service_id: data.serviceId }),
      ...(data.notes && { notes: data.notes }),
    };
    const response = await api.scheduling.CreateAppointment(request);
    return { id: response.appointment.id };
  },

  async cancelAppointment(id: string): Promise<void> {
    const api = await createServerApi("private");
    await api.scheduling.DeleteAppointment(id);
  },
};

// ============================================================================
// Dashboard Stats Service
// ============================================================================

export const dashboardStatsService = {
  async getStats(): Promise<DashboardStats> {
    // Aggregate stats from different services
    const api = await createServerApi("private");

    // Get agents count
    const agentsRequest: dto.GetAgentsRequest = {};
    const agentsResponse = await api.agents.GetAgents(agentsRequest);

    // Get conversations count
    const conversationsRequest: dto.GetConversationsRequest = {};
    const conversationsResponse =
      await api.messaging.GetConversations(conversationsRequest);

    // Get appointments count
    const appointmentsRequest: dto.GetAppointmentsRequest = {};
    const appointmentsResponse =
      await api.scheduling.GetAppointments(appointmentsRequest);

    return {
      totalAgents: agentsResponse.agents.length,
      activeConversations: conversationsResponse.conversations.filter(
        (c) => c.status === "open",
      ).length,
      pendingTasks: 0, // Would need a tasks endpoint
      todayAppointments: appointmentsResponse.appointments.length,
      unreadMessages: conversationsResponse.conversations.reduce(
        (sum, c) => sum + (c.unread_count || 0),
        0,
      ),
      revenue: undefined, // Would need a payments/billing endpoint
    };
  },

  async getRecentActivity(limit = 10): Promise<ActivityItem[]> {
    // Mock implementation - would need activity/events endpoint
    console.log("[Dashboard] Getting recent activity (mock)");
    return [];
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

export async function getDashboardStats(dateRange?: {
  start: string;
  end: string;
}) {
  return dashboardStatsService.getStats();
}

export async function getRecentActivity(limit = 10) {
  return dashboardStatsService.getRecentActivity(limit);
}

export async function getServices(): Promise<Service[]> {
  try {
    const api = await createServerApi("private");
    const request: dto.GetServicesRequest = {};
    const response = await api.scheduling.GetServices(request);
    return response.services.map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      duration: s.duration,
      price: s.price,
    }));
  } catch (error) {
    console.error("Failed to get services:", error);
    return [];
  }
}

export async function getScheduleSlots(date: string, serviceId?: string) {
  return schedulingService.getAvailableSlots(date, serviceId);
}

export async function getCustomers(limit = 100) {
  return await import("@/services/other-services.service").then((m) =>
    m.customersService.getCustomers(limit),
  );
}
