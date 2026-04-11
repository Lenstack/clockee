/**
 * Global Type Definitions
 *
 * Phase 2: Basic types for authentication and user management
 *
 * TODO: Expand with all domain types as needed
 */

/**
 * User profile information
 */
export interface User {
  /** Unique user identifier */
  id: string;
  /** User's email address */
  email: string;
  /** User's display name */
  name: string;
  /** URL to user's avatar image */
  avatarUrl?: string | null;
  /** Whether email has been verified */
  emailVerified: boolean;
  /** Account creation timestamp */
  createdAt: string;
  /** Last update timestamp */
  updatedAt?: string;
}

/**
 * Organization information
 */
export interface Organization {
  /** Unique organization identifier */
  id: string;
  /** Organization name */
  name: string;
  /** Organization slug for URLs */
  slug: string;
  /** User's role in the organization */
  role: "owner" | "admin" | "member";
  /** URL to organization logo */
  logoUrl?: string | null;
  /** Organization creation timestamp */
  createdAt: string;
}

/**
 * Agent type
 */
export interface Agent {
  /** Unique agent identifier */
  id: string;
  /** Agent name */
  name: string;
  /** Agent description */
  description?: string;
  /** Agent status */
  status: "active" | "inactive" | "pending";
  /** Agent type */
  type: "custom" | "template";
  /** Organization ID */
  organizationId?: string;
  /** Agent creation timestamp */
  createdAt: string;
}

/**
 * API response type
 */
export interface ApiResponse<T = unknown> {
  /** HTTP status code */
  code: number;
  /** Response message */
  message: string;
  /** Response data */
  data?: T;
}

/**
 * Conversation with messages
 */
export interface Conversation {
  /** Unique conversation identifier */
  id: string;
  /** Conversation title/subject */
  title: string;
  /** Channel type (e.g., 'instagram', 'facebook', 'whatsapp') */
  channel: string;
  /** Contact name */
  contactName?: string;
  /** Contact avatar URL */
  contactAvatarUrl?: string | null;
  /** Last message preview */
  lastMessage?: string;
  /** Last message timestamp */
  lastMessageAt?: string;
  /** Unread message count */
  unreadCount?: number;
  /** Conversation status */
  status: "open" | "closed" | "pending";
  /** Assigned agent ID */
  assignedAgentId?: string;
  /** Messages in the conversation */
  messages?: Message[];
  /** Organization ID */
  organizationId?: string;
  /** Conversation creation timestamp */
  createdAt: string;
  /** Last update timestamp */
  updatedAt?: string;
}

/**
 * Message in a conversation
 */
export interface Message {
  /** Unique message identifier */
  id: string;
  /** Message content */
  content: string;
  /** Message sender role */
  role: "user" | "assistant" | "agent";
  /** Sender ID */
  senderId?: string;
  /** Message timestamp */
  createdAt: string;
}

/**
 * Dashboard statistics
 */
export interface DashboardStats {
  /** Total number of conversations */
  totalConversations: number;
  /** Number of active agents */
  activeAgents: number;
  /** Number of open conversations */
  openConversations: number;
  /** Number of closed conversations */
  closedConversations: number;
  /** Average response time (in minutes) */
  avgResponseTime: number;
  /** Customer satisfaction score (0-100) */
  satisfactionScore: number;
  /** Total appointments scheduled */
  totalAppointments: number;
  /** Revenue this period */
  revenue: number;
}

/**
 * Service offering
 */
export interface Service {
  /** Unique service identifier */
  id: string;
  /** Service name */
  name: string;
  /** Service description */
  description?: string;
  /** Service type */
  type: "one-time" | "recurring" | "subscription";
  /** Service duration in minutes */
  duration?: number;
  /** Service price */
  price?: number;
  /** Whether service is active */
  isActive: boolean;
  /** Organization ID */
  organizationId?: string;
  /** Service creation timestamp */
  createdAt: string;
}

/**
 * Schedule/time slot
 */
export interface ScheduleSlot {
  /** Unique slot identifier */
  id: string;
  /** Start time ISO string */
  startTime: string;
  /** End time ISO string */
  endTime: string;
  /** Whether slot is available */
  isAvailable: boolean;
  /** Related service ID */
  serviceId?: string;
  /** Related agent ID */
  agentId?: string;
}

/**
 * Customer/Contact type
 */
export interface Customer {
  /** Unique customer identifier */
  id: string;
  /** Customer name */
  name: string;
  /** Customer email */
  email?: string;
  /** Customer phone */
  phone?: string;
  /** Avatar URL */
  avatarUrl?: string | null;
  /** Total appointments */
  totalAppointments?: number;
  /** Last appointment date */
  lastAppointmentAt?: string;
  /** Organization ID */
  organizationId?: string;
  /** Customer creation timestamp */
  createdAt: string;
}

/**
 * Activity feed item
 */
export interface ActivityItem {
  /** Unique activity identifier */
  id: string;
  /** Activity type */
  type: "conversation" | "appointment" | "agent" | "system";
  /** Activity title */
  title: string;
  /** Activity description */
  description: string;
  /** Related entity ID */
  entityId?: string;
  /** Related entity type */
  entityType?: string;
  /** Activity timestamp */
  createdAt: string;
}
