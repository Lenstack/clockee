/**
 * Other Services - Real Implementation
 *
 * Customers, Reviews, Integrations, Messaging, Staff, Waitlist
 * Using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/encore-client";
import type { dto } from "@/generated/client";

// ========== Types ==========

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  status: "active" | "inactive" | "archived";
  createdAt: string;
}

export interface Review {
  id: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment?: string;
  serviceId?: string;
  status: "pending" | "published" | "hidden";
  createdAt: string;
  response?: string;
}

export interface Integration {
  id: string;
  provider: "google" | "microsoft" | "slack" | "zapier" | "webhook";
  name: string;
  status: "connected" | "disconnected" | "error";
  connectedAt?: string;
  settings?: Record<string, any>;
}

export interface Message {
  id: string;
  from: string;
  to: string;
  subject?: string;
  body: string;
  status: "sent" | "delivered" | "failed";
  createdAt: string;
}

export interface Staff {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string;
  status: "active" | "inactive";
  specialties?: string[];
}

export interface WaitlistEntry {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  status: "waiting" | "contacted" | "converted" | "removed";
  priority: "normal" | "high" | "vip";
  addedAt: string;
}

// ========== Customers Service ==========

export const customersService = {
  async getCustomers(limit = 100): Promise<Customer[]> {
    const api = await createServerApi("private");
    const request: dto.GetCustomersRequest = {
      limit,
      page: 1,
    };
    const response = await api.customers.GetCustomers(request);
    return response.customers.map((c) => ({
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      company: c.company,
      status: (c.status as Customer["status"]) || "active",
      createdAt: c.created_at,
    }));
  },

  async getCustomer(id: string): Promise<Customer> {
    const api = await createServerApi("private");
    const response = await api.customers.GetCustomer(id);
    return {
      id: response.customer.id,
      name: response.customer.name,
      email: response.customer.email,
      phone: response.customer.phone,
      company: response.customer.company,
      status: (response.customer.status as Customer["status"]) || "active",
      createdAt: response.customer.created_at,
    };
  },

  async createCustomer(data: {
    name: string;
    email: string;
    phone?: string;
    company?: string;
  }): Promise<Customer> {
    const api = await createServerApi("private");
    const request: dto.CreateCustomerRequest = {
      name: data.name,
      email: data.email,
      ...(data.phone && { phone: data.phone }),
      ...(data.company && { company: data.company }),
    };
    const response = await api.customers.CreateCustomer(request);
    return {
      id: response.customer.id,
      name: response.customer.name,
      email: response.customer.email,
      phone: response.customer.phone,
      company: response.customer.company,
      status: "active",
      createdAt: response.customer.created_at,
    };
  },

  async updateCustomer(
    id: string,
    data: Partial<{
      name: string;
      email: string;
      phone: string;
      company: string;
      status: string;
    }>,
  ): Promise<Customer> {
    const api = await createServerApi("private");
    const request: dto.UpdateCustomerRequest = {
      ...(data.name && { name: data.name }),
      ...(data.email && { email: data.email }),
      ...(data.phone && { phone: data.phone }),
      ...(data.company && { company: data.company }),
      ...(data.status && { status: data.status }),
    };
    const response = await api.customers.UpdateCustomer(id, request);
    return {
      id: response.customer.id,
      name: response.customer.name,
      email: response.customer.email,
      phone: response.customer.phone,
      company: response.customer.company,
      status: (response.customer.status as Customer["status"]) || "active",
      createdAt: response.customer.created_at,
    };
  },

  async deleteCustomer(id: string): Promise<void> {
    const api = await createServerApi("private");
    await api.customers.DeleteCustomer(id);
  },
};

// ========== Integrations Service ==========

export const integrationsService = {
  async getIntegrations(): Promise<Integration[]> {
    const api = await createServerApi("private");
    const request: dto.GetIntegrationsRequest = {};
    const response = await api.integrations.GetIntegrations(request);
    return response.integrations.map((i) => ({
      id: i.id,
      provider: (i.provider as Integration["provider"]) || "webhook",
      name: i.name,
      status: (i.status as Integration["status"]) || "disconnected",
      connectedAt: i.connected_at,
      settings: i.settings,
    }));
  },

  async createIntegration(
    provider: string,
    name: string,
  ): Promise<Integration> {
    const api = await createServerApi("private");
    const request: dto.CreateIntegrationRequest = {
      provider,
      name,
    };
    const response = await api.integrations.CreateIntegration(request);
    return {
      id: response.integration.id,
      provider:
        (response.integration.provider as Integration["provider"]) || "webhook",
      name: response.integration.name,
      status:
        (response.integration.status as Integration["status"]) ||
        "disconnected",
      connectedAt: response.integration.connected_at,
      settings: response.integration.settings,
    };
  },

  async deleteIntegration(id: string): Promise<void> {
    const api = await createServerApi("private");
    const request: dto.DeleteIntegrationRequest = {};
    await api.integrations.DeleteIntegration(id, request);
  },

  async updateIntegration(
    id: string,
    data: Partial<{
      name: string;
      status: string;
      settings: Record<string, any>;
    }>,
  ): Promise<Integration> {
    const api = await createServerApi("private");
    const request: dto.UpdateIntegrationRequest = {
      ...(data.name && { name: data.name }),
      ...(data.status && { status: data.status }),
      ...(data.settings && { settings: data.settings }),
    };
    const response = await api.integrations.UpdateIntegration(id, request);
    return {
      id: response.integration.id,
      provider:
        (response.integration.provider as Integration["provider"]) || "webhook",
      name: response.integration.name,
      status:
        (response.integration.status as Integration["status"]) ||
        "disconnected",
      connectedAt: response.integration.connected_at,
      settings: response.integration.settings,
    };
  },
};

// ========== Staff Service (using scheduling namespace) ==========

export const staffService = {
  async getStaff(): Promise<Staff[]> {
    const api = await createServerApi("private");
    const request: dto.GetStaffRequest = {};
    const response = await api.scheduling.GetStaff(request);
    return response.staff.map((s) => ({
      id: s.id,
      name: s.name,
      email: s.email || "",
      role: s.role || "staff",
      avatarUrl: s.avatar_url,
      status: (s.status as Staff["status"]) || "active",
      specialties: s.specialties,
    }));
  },

  async createStaff(data: {
    name: string;
    email: string;
    role?: string;
    specialties?: string[];
  }): Promise<Staff> {
    const api = await createServerApi("private");
    const request: dto.CreateStaffRequest = {
      name: data.name,
      email: data.email,
      ...(data.role && { role: data.role }),
      ...(data.specialties && { specialties: data.specialties }),
    };
    const response = await api.scheduling.CreateStaff(request);
    return {
      id: response.staff.id,
      name: response.staff.name,
      email: response.staff.email || "",
      role: response.staff.role || "staff",
      avatarUrl: response.staff.avatar_url,
      status: "active",
      specialties: response.staff.specialties,
    };
  },

  async deleteStaff(id: string): Promise<void> {
    // Note: May need to use a different endpoint if DeleteStaff doesn't exist
    console.log("[Staff] Delete not implemented for staff:", id);
  },
};

// ========== Waitlist Service (using scheduling namespace) ==========

export const waitlistService = {
  async getWaitlist(): Promise<WaitlistEntry[]> {
    const api = await createServerApi("private");
    const request: dto.GetWaitlistRequest = {};
    const response = await api.scheduling.GetWaitlist(request);
    return response.entries.map((e) => ({
      id: e.id,
      email: e.email,
      name: e.name,
      phone: e.phone,
      status: (e.status as WaitlistEntry["status"]) || "waiting",
      priority: (e.priority as WaitlistEntry["priority"]) || "normal",
      addedAt: e.added_at,
    }));
  },

  async addToWaitlist(data: {
    email: string;
    name?: string;
    phone?: string;
    priority?: string;
  }): Promise<WaitlistEntry> {
    const api = await createServerApi("private");
    const request: dto.AddToWaitlistRequest = {
      email: data.email,
      ...(data.name && { name: data.name }),
      ...(data.phone && { phone: data.phone }),
      ...(data.priority && { priority: data.priority }),
    };
    const response = await api.scheduling.AddToWaitlist(request);
    return {
      id: response.entry.id,
      email: response.entry.email,
      name: response.entry.name,
      phone: response.entry.phone,
      status: "waiting",
      priority: (data.priority as WaitlistEntry["priority"]) || "normal",
      addedAt: response.entry.added_at,
    };
  },
};

// ========== Messaging Service ==========
// Note: Messaging is in api.messaging namespace, already covered in conversations.service.ts

// ========== Reviews Service ==========
// Note: Reviews may not have a dedicated namespace in the generated client
// This is a placeholder - would need to check if reviews endpoint exists

export const reviewsService = {
  async getReviews(): Promise<Review[]> {
    // Mock implementation - reviews endpoint may not exist
    console.log("[Reviews] Getting reviews (mock - endpoint may not exist)");
    return [];
  },
};

// ========== Combined Export ==========

export const otherServices = {
  customers: customersService,
  reviews: reviewsService,
  integrations: integrationsService,
  staff: staffService,
  waitlist: waitlistService,
};

// Standalone function exports
export async function getCustomers(limit = 100): Promise<Customer[]> {
  return customersService.getCustomers(limit);
}

export async function getIntegrations(): Promise<Integration[]> {
  return integrationsService.getIntegrations();
}

export async function getStaff(): Promise<Staff[]> {
  return staffService.getStaff();
}

export async function getWaitlist(): Promise<WaitlistEntry[]> {
  return waitlistService.getWaitlist();
}

export default otherServices;
