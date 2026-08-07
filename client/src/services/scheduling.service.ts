import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function getAppointments(
  request: dto.GetAppointmentsRequest,
): Promise<dto.GetAppointmentsResponse> {
  const api = await createServerApi();
  return await api.scheduling.GetAppointments(request);
}

export async function createService(
  request: dto.CreateServiceRequest,
): Promise<dto.CreateServiceResponse> {
  const api = await createServerApi();
  return await api.scheduling.CreateService(request);
}

export async function createStaff(
  request: dto.CreateStaffRequest,
): Promise<dto.CreateStaffResponse> {
  const api = await createServerApi();
  return await api.scheduling.CreateStaff(request);
}

export async function createAvailability(
  request: dto.CreateAvailabilityRequest,
): Promise<dto.CreateAvailabilityResponse> {
  const api = await createServerApi();
  return await api.scheduling.CreateAvailability(request);
}
