/**
 * Other Services - Real Implementation
 * 
 * Customers, Reviews, Integrations, Messaging, Staff, Waitlist
 * Using Encore-generated TypeScript client.
 */

import { createServerApi } from '@/lib/encore-client';

// ========== Types ==========

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  status: 'active' | 'inactive' | 'archived';
  createdAt: string;
}

export interface Review {
  id: string;
  customerId: string;
  customerName: string;
  rating: number;
  comment?: string;
  serviceId?: string;
  status: 'pending' | 'published' | 'hidden';
  createdAt: string;
  response?: string;
}

export interface Integration {
  id: string;
  provider: 'google' | 'microsoft' | 'slack' | 'zapier' | 'webhook';
  name: string;
  status: 'connected' | 'disconnected' | 'error';
  connectedAt?: string;
  settings?: Record<string, any>;
}

export interface Message {
  id: string;
  from: string;
  to: string;
  subject?: string;
  body: string;
  status: 'sent' | 'delivered' | 'failed';
  createdAt: string;
}

export interface Staff {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string;
  status: 'active' | 'inactive';
  specialties?: string[];
}

export interface WaitlistEntry {
  id: string;
  email: string;
  name?: string;
  phone?: string;
  status: 'waiting' | 'contacted' | 'converted' | 'removed';
  priority: 'normal' | 'high' | 'vip';
  addedAt: string;
}

// ========== Customers Service ==========

export const customersService = {
  async getCustomers(limit = 100): Promise<Customer[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetCustomers({ limit });
    return response.customers.map(c => ({
      id: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      company: c.company,
      status: c.status as Customer['status'],
      createdAt: c.created_at,
    }));
  },

  async getCustomer(id: string): Promise<Customer> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetCustomer(id);
    return {
      id: response.customer.id,
      name: response.customer.name,
      email: response.customer.email,
      phone: response.customer.phone,
      company: response.customer.company,
      status: response.customer.status as Customer['status'],
      createdAt: response.customer.created_at,
    };
  },

  async createCustomer(data: { name: string; email: string; phone?: string; company?: string }): Promise<Customer> {
    const api = await createServerApi('private');
    const response = await api.authentication.CreateCustomer(data);
    return {
      id: response.customer.id,
      name: response.customer.name,
      email: response.customer.email,
      phone: response.customer.phone,
      company: response.customer.company,
      status: 'active',
      createdAt: response.customer.created_at,
    };
  },

  async updateCustomer(id: string, data: Partial<{ name: string; email: string; phone: string; company: string; status: string }>): Promise<Customer> {
    const api = await createServerApi('private');
    const response = await api.authentication.UpdateCustomer(id, data);
    return {
      id: response.customer.id,
      name: response.customer.name,
      email: response.customer.email,
      phone: response.customer.phone,
      company: response.customer.company,
      status: response.customer.status as Customer['status'],
      createdAt: response.customer.created_at,
    };
  },

  async deleteCustomer(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.DeleteCustomer(id);
  },
};

// ========== Reviews Service ==========

export const reviewsService = {
  async getReviews(limit = 50): Promise<Review[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetReviews({ limit });
    return response.reviews.map(r => ({
      id: r.id,
      customerId: r.customer_id,
      customerName: r.customer_name,
      rating: r.rating,
      comment: r.comment,
      serviceId: r.service_id,
      status: r.status as Review['status'],
      createdAt: r.created_at,
      response: r.response,
    }));
  },

  async respondToReview(reviewId: string, response: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.RespondToReview(reviewId, { response });
  },

  async hideReview(reviewId: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.HideReview(reviewId);
  },

  async publishReview(reviewId: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.PublishReview(reviewId);
  },
};

// ========== Integrations Service ==========

export const integrationsService = {
  async getIntegrations(): Promise<Integration[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetIntegrations();
    return response.integrations.map(i => ({
      id: i.id,
      provider: i.provider as Integration['provider'],
      name: i.name,
      status: i.status as Integration['status'],
      connectedAt: i.connected_at,
      settings: i.settings,
    }));
  },

  async connectIntegration(provider: string, credentials: any): Promise<Integration> {
    const api = await createServerApi('private');
    const response = await api.authentication.ConnectIntegration(provider, credentials);
    return {
      id: response.integration.id,
      provider: response.integration.provider as Integration['provider'],
      name: response.integration.name,
      status: response.integration.status as Integration['status'],
      connectedAt: response.integration.connected_at,
      settings: response.integration.settings,
    };
  },

  async disconnectIntegration(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.DisconnectIntegration(id);
  },

  async updateIntegrationSettings(id: string, settings: Record<string, any>): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.UpdateIntegrationSettings(id, settings);
  },
};

