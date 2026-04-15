import { getAppointments } from "@/services/scheduling.service";
import { useQuery } from "@tanstack/react-query";

export function useAppointments(page = 1, limit = 10) {
  return useQuery({
    queryKey: ["appointments", page, limit],
    queryFn: () =>
      getAppointments({
        OrganizationId: "",
        Status: "",
        CustomerId: "",
        StaffId: "",
        Page: page,
        Limit: limit,
      }),
  });
}
