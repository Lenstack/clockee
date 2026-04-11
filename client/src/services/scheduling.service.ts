/**
 * Scheduling Service
 *
 * Real implementation using Encore-generated TypeScript client.
 * Provides scheduling slots and booking operations.
 */

import { createServerApi } from "@/lib/encore-client";
import type { dto } from "@/generated/client";

export interface ScheduleSlot {
  id: string;
  startTime: string;
  endTime: string;
  serviceId?: string;
  staffId?: string;
  isAvailable: boolean;
  isBooked: boolean;
}

export interface Booking {
  id: string;
  customerId?: string;
  customerName?: string;
  customerEmail?: string;
  serviceId?: string;
  serviceName?: string;
  staffId?: string;
  staffName?: string;
  startTime: string;
  endTime: string;
  status: "pending" | "confirmed" | "cancelled" | "completed";
  notes?: string;
  createdAt: string;
}

export interface CreateBookingRequest {
  startTime: string;
  endTime: string;
  customerId?: string;
  staffId?: string;
  serviceId?: string;
  notes?: string;
}

export const schedulingService = {
  /**
   * Get available schedule slots
   */
  async getAvailableSlots(staffId?: string): Promise<ScheduleSlot[]> {
    const api = await createServerApi("private");
    const request: dto.GetAvailabilitiesRequest = {
      ...(staffId && { staff_id: staffId }),
    };
    const response = await api.scheduling.GetAvailabilities(request);

    return response.availabilities.map((s) => ({
      id: s.id,
      startTime: s.start_time,
      endTime: s.end_time,
      isAvailable: s.is_available ?? true,
      isBooked: s.is_booked ?? false,
      serviceId: s.service_id,
      staffId: s.staff_id,
    }));
  },

  /**
   * Get bookings/appointments
   */
  async getBookings(
    filters: { status?: string; customerId?: string; staffId?: string } = {},
    page: number = 1,
    limit: number = 20,
  ): Promise<{ bookings: Booking[]; totalCount: number }> {
    const api = await createServerApi("private");
    const request: dto.GetAppointmentsRequest = {
      ...(filters.customerId && { customer_id: filters.customerId }),
      ...(filters.staffId && { staff_id: filters.staffId }),
      ...(filters.status && {
        status: filters.status as dto.GetAppointmentsRequest["status"],
      }),
      Page: page,
      Limit: limit,
    };
    const response = await api.scheduling.GetAppointments(request);

    return {
      bookings: response.appointments.map((a) => ({
        id: a.id,
        customerId: a.customer_id,
        customerName: a.customer_name,
        customerEmail: a.customer_email,
        serviceId: a.service_id,
        serviceName: a.service_name,
        staffId: a.staff_id,
        staffName: a.staff_name,
        startTime: a.start_time,
        endTime: a.end_time,
        status: (a.status as Booking["status"]) || "pending",
        notes: a.notes,
        createdAt: a.created_at,
      })),
      totalCount: response.appointments.length,
    };
  },

  /**
   * Get booking by ID
   */
  async getBooking(bookingId: string): Promise<Booking | null> {
    try {
      const api = await createServerApi("private");
      const response = await api.scheduling.GetAppointment(bookingId);

      return {
        id: response.appointment.id,
        customerId: response.appointment.customer_id,
        customerName: response.appointment.customer_name,
        customerEmail: response.appointment.customer_email,
        serviceId: response.appointment.service_id,
        serviceName: response.appointment.service_name,
        staffId: response.appointment.staff_id,
        staffName: response.appointment.staff_name,
        startTime: response.appointment.start_time,
        endTime: response.appointment.end_time,
        status: (response.appointment.status as Booking["status"]) || "pending",
        notes: response.appointment.notes,
        createdAt: response.appointment.created_at,
      };
    } catch (error) {
      console.error("Failed to get booking:", error);
      return null;
    }
  },

  /**
   * Create booking/appointment
   */
  async createBooking(data: CreateBookingRequest): Promise<Booking> {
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

    return {
      id: response.appointment.id,
      customerId: response.appointment.customer_id,
      customerName: response.appointment.customer_name,
      customerEmail: response.appointment.customer_email,
      serviceId: response.appointment.service_id,
      serviceName: response.appointment.service_name,
      staffId: response.appointment.staff_id,
      staffName: response.appointment.staff_name,
      startTime: response.appointment.start_time,
      endTime: response.appointment.end_time,
      status: (response.appointment.status as Booking["status"]) || "pending",
      notes: response.appointment.notes,
      createdAt: response.appointment.created_at,
    };
  },

  /**
   * Update booking
   */
  async updateBooking(
    bookingId: string,
    data: Partial<CreateBookingRequest> & { status?: string },
  ): Promise<Booking> {
    const api = await createServerApi("private");
    const request: dto.UpdateAppointmentRequest = {
      ...(data.startTime && { start_time: data.startTime }),
      ...(data.endTime && { end_time: data.endTime }),
      ...(data.notes && { notes: data.notes }),
    };
    const response = await api.scheduling.UpdateAppointment(bookingId, request);

    return {
      id: response.appointment.id,
      customerId: response.appointment.customer_id,
      customerName: response.appointment.customer_name,
      customerEmail: response.appointment.customer_email,
      serviceId: response.appointment.service_id,
      serviceName: response.appointment.service_name,
      staffId: response.appointment.staff_id,
      staffName: response.appointment.staff_name,
      startTime: response.appointment.start_time,
      endTime: response.appointment.end_time,
      status: (response.appointment.status as Booking["status"]) || "pending",
      notes: response.appointment.notes,
      createdAt: response.appointment.created_at,
    };
  },

  /**
   * Update booking status
   */
  async updateBookingStatus(bookingId: string, status: string): Promise<void> {
    const api = await createServerApi("private");
    const request: dto.UpdateAppointmentStatusRequest = {
      status: status as dto.UpdateAppointmentStatusRequest["status"],
    };
    await api.scheduling.UpdateAppointmentStatus(bookingId, request);
  },

  /**
   * Cancel booking
   */
  async cancelBooking(bookingId: string): Promise<void> {
    const api = await createServerApi("private");
    await api.scheduling.DeleteAppointment(bookingId);
  },

  /**
   * Get locations
   */
  async getLocations(): Promise<
    Array<{ id: string; name: string; address?: string }>
  > {
    const api = await createServerApi("private");
    const request: dto.GetLocationsRequest = {};
    const response = await api.scheduling.GetLocations(request);

    return response.locations.map((l) => ({
      id: l.id,
      name: l.name,
      address: l.address,
    }));
  },

  /**
   * Get services
   */
  async getServices(): Promise<
    Array<{ id: string; name: string; duration?: number; price?: number }>
  > {
    const api = await createServerApi("private");
    const request: dto.GetServicesRequest = {};
    const response = await api.scheduling.GetServices(request);

    return response.services.map((s) => ({
      id: s.id,
      name: s.name,
      duration: s.duration,
      price: s.price,
    }));
  },
};

// Standalone function exports
export async function getAvailableSlots(
  staffId?: string,
): Promise<ScheduleSlot[]> {
  return schedulingService.getAvailableSlots(staffId);
}

export async function getBookings(
  filters?: { status?: string; customerId?: string; staffId?: string },
  page?: number,
  limit?: number,
): Promise<{ bookings: Booking[]; totalCount: number }> {
  return schedulingService.getBookings(filters, page, limit);
}

export async function createBooking(
  data: CreateBookingRequest,
): Promise<Booking> {
  return schedulingService.createBooking(data);
}

export async function cancelBooking(bookingId: string): Promise<void> {
  return schedulingService.cancelBooking(bookingId);
}

export default schedulingService;
