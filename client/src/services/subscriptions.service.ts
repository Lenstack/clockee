/**
 * Subscriptions Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function getCustomerMemberships(
  organizationId: string,
  request: dto.GetCustomerMembershipsRequest,
): Promise<dto.GetCustomerMembershipsResponse> {
  const api = await createServerApi("private");
  return await api.subscriptions.GetCustomerMemberships(
    organizationId,
    request,
  );
}

export async function cancelSubscription(
  organizationId: string,
): Promise<void> {
  const api = await createServerApi("private");
  await api.subscriptions.CancelSubscription(organizationId);
}

export async function getUsage(
  request: dto.GetUsageRequest,
): Promise<dto.GetUsageResponse> {
  const api = await createServerApi("private");
  return await api.usage.GetUsage(request);
}

export async function getInvoices(
  organizationId: string,
): Promise<dto.GetInvoicesResponse> {
  const api = await createServerApi("private");
  return await api.subscriptions.GetInvoices(organizationId);
}

export async function getPlans(): Promise<dto.GetPlansResponse> {
  const api = await createServerApi("private");
  return await api.subscriptions.GetPlans();
}

export async function createCheckoutSession(
  organizationId: string,
  request: dto.CreateCheckoutSessionRequest,
): Promise<dto.CreateCheckoutSessionResponse> {
  const api = await createServerApi("private");
  return await api.subscriptions.CreateCheckoutSession(organizationId, request);
}

export async function createCustomerPortalSession(
  organizationId: string,
  request: dto.CreateCustomerPortalSessionRequest,
): Promise<dto.CreateCustomerPortalSessionResponse> {
  const api = await createServerApi("private");
  return await api.subscriptions.CreateCustomerPortalSession(
    organizationId,
    request,
  );
}

export async function getPackages(
  organizationId: string,
): Promise<dto.GetPackagesResponse> {
  const api = await createServerApi("private");
  return await api.subscriptions.GetPackages(organizationId);
}

export async function getCustomerPackages(
  organizationId: string,
  request: dto.GetCustomerPackagesRequest,
): Promise<dto.GetCustomerPackagesResponse> {
  const api = await createServerApi("private");
  return await api.customers.GetCustomerPackages(organizationId, request);
}