// ========== Messaging Service ==========

export const messagingService = {
  async sendMessage(data: { to: string; subject?: string; body: string }): Promise<Message> {
    const api = await createServerApi('private');
    const response = await api.authentication.SendMessage(data);
    return {
      id: response.message.id,
      from: response.message.from,
      to: response.message.to,
      subject: response.message.subject,
      body: response.message.body,
      status: response.message.status as Message['status'],
      createdAt: response.message.created_at,
    };
  },

  async getMessageHistory(recipient: string, limit = 50): Promise<Message[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetMessageHistory({ recipient, limit });
    return response.messages.map(m => ({
      id: m.id,
      from: m.from,
      to: m.to,
      subject: m.subject,
      body: m.body,
      status: m.status as Message['status'],
      createdAt: m.created_at,
    }));
  },
};

// ========== Staff Service ==========

export const staffService = {
  async getStaff(): Promise<Staff[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetStaff();
    return response.staff.map(s => ({
      id: s.id,
      name: s.name,
      email: s.email,
      role: s.role,
      avatarUrl: s.avatar_url,
      status: s.status as Staff['status'],
      specialties: s.specialties,
    }));
  },

  async createStaff(data: { name: string; email: string; role: string; specialties?: string[] }): Promise<Staff> {
    const api = await createServerApi('private');
    const response = await api.authentication.CreateStaff(data);
    return {
      id: response.staff.id,
      name: response.staff.name,
      email: response.staff.email,
      role: response.staff.role,
      avatarUrl: response.staff.avatar_url,
      status: 'active',
      specialties: response.staff.specialties,
    };
  },

  async updateStaff(id: string, data: Partial<{ name: string; email: string; role: string; specialties: string[]; status: string }>): Promise<Staff> {
    const api = await createServerApi('private');
    const response = await api.authentication.UpdateStaff(id, data);
    return {
      id: response.staff.id,
      name: response.staff.name,
      email: response.staff.email,
      role: response.staff.role,
      avatarUrl: response.staff.avatar_url,
      status: response.staff.status as Staff['status'],
      specialties: response.staff.specialties,
    };
  },

  async deleteStaff(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.DeleteStaff(id);
  },
};

// ========== Waitlist Service ==========

export const waitlistService = {
  async getWaitlist(limit = 100): Promise<WaitlistEntry[]> {
    const api = await createServerApi('private');
    const response = await api.authentication.GetWaitlist({ limit });
    return response.entries.map(e => ({
      id: e.id,
      email: e.email,
      name: e.name,
      phone: e.phone,
      status: e.status as WaitlistEntry['status'],
      priority: e.priority as WaitlistEntry['priority'],
      addedAt: e.added_at,
    }));
  },

  async addToWaitlist(data: { email: string; name?: string; phone?: string; priority?: string }): Promise<WaitlistEntry> {
    const api = await createServerApi('private');
    const response = await api.authentication.AddToWaitlist(data);
    return {
      id: response.entry.id,
      email: response.entry.email,
      name: response.entry.name,
      phone: response.entry.phone,
      status: 'waiting',
      priority: (data.priority as WaitlistEntry['priority']) || 'normal',
      addedAt: response.entry.added_at,
    };
  },

  async updateWaitlistStatus(id: string, status: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.UpdateWaitlistStatus(id, { status });
  },

  async removeFromWaitlist(id: string): Promise<void> {
    const api = await createServerApi('private');
    await api.authentication.RemoveFromWaitlist(id);
  },
};

// ========== Combined Export ==========

export const otherServices = {
  customers: customersService,
  reviews: reviewsService,
  integrations: integrationsService,
  messaging: messagingService,
  staff: staffService,
  waitlist: waitlistService,
};

export default otherServices;
