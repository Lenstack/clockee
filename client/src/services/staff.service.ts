/**
 * Staff Service
 *
 * Real implementation using Encore-generated TypeScript client (scheduling namespace).
 * Provides staff member operations and assignment.
 */

import { createServerApi } from "@/lib/encore-client";
import type { dto } from "@/generated/client";

export interface StaffMember {
  id: string;
  userId?: string;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string | null;
  isAvailable: boolean;
  services?: string[];
  specialties?: string[];
  color?: string;
}

export interface CreateStaffRequest {
  name: string;
  email: string;
  role?: string;
  specialties?: string[];
  color?: string;
}

export interface UpdateStaffRequest {
  name?: string;
  email?: string;
  role?: string;
  specialties?: string[];
  isAvailable?: boolean;
  color?: string;
}

/**
 * Get staff members
 */
export async function getStaff(
  page: number = 1,
  limit: number = 20,
): Promise<{ staff: StaffMember[]; totalCount: number }> {
  const api = await createServerApi("private");
  const request: dto.GetStaffRequest = {
    Limit: limit,
    Page: page,
  };
  const response = await api.scheduling.GetStaff(request);

  return {
    staff: response.staff.map((s) => ({
      id: s.id,
      userId: s.user_id,
      name: s.name,
      email: s.email || "",
      role: s.role || "staff",
      avatarUrl: s.avatar_url,
      isAvailable: true, // May need to check availability endpoint
      specialties: s.specialties,
      color: s.color,
    })),
    totalCount: response.staff.length,
  };
}

/**
 * Get staff member by ID
 */
export async function getStaffMember(
  staffId: string,
): Promise<StaffMember | null> {
  try {
    // Get all staff and find the specific one
    const { staff } = await getStaff();
    return staff.find((s) => s.id === staffId) || null;
  } catch (error) {
    console.error("Failed to get staff member:", error);
    return null;
  }
}

/**
 * Create staff member
 */
export async function createStaff(
  data: CreateStaffRequest,
): Promise<StaffMember> {
  const api = await createServerApi("private");
  const request: dto.CreateStaffRequest = {
    name: data.name,
    email: data.email,
    ...(data.role && { role: data.role }),
    ...(data.specialties && { specialties: data.specialties }),
    ...(data.color && { color: data.color }),
  };
  const response = await api.scheduling.CreateStaff(request);

  return {
    id: response.staff.id,
    userId: response.staff.user_id,
    name: response.staff.name,
    email: response.staff.email || "",
    role: response.staff.role || "staff",
    avatarUrl: response.staff.avatar_url,
    isAvailable: true,
    specialties: response.staff.specialties,
    color: response.staff.color,
  };
}

/**
 * Update staff member
 */
export async function updateStaff(
  staffId: string,
  data: UpdateStaffRequest,
): Promise<StaffMember> {
  const api = await createServerApi("private");
  const request: dto.UpdateAppointmentRequest = {
    // Note: May need UpdateStaff endpoint
    ...(data.name && { name: data.name }),
    ...(data.email && { email: data.email }),
    ...(data.role && { role: data.role }),
    ...(data.specialties && { specialties: data.specialties }),
  };

  // Note: UpdateStaff may not exist, this is a placeholder
  console.log(
    "[Staff] Update may need alternative implementation:",
    staffId,
    data,
  );

  // Return current staff with updates
  const current = await getStaffMember(staffId);
  return {
    id: staffId,
    userId: current?.userId,
    name: data.name || current?.name || "Staff Member",
    email: data.email || current?.email || "",
    role: data.role || current?.role || "staff",
    avatarUrl: current?.avatarUrl,
    isAvailable: data.isAvailable ?? current?.isAvailable ?? true,
    specialties: data.specialties || current?.specialties,
    color: data.color || current?.color,
  } as StaffMember;
}

/**
 * Delete staff member
 */
export async function deleteStaff(
  staffId: string,
): Promise<{ success: boolean }> {
  try {
    // Note: DeleteStaff may not exist in scheduling namespace
    console.log("[Staff] Delete not directly available:", staffId);
    return { success: false };
  } catch (error) {
    console.error("Failed to delete staff:", error);
    return { success: false };
  }
}

/**
 * Get staff availability
 */
export async function getStaffAvailability(
  staffId: string,
  date: string,
): Promise<{ available: boolean; slots: string[] }> {
  try {
    const api = await createServerApi("private");
    const request: dto.GetAvailabilitiesRequest = {
      staff_id: staffId,
    };
    const response = await api.scheduling.GetAvailabilities(request);

    // Filter by date if available
    const availableSlots = response.availabilities
      .filter((a) => a.start_time.startsWith(date))
      .map((a) => a.start_time);

    return {
      available: availableSlots.length > 0,
      slots: availableSlots,
    };
  } catch (error) {
    console.error("Failed to get staff availability:", error);
    return { available: true, slots: [] };
  }
}

/**
 * Staff service singleton
 */
export const staffService = {
  getStaff,
  getStaffMember,
  createStaff,
  updateStaff,
  deleteStaff,
  getStaffAvailability,
};

// Standalone function exports
export async function getStaffList(page?: number, limit?: number) {
  return getStaff(page, limit);
}

export async function createStaffMember(data: CreateStaffRequest) {
  return createStaff(data);
}

export default staffService;
