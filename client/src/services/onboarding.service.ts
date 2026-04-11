/**
 * Onboarding Service
 *
 * Phase 5: Placeholder implementation with mock data
 * All functions return mock data for UI testing
 *
 * TODO: Replace with actual API calls to onboarding endpoints
 * TODO: Implement error handling and retry logic
 */

import type {
  BusinessData,
  ServiceData,
  AvailabilityData,
} from "@/stores/onboarding.store";

/**
 * Response from submitting business info
 */
export interface SubmitBusinessResponse {
  success: boolean;
  organizationId: string;
  message?: string;
}

/**
 * Response from submitting services
 */
export interface SubmitServicesResponse {
  success: boolean;
  serviceIds: string[];
  message?: string;
}

/**
 * Response from submitting availability
 */
export interface SubmitAvailabilityResponse {
  success: boolean;
  scheduleIds: string[];
  message?: string;
}

/**
 * Response from completing onboarding
 */
export interface CompleteOnboardingResponse {
  success: boolean;
  redirectUrl?: string;
  message?: string;
}

/**
 * Submit business information
 *
 * @param data - Business information (name, type, country)
 * @returns Response with organization ID
 *
 * TODO: Implement API call to organizations.UpdateOrganization
 * TODO: Add validation for business data
 */
export async function submitBusinessInfo(
  data: BusinessData,
): Promise<SubmitBusinessResponse> {
  // TODO: Replace with actual API call
  // const api = await createServerApi('private');
  // const result = await api.organizations.UpdateOrganization(currentOrgId, {
  //   name: data.name,
  //   metadata: { business_type: data.type, country: data.country }
  // });

  console.log("[OnboardingService] Mock submit business info:", data);

  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 800));

  // Mock: Always succeed
  return {
    success: true,
    organizationId: "org-mock-123",
    message: "Business information saved successfully",
  };
}

/**
 * Submit service information
 *
 * @param services - Array of service data
 * @returns Response with service IDs
 *
 * TODO: Implement API call to scheduling.CreateService
 * TODO: Handle multiple services
 */
export async function submitServices(
  services: ServiceData[],
): Promise<SubmitServicesResponse> {
  // TODO: Replace with actual API call
  // const api = await createServerApi('private');
  // const serviceIds = await Promise.all(
  //   services.map(service => api.scheduling.CreateService(service))
  // );

  console.log("[OnboardingService] Mock submit services:", services);

  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // Mock: Always succeed
  const serviceIds = services.map((_, index) => `service-mock-${index}`);

  return {
    success: true,
    serviceIds,
    message: `Successfully created ${services.length} service(s)`,
  };
}

/**
 * Submit availability information
 *
 * @param data - Availability data (template, days, times)
 * @returns Response with schedule IDs
 *
 * TODO: Implement API call to scheduling.CreateAvailability
 * TODO: Handle complex schedule patterns
 */
export async function submitAvailability(
  data: AvailabilityData,
): Promise<SubmitAvailabilityResponse> {
  // TODO: Replace with actual API call
  // const api = await createServerApi('private');
  // const scheduleIds = await Promise.all(
  //   data.days.map(day => api.scheduling.CreateAvailability({
  //     day_of_week: day,
  //     start_time: data.startTime,
  //     end_time: data.endTime
  //   }))
  // );

  console.log("[OnboardingService] Mock submit availability:", data);

  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 800));

  // Mock: Always succeed
  const scheduleIds = data.days.map((day) => `schedule-mock-${day}`);

  return {
    success: true,
    scheduleIds,
    message: "Availability schedule created successfully",
  };
}

/**
 * Complete onboarding
 *
 * @param organizationId - Organization ID to mark as completed
 * @returns Response with redirect URL
 *
 * TODO: Implement API call to mark onboarding as complete
 * TODO: Return actual dashboard URL
 */
export async function completeOnboarding(
  organizationId: string,
): Promise<CompleteOnboardingResponse> {
  // TODO: Replace with actual API call
  // const api = await createServerApi('private');
  // await api.organizations.CompleteOnboarding(organizationId);

  console.log(
    "[OnboardingService] Mock complete onboarding for org:",
    organizationId,
  );

  // Simulate network delay
  await new Promise((resolve) => setTimeout(resolve, 500));

  // Mock: Always succeed
  return {
    success: true,
    redirectUrl: "/dashboard",
    message: "Onboarding completed successfully! Redirecting to dashboard...",
  };
}
