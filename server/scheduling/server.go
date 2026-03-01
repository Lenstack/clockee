package scheduling

import (
	"context"
	"net/http"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.dev/beta/auth"
	"encore.dev/storage/sqldb"
)

var (
	databaseManager = sqldb.Named("clockee")
	sseHub          = shared.NewSSEHub(shared.SSEDefaultConfig)
)

// encore:api auth raw method=GET path=/ws/appointments
func AppointmentStream(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserID()
	if !ok || userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	sseHub.ServeSSEForUser(w, r, string(userID))
}

// encore:api auth method=GET path=/appointments
func GetAppointments(ctx context.Context, req *dto.GetAppointmentsRequest) (*dto.GetAppointmentsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/appointments/:appointmentId
func GetAppointment(ctx context.Context, appointmentId string, req *dto.GetAppointmentRequest) (*dto.GetAppointmentResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/appointments
func CreateAppointment(ctx context.Context, req *dto.CreateAppointmentRequest) (*dto.CreateAppointmentResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/appointments/:appointmentId
func UpdateAppointment(ctx context.Context, appointmentId string, req *dto.UpdateAppointmentRequest) (*dto.UpdateAppointmentResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/appointments/:appointmentId
func DeleteAppointment(ctx context.Context, appointmentId string, req *dto.DeleteAppointmentRequest) (*dto.DeleteAppointmentResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/appointments/:appointmentId/history
func GetAppointmentHistory(ctx context.Context, appointmentId string, req *dto.GetAppointmentHistoryRequest) (*dto.GetAppointmentHistoryResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/appointments/:appointmentId/recurring
func CreateRecurringPattern(ctx context.Context, appointmentId string, req *dto.CreateRecurringPatternRequest) (*dto.CreateRecurringPatternResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/appointments/:appointmentId/recurring
func UpdateRecurringPattern(ctx context.Context, appointmentId string, req *dto.UpdateRecurringPatternRequest) (*dto.UpdateRecurringPatternResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/appointments/:appointmentId/recurring
func DeleteRecurringPattern(ctx context.Context, appointmentId string, req *dto.DeleteRecurringPatternRequest) (*dto.DeleteRecurringPatternResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/appointments/:appointmentId/attendees
func GetAppointmentAttendees(ctx context.Context, appointmentId string, req *dto.GetAppointmentAttendeesRequest) (*dto.GetAppointmentAttendeesResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/appointments/:appointmentId/attendees
func AddAppointmentAttendee(ctx context.Context, appointmentId string, req *dto.AddAppointmentAttendeeRequest) (*dto.AddAppointmentAttendeeResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/appointments/:appointmentId/attendees/:customerId
func DeleteAppointmentAttendee(ctx context.Context, appointmentId string, customerId string, req *dto.DeleteAppointmentAttendeeRequest) (*dto.DeleteAppointmentAttendeeResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/appointments/:appointmentId/submissions
func GetFormSubmissions(ctx context.Context, appointmentId string, req *dto.GetFormSubmissionsRequest) (*dto.GetFormSubmissionsResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/appointments/:appointmentId/submissions
func CreateFormSubmission(ctx context.Context, appointmentId string, req *dto.CreateFormSubmissionRequest) (*dto.CreateFormSubmissionResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/services
func GetServices(ctx context.Context, req *dto.GetServicesRequest) (*dto.GetServicesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/services/:serviceId
func GetService(ctx context.Context, serviceId string, req *dto.GetServiceRequest) (*dto.GetServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/services
func CreateService(ctx context.Context, req *dto.CreateServiceRequest) (*dto.CreateServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/services/:serviceId
func UpdateService(ctx context.Context, serviceId string, req *dto.UpdateServiceRequest) (*dto.UpdateServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/services/:serviceId
func DeleteService(ctx context.Context, serviceId string, req *dto.DeleteServiceRequest) (*dto.DeleteServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/services/:serviceId/staff
func AssignServiceStaff(ctx context.Context, serviceId string, req *dto.AssignServiceStaffRequest) (*dto.AssignServiceStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/services/:serviceId/staff/:staffId
func DeleteServiceStaff(ctx context.Context, serviceId string, staffId string, req *dto.DeleteServiceStaffRequest) (*dto.DeleteServiceStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/services/:serviceId/rules
func AssignServiceRule(ctx context.Context, serviceId string, req *dto.AssignServiceRuleRequest) (*dto.AssignServiceRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/services/:serviceId/rules/:ruleId
func DeleteServiceRule(ctx context.Context, serviceId string, ruleId string, req *dto.DeleteServiceRuleRequest) (*dto.DeleteServiceRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/resources
func GetResources(ctx context.Context, req *dto.GetResourcesRequest) (*dto.GetResourcesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/resources/:resourceId
func GetResource(ctx context.Context, resourceId string, req *dto.GetResourceRequest) (*dto.GetResourceResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/resources
func CreateResource(ctx context.Context, req *dto.CreateResourceRequest) (*dto.CreateResourceResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/resources/:resourceId
func UpdateResource(ctx context.Context, resourceId string, req *dto.UpdateResourceRequest) (*dto.UpdateResourceResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/resources/:resourceId
func DeleteResource(ctx context.Context, resourceId string, req *dto.DeleteResourceRequest) (*dto.DeleteResourceResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/locations
func GetLocations(ctx context.Context, req *dto.GetLocationsRequest) (*dto.GetLocationsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/locations/:locationId
func GetLocation(ctx context.Context, locationId string, req *dto.GetLocationRequest) (*dto.GetLocationResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/locations
func CreateLocation(ctx context.Context, req *dto.CreateLocationRequest) (*dto.CreateLocationResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/locations/:locationId
func UpdateLocation(ctx context.Context, locationId string, req *dto.UpdateLocationRequest) (*dto.UpdateLocationResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/locations/:locationId
func DeleteLocation(ctx context.Context, locationId string, req *dto.DeleteLocationRequest) (*dto.DeleteLocationResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/staffs
func GetStaffs(ctx context.Context, req *dto.GetStaffsRequest) (*dto.GetStaffsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/staffs/:staffId
func GetStaff(ctx context.Context, staffId string, req *dto.GetStaffRequest) (*dto.GetStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/staffs
func CreateStaff(ctx context.Context, req *dto.CreateStaffRequest) (*dto.CreateStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/staffs/:staffId
func UpdateStaff(ctx context.Context, staffId string, req *dto.UpdateStaffRequest) (*dto.UpdateStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/staffs/:staffId
func DeleteStaff(ctx context.Context, staffId string, req *dto.DeleteStaffRequest) (*dto.DeleteStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/staff-pools
func GetStaffPools(ctx context.Context, req *dto.GetStaffPoolsRequest) (*dto.GetStaffPoolsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/staff-pools/:staffPoolId
func GetStaffPool(ctx context.Context, staffPoolId string, req *dto.GetStaffPoolRequest) (*dto.GetStaffPoolResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/staff-pools
func CreateStaffPool(ctx context.Context, req *dto.CreateStaffPoolRequest) (*dto.CreateStaffPoolResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/staff-pools/:staffPoolId
func UpdateStaffPool(ctx context.Context, staffPoolId string, req *dto.UpdateStaffPoolRequest) (*dto.UpdateStaffPoolResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/staff-pools/:staffPoolId
func DeleteStaffPool(ctx context.Context, staffPoolId string, req *dto.DeleteStaffPoolRequest) (*dto.DeleteStaffPoolResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/staff-pools/:staffPoolId/members
func AddStaffPoolMember(ctx context.Context, staffPoolId string, req *dto.AddStaffPoolMemberRequest) (*dto.AddStaffPoolMemberResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/staff-pools/:staffPoolId/members/:memberId
func DeleteStaffPoolMember(ctx context.Context, staffPoolId string, memberId string, req *dto.DeleteStaffPoolMemberRequest) (*dto.DeleteStaffPoolMemberResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/staff/:staffId/busy-times
func GetBusyTimes(ctx context.Context, staffId string, req *dto.GetBusyTimesRequest) (*dto.GetBusyTimesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/customers
func GetCustomers(ctx context.Context, req *dto.GetCustomersRequest) (*dto.GetCustomersResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/customers/:customerId
func GetCustomer(ctx context.Context, customerId string, req *dto.GetCustomerRequest) (*dto.GetCustomerResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/customers
func CreateCustomer(ctx context.Context, req *dto.CreateCustomerRequest) (*dto.CreateCustomerResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/customers/:customerId
func UpdateCustomer(ctx context.Context, customerId string, req *dto.UpdateCustomerRequest) (*dto.UpdateCustomerResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/customers/:customerId
func DeleteCustomer(ctx context.Context, customerId string, req *dto.DeleteCustomerRequest) (*dto.DeleteCustomerResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/availabilities
func GetAvailabilities(ctx context.Context, req *dto.GetAvailabilitiesRequest) (*dto.GetAvailabilitiesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/availabilities/:availabilityId
func GetAvailability(ctx context.Context, availabilityId string, req *dto.GetAvailabilityRequest) (*dto.GetAvailabilityResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/availabilities
func CreateAvailability(ctx context.Context, req *dto.CreateAvailabilityRequest) (*dto.CreateAvailabilityResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/availabilities/:availabilityId
func UpdateAvailability(ctx context.Context, availabilityId string, req *dto.UpdateAvailabilityRequest) (*dto.UpdateAvailabilityResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/availabilities/:availabilityId
func DeleteAvailability(ctx context.Context, availabilityId string, req *dto.DeleteAvailabilityRequest) (*dto.DeleteAvailabilityResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/availabilities/:availabilityId/available-times
func GetAvailableTimes(ctx context.Context, availabilityId string, req *dto.GetAvailableTimesRequest) (*dto.GetAvailableTimesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/availability-exceptions
func GetAvailabilityExceptions(ctx context.Context, req *dto.GetAvailabilityExceptionsRequest) (*dto.GetAvailabilityExceptionsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/availability-exceptions/:availabilityExceptionId
func GetAvailabilityException(ctx context.Context, availabilityExceptionId string, req *dto.GetAvailabilityExceptionRequest) (*dto.GetAvailabilityExceptionResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/availability-exceptions
func CreateAvailabilityException(ctx context.Context, req *dto.CreateAvailabilityExceptionRequest) (*dto.CreateAvailabilityExceptionResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/availability-exceptions/:availabilityExceptionId
func UpdateAvailabilityException(ctx context.Context, availabilityExceptionId string, req *dto.UpdateAvailabilityExceptionRequest) (*dto.UpdateAvailabilityExceptionResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/availability-exceptions/:availabilityExceptionId
func DeleteAvailabilityException(ctx context.Context, availabilityExceptionId string, req *dto.DeleteAvailabilityExceptionRequest) (*dto.DeleteAvailabilityExceptionResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/waitlists/:waitlistId
func GetWaitlist(ctx context.Context, waitlistId string, req *dto.GetWaitlistRequest) (*dto.GetWaitlistResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/waitlists
func CreateWaitlist(ctx context.Context, req *dto.CreateWaitlistRequest) (*dto.CreateWaitlistResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/waitlists/:waitlistId
func UpdateWaitlist(ctx context.Context, waitlistId string, req *dto.UpdateWaitlistRequest) (*dto.UpdateWaitlistResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/waitlists/:waitlistId
func DeleteWaitlist(ctx context.Context, waitlistId string, req *dto.DeleteWaitlistRequest) (*dto.DeleteWaitlistResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/waitlists/:waitlistId/entries
func GetWaitlistEntries(ctx context.Context, waitlistId string, req *dto.GetWaitlistEntriesRequest) (*dto.GetWaitlistEntriesResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/waitlists/:waitlistId/entries
func CreateWaitlistEntry(ctx context.Context, waitlistId string, req *dto.CreateWaitlistEntryRequest) (*dto.CreateWaitlistEntryResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/waitlists/:waitlistId/entries/:entry_id
func DeleteWaitlistEntry(ctx context.Context, waitlistId string, entry_id string, req *dto.DeleteWaitlistEntryRequest) (*dto.DeleteWaitlistEntryResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/promo-codes
func GetPromoCodes(ctx context.Context, req *dto.GetPromoCodesRequest) (*dto.GetPromoCodesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/promo-codes/:promoCodeId
func GetPromoCode(ctx context.Context, promoCodeId string, req *dto.GetPromoCodeRequest) (*dto.GetPromoCodeResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/promo-codes
func CreatePromoCode(ctx context.Context, req *dto.CreatePromoCodeRequest) (*dto.CreatePromoCodeResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/promo-codes/:promoCodeId
func UpdatePromoCode(ctx context.Context, promoCodeId string, req *dto.UpdatePromoCodeRequest) (*dto.UpdatePromoCodeResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/promo-codes/:promoCodeId
func DeletePromoCode(ctx context.Context, promoCodeId string, req *dto.DeletePromoCodeRequest) (*dto.DeletePromoCodeResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/promo-codes/:promoCodeId/usage
func GetPromoCodeUsage(ctx context.Context, promoCodeId string, req *dto.GetPromoCodeUsageRequest) (*dto.GetPromoCodeUsageResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/meeting-polls
func GetMeetingPolls(ctx context.Context, req *dto.GetMeetingPollsRequest) (*dto.GetMeetingPollsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/meeting-polls/:meetingPollId
func GetMeetingPoll(ctx context.Context, meetingPollId string, req *dto.GetMeetingPollRequest) (*dto.GetMeetingPollResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/meeting-polls
func CreateMeetingPoll(ctx context.Context, req *dto.CreateMeetingPollRequest) (*dto.CreateMeetingPollResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/meeting-polls/:meetingPollId
func UpdateMeetingPoll(ctx context.Context, meetingPollId string, req *dto.UpdateMeetingPollRequest) (*dto.UpdateMeetingPollResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/meeting-polls/:meetingPollId
func DeleteMeetingPoll(ctx context.Context, meetingPollId string, req *dto.DeleteMeetingPollRequest) (*dto.DeleteMeetingPollResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/meeting-polls/:meetingPollId/options
func GetMeetingPollOptions(ctx context.Context, meetingPollId string, req *dto.GetMeetingPollOptionsRequest) (*dto.GetMeetingPollOptionsResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/meeting-polls/:meetingPollId/options
func CreateMeetingPollOption(ctx context.Context, meetingPollId string, req *dto.CreateMeetingPollOptionRequest) (*dto.CreateMeetingPollOptionResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/meeting-polls/:meetingPollId/options/:optionId
func UpdateMeetingPollOption(ctx context.Context, meetingPollId string, optionId string, req *dto.UpdateMeetingPollOptionRequest) (*dto.UpdateMeetingPollOptionResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/meeting-polls/:meetingPollId/options/:optionId
func DeleteMeetingPollOption(ctx context.Context, meetingPollId string, optionId string, req *dto.DeleteMeetingPollOptionRequest) (*dto.DeleteMeetingPollOptionResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/meeting-polls/:meetingPollId/participants
func GetMeetingPollParticipants(ctx context.Context, meetingPollId string, req *dto.GetMeetingPollParticipantsRequest) (*dto.GetMeetingPollParticipantsResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/meeting-polls/:meetingPollId/participants
func AddMeetingPollParticipant(ctx context.Context, meetingPollId string, req *dto.AddMeetingPollParticipantRequest) (*dto.AddMeetingPollParticipantResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/meeting-polls/:meetingPollId/participants/:email
func DeleteMeetingPollParticipant(ctx context.Context, meetingPollId string, email string, req *dto.DeleteMeetingPollParticipantRequest) (*dto.DeleteMeetingPollParticipantResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/meeting-polls/:meetingPollId/votes
func SubmitMeetingPollVote(ctx context.Context, meetingPollId string, req *dto.SubmitMeetingPollVoteRequest) (*dto.SubmitMeetingPollVoteResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/meeting-polls/:meetingPollId/votes
func GetMeetingPollVotes(ctx context.Context, meetingPollId string, req *dto.GetMeetingPollVotesRequest) (*dto.GetMeetingPollVotesResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/meeting-polls/:meetingPollId/finalize
func FinalizeMeetingPoll(ctx context.Context, meetingPollId string, req *dto.FinalizeMeetingPollRequest) (*dto.FinalizeMeetingPollResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/booking-pages
func GetBookingPages(ctx context.Context, req *dto.GetBookingPagesRequest) (*dto.GetBookingPagesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/booking-pages/:bookingPageId
func GetBookingPage(ctx context.Context, bookingPageId string, req *dto.GetBookingPageRequest) (*dto.GetBookingPageResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/booking-pages
func CreateBookingPage(ctx context.Context, req *dto.CreateBookingPageRequest) (*dto.CreateBookingPageResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/booking-pages/:bookingPageId
func UpdateBookingPage(ctx context.Context, bookingPageId string, req *dto.UpdateBookingPageRequest) (*dto.UpdateBookingPageResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/booking-pages/:bookingPageId
func DeleteBookingPage(ctx context.Context, bookingPageId string, req *dto.DeleteBookingPageRequest) (*dto.DeleteBookingPageResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/booking-pages/:bookingPageId/services
func AddBookingPageService(ctx context.Context, bookingPageId string, req *dto.AddBookingPageServiceRequest) (*dto.AddBookingPageServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/booking-pages/:bookingPageId/services/:serviceId
func DeleteBookingPageService(ctx context.Context, bookingPageId string, serviceId string, req *dto.DeleteBookingPageServiceRequest) (*dto.DeleteBookingPageServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/forms
func GetForms(ctx context.Context, req *dto.GetFormsRequest) (*dto.GetFormsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/forms/:formId
func GetForm(ctx context.Context, formId string, req *dto.GetFormRequest) (*dto.GetFormResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/forms
func CreateForm(ctx context.Context, req *dto.CreateFormRequest) (*dto.CreateFormResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/forms/:formId
func UpdateForm(ctx context.Context, formId string, req *dto.UpdateFormRequest) (*dto.UpdateFormResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/forms/:formId
func DeleteForm(ctx context.Context, formId string, req *dto.DeleteFormRequest) (*dto.DeleteFormResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/forms/:formId/assignments
func AssignForm(ctx context.Context, formId string, req *dto.AssignFormRequest) (*dto.AssignFormResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/business-rules
func GetBusinessRules(ctx context.Context, req *dto.GetBusinessRulesRequest) (*dto.GetBusinessRulesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/business-rules/:businessRuleId
func GetBusinessRule(ctx context.Context, businessRuleId string, req *dto.GetBusinessRuleRequest) (*dto.GetBusinessRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/business-rules
func CreateBusinessRule(ctx context.Context, req *dto.CreateBusinessRuleRequest) (*dto.CreateBusinessRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/business-rules/:businessRuleId
func UpdateBusinessRule(ctx context.Context, businessRuleId string, req *dto.UpdateBusinessRuleRequest) (*dto.UpdateBusinessRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/business-rules/:businessRuleId
func DeleteBusinessRule(ctx context.Context, businessRuleId string, req *dto.DeleteBusinessRuleRequest) (*dto.DeleteBusinessRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/webhooks
func GetWebhooks(ctx context.Context, req *dto.GetWebhooksRequest) (*dto.GetWebhooksResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/webhooks/:webhookId
func GetWebhook(ctx context.Context, webhookId string, req *dto.GetWebhookRequest) (*dto.GetWebhookResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/webhooks
func CreateWebhook(ctx context.Context, req *dto.CreateWebhookRequest) (*dto.CreateWebhookResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/webhooks/:webhookId
func UpdateWebhook(ctx context.Context, webhookId string, req *dto.UpdateWebhookRequest) (*dto.UpdateWebhookResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/webhooks/:webhookId
func DeleteWebhook(ctx context.Context, webhookId string, req *dto.DeleteWebhookRequest) (*dto.DeleteWebhookResponse, error) {
	return nil, nil
}
