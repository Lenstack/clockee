import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function getAppointments(
  request: dto.GetAppointmentsRequest,
): Promise<dto.GetAppointmentsResponse> {
  const api = await createServerApi();
  return await api.scheduling.GetAppointments(request);
}
