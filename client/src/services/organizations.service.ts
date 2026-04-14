/**
 * Authentication Service
 *
 * Real implementation using Encore-generated TypeScript client.
 */

import { createServerApi } from "@/lib/api";
import type { dto } from "@/generated/client";

export async function getOrganizations(
  request: dto.GetOrganizationsRequest,
): Promise<dto.GetOrganizationsResponse> {
  const api = await createServerApi();
  return await api.organizations.GetOrganizations(request);
}
