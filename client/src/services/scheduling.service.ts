/**
 * Scheduling Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function getAvailabilities(
  request: dto.GetAvailabilitiesRequest,
): Promise<dto.GetAvailabilitiesResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.GetAvailabilities(request);
}

export async function getAppointments(
  request: dto.GetAppointmentsRequest,
): Promise<dto.GetAppointmentsResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.GetAppointments(request);
}

export async function getAppointment(
  id: string,
): Promise<dto.GetAppointmentResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.GetAppointment(id);
}

export async function createAppointment(
  request: dto.CreateAppointmentRequest,
): Promise<dto.CreateAppointmentResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.CreateAppointment(request);
}

export async function updateAppointment(
  id: string,
  request: dto.UpdateAppointmentRequest,
): Promise<dto.UpdateAppointmentResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.UpdateAppointment(id, request);
}

export async function updateAppointmentStatus(
  id: string,
  request: dto.UpdateAppointmentStatusRequest,
): Promise<void> {
  const api = await createServerApi("private");
  await api.scheduling.UpdateAppointmentStatus(id, request);
}

export async function deleteAppointment(id: string): Promise<void> {
  const api = await createServerApi("private");
  await api.scheduling.DeleteAppointment(id);
}

export async function getLocations(
  request: dto.GetLocationsRequest,
): Promise<dto.GetLocationsResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.GetLocations(request);
}

export async function getServices(
  request: dto.GetServicesRequest,
): Promise<dto.GetServicesResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.GetServices(request);
}

export async function getWaitlist(
  request: dto.GetWaitlistRequest,
): Promise<dto.GetWaitlistResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.GetWaitlist(request);
}

export async function addToWaitlist(
  request: dto.AddToWaitlistRequest,
): Promise<dto.AddToWaitlistResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.AddToWaitlist(request);
}

export async function getStaff(
  request: dto.GetStaffRequest,
): Promise<dto.GetStaffResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.GetStaff(request);
}

export async function createStaff(
  request: dto.CreateStaffRequest,
): Promise<dto.CreateStaffResponse> {
  const api = await createServerApi("private");
  return await api.scheduling.CreateStaff(request);
}
