/**
 * Dashboard Service
 * 
 * Phase 3: Placeholder implementation with mock data
 * All functions return mock data for UI testing
 * 
 * TODO: Replace with actual API calls to dashboard endpoints
 */

import type { DashboardStats, ActivityItem, Customer, ScheduleSlot, Service } from '@/types';

/**
 * Get dashboard statistics
 * 
 * @param dateRange - Date range for stats (e.g., '7d', '30d')
 * @returns Promise resolving to dashboard stats
 * 
 * TODO: Implement API call to /dashboard/stats endpoint
 */
export async function getDashboardStats(dateRange?: string): Promise<DashboardStats> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.dashboard.getStats({ dateRange });
  
  console.log('[DashboardService] Mock getDashboardStats', { dateRange });
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  return {
    totalConversations: 248,
    activeAgents: 3,
    openConversations: 12,
    closedConversations: 236,
    avgResponseTime: 4.5,
    satisfactionScore: 94,
    totalAppointments: 89,
    revenue: 12450.00,
  };
}

/**
 * Get recent activity feed
 * 
 * @param limit - Maximum number of items to return
 * @returns Promise resolving to activity items
 * 
 * TODO: Implement API call to /dashboard/activity endpoint
 */
export async function getRecentActivity(limit?: number): Promise<ActivityItem[]> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.dashboard.getActivity({ limit });
  
  console.log('[DashboardService] Mock getRecentActivity', { limit });
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  // Mock activity data
  const mockActivities: ActivityItem[] = [
    {
      id: 'activity-1',
      type: 'conversation',
      title: 'New conversation started',
      description: 'John Doe started a conversation about product inquiry',
      entityId: 'conv-1',
      entityType: 'conversation',
      createdAt: '2024-04-10T10:30:00Z',
    },
    {
      id: 'activity-2',
      type: 'appointment',
      title: 'Appointment scheduled',
      description: 'Jane Smith booked an appointment for tomorrow',
      entityId: 'appt-1',
      entityType: 'appointment',
      createdAt: '2024-04-10T11:15:00Z',
    },
    {
      id: 'activity-3',
      type: 'agent',
      title: 'Agent status changed',
      description: 'Customer Support Bot is now active',
      entityId: 'agent-1',
      entityType: 'agent',
      createdAt: '2024-04-10T09:00:00Z',
    },
    {
      id: 'activity-4',
      type: 'conversation',
      title: 'Conversation closed',
      description: 'Bob Johnson conversation resolved successfully',
      entityId: 'conv-3',
      entityType: 'conversation',
      createdAt: '2024-04-09T16:45:00Z',
    },
    {
      id: 'activity-5',
      type: 'system',
      title: 'System update',
      description: 'Dashboard performance optimizations deployed',
      createdAt: '2024-04-09T14:00:00Z',
    },
  ];
  
  if (limit) {
    return mockActivities.slice(0, limit);
  }
  
  return mockActivities;
}

/**
 * Get available services
 * 
 * @returns Promise resolving to services list
 * 
 * TODO: Implement API call to /services endpoint
 */
export async function getServices(): Promise<Service[]> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.services.list();
  
  console.log('[DashboardService] Mock getServices');
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  return [
    {
      id: 'service-1',
      name: 'Consultation',
      description: '30-minute consultation session',
      type: 'one-time',
      duration: 30,
      price: 50,
      isActive: true,
      organizationId: 'org-1',
      createdAt: '2024-01-01T00:00:00Z',
    },
    {
      id: 'service-2',
      name: 'Follow-up',
      description: '15-minute follow-up call',
      type: 'one-time',
      duration: 15,
      price: 25,
      isActive: true,
      organizationId: 'org-1',
      createdAt: '2024-01-15T00:00:00Z',
    },
    {
      id: 'service-3',
      name: 'Premium Package',
      description: 'Weekly sessions for a month',
      type: 'recurring',
      duration: 60,
      price: 180,
      isActive: true,
      organizationId: 'org-1',
      createdAt: '2024-02-01T00:00:00Z',
    },
    {
      id: 'service-4',
      name: 'Monthly Subscription',
      description: 'Unlimited support for a month',
      type: 'subscription',
      duration: null,
      price: 299,
      isActive: true,
      organizationId: 'org-1',
      createdAt: '2024-02-15T00:00:00Z',
    },
  ];
}

/**
 * Get available schedule slots
 * 
 * @param date - Date to check availability (ISO string)
 * @param serviceId - Filter by service ID
 * @returns Promise resolving to available slots
 * 
 * TODO: Implement API call to /scheduling/slots endpoint
 */
export async function getScheduleSlots(date?: string, serviceId?: string): Promise<ScheduleSlot[]> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.scheduling.getSlots({ date, serviceId });
  
  console.log('[DashboardService] Mock getScheduleSlots', { date, serviceId });
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  // Mock schedule slots for next 7 days
  const slots: ScheduleSlot[] = [];
  const baseDate = date ? new Date(date) : new Date();
  
  for (let day = 0; day < 7; day++) {
    const currentDate = new Date(baseDate);
    currentDate.setDate(currentDate.getDate() + day);
    
    // Create 8-hour work day slots (9 AM - 5 PM)
    for (let hour = 9; hour < 17; hour++) {
      const startTime = new Date(currentDate);
      startTime.setHours(hour, 0, 0, 0);
      
      const endTime = new Date(startTime);
      endTime.setHours(hour + 1, 0, 0, 0);
      
      slots.push({
        id: `slot-${day}-${hour}`,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        isAvailable: Math.random() > 0.3, // 70% availability
        serviceId: serviceId || 'service-1',
      });
    }
  }
  
  return slots;
}

/**
 * Get customers list
 * 
 * @param limit - Maximum number of customers
 * @returns Promise resolving to customers list
 * 
 * TODO: Implement API call to /customers endpoint
 */
export async function getCustomers(limit?: number): Promise<Customer[]> {
  // TODO: Replace with actual API call
  // const api = getApiClient();
  // return api.customers.list({ limit });
  
  console.log('[DashboardService] Mock getCustomers', { limit });
  
  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 300));
  
  const mockCustomers: Customer[] = [
    {
      id: 'customer-1',
      name: 'John Doe',
      email: 'john.doe@example.com',
      phone: '+1-555-0101',
      avatarUrl: null,
      totalAppointments: 5,
      lastAppointmentAt: '2024-04-09T14:00:00Z',
      organizationId: 'org-1',
      createdAt: '2024-01-15T00:00:00Z',
    },
    {
      id: 'customer-2',
      name: 'Jane Smith',
      email: 'jane.smith@example.com',
      phone: '+1-555-0102',
      avatarUrl: null,
      totalAppointments: 8,
      lastAppointmentAt: '2024-04-10T11:00:00Z',
      organizationId: 'org-1',
      createdAt: '2024-02-20T00:00:00Z',
    },
    {
      id: 'customer-3',
      name: 'Bob Johnson',
      email: 'bob.johnson@example.com',
      phone: '+1-555-0103',
      avatarUrl: null,
      totalAppointments: 3,
      lastAppointmentAt: '2024-04-08T16:00:00Z',
      organizationId: 'org-1',
      createdAt: '2024-03-10T00:00:00Z',
    },
  ];
  
  if (limit) {
    return mockCustomers.slice(0, limit);
  }
  
  return mockCustomers;
}
