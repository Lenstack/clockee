/**
 * Customers Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function getCustomers(
  request: dto.GetCustomersRequest,
): Promise<dto.GetCustomersResponse> {
  const api = await createServerApi();
  return await api.customers.GetCustomers(request);
}

export async function getCustomer(
  customerId: string,
): Promise<dto.GetCustomerResponse> {
  const api = await createServerApi();
  return await api.customers.GetCustomer(customerId);
}
