package scheduling

import (
	"context"
	"net/http"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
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

	rlog.Info("appointment stream connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	sseHub.ServeSSEForUser(w, r, string(userID))
}

// encore:api auth method=GET path=/appointments
func GetAppointments(ctx context.Context, req *dto.GetAppointmentsRequest) (*dto.GetAppointmentsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/appointments/:id
func GetAppointment(ctx context.Context, id string, req *dto.GetAppointmentRequest) (*dto.GetAppointmentResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/appointments
func CreateAppointment(ctx context.Context, req *dto.CreateAppointmentRequest) (*dto.CreateAppointmentResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/appointments/:id
func UpdateAppointment(ctx context.Context, id string, req *dto.UpdateAppointmentRequest) (*dto.UpdateAppointmentResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/appointments/:id
func DeleteAppointment(ctx context.Context, id string, req *dto.DeleteAppointmentRequest) (*dto.DeleteAppointmentResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/appointments/:id/history
func GetAppointmentHistory(ctx context.Context, id string, req *dto.GetAppointmentHistoryRequest) (*dto.GetAppointmentHistoryResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/appointments/:id/recurring
func CreateRecurringPattern(ctx context.Context, id string, req *dto.CreateRecurringPatternRequest) (*dto.CreateRecurringPatternResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/appointments/:id/recurring
func UpdateRecurringPattern(ctx context.Context, id string, req *dto.UpdateRecurringPatternRequest) (*dto.UpdateRecurringPatternResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/appointments/:id/recurring
func DeleteRecurringPattern(ctx context.Context, id string, req *dto.DeleteRecurringPatternRequest) (*dto.DeleteRecurringPatternResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/appointments/:id/attendees
func GetAppointmentAttendees(ctx context.Context, id string, req *dto.GetAppointmentAttendeesRequest) (*dto.GetAppointmentAttendeesResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/appointments/:id/attendees
func AddAppointmentAttendee(ctx context.Context, id string, req *dto.AddAppointmentAttendeeRequest) (*dto.AddAppointmentAttendeeResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/appointments/:id/attendees/:customer_id
func DeleteAppointmentAttendee(ctx context.Context, id string, customer_id string, req *dto.DeleteAppointmentAttendeeRequest) (*dto.DeleteAppointmentAttendeeResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/appointments/:id/submissions
func GetFormSubmissions(ctx context.Context, id string, req *dto.GetFormSubmissionsRequest) (*dto.GetFormSubmissionsResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/appointments/:id/submissions
func CreateFormSubmission(ctx context.Context, id string, req *dto.CreateFormSubmissionRequest) (*dto.CreateFormSubmissionResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/services
func GetServices(ctx context.Context, req *dto.GetServicesRequest) (*dto.GetServicesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/services/:id
func GetService(ctx context.Context, id string, req *dto.GetServiceRequest) (*dto.GetServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/services
func CreateService(ctx context.Context, req *dto.CreateServiceRequest) (*dto.CreateServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/services/:id
func UpdateService(ctx context.Context, id string, req *dto.UpdateServiceRequest) (*dto.UpdateServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/services/:id
func DeleteService(ctx context.Context, id string, req *dto.DeleteServiceRequest) (*dto.DeleteServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/services/:id/staff
func AssignServiceStaff(ctx context.Context, id string, req *dto.AssignServiceStaffRequest) (*dto.AssignServiceStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/services/:id/staff/:staff_id
func DeleteServiceStaff(ctx context.Context, id string, staff_id string, req *dto.DeleteServiceStaffRequest) (*dto.DeleteServiceStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/services/:id/rules
func AssignServiceRule(ctx context.Context, id string, req *dto.AssignServiceRuleRequest) (*dto.AssignServiceRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/services/:id/rules/:rule_id
func DeleteServiceRule(ctx context.Context, id string, rule_id string, req *dto.DeleteServiceRuleRequest) (*dto.DeleteServiceRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/resources
func GetResources(ctx context.Context, req *dto.GetResourcesRequest) (*dto.GetResourcesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/resources/:id
func GetResource(ctx context.Context, id string, req *dto.GetResourceRequest) (*dto.GetResourceResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/resources
func CreateResource(ctx context.Context, req *dto.CreateResourceRequest) (*dto.CreateResourceResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/resources/:id
func UpdateResource(ctx context.Context, id string, req *dto.UpdateResourceRequest) (*dto.UpdateResourceResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/resources/:id
func DeleteResource(ctx context.Context, id string, req *dto.DeleteResourceRequest) (*dto.DeleteResourceResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/locations
func GetLocations(ctx context.Context, req *dto.GetLocationsRequest) (*dto.GetLocationsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/locations/:id
func GetLocation(ctx context.Context, id string, req *dto.GetLocationRequest) (*dto.GetLocationResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/locations
func CreateLocation(ctx context.Context, req *dto.CreateLocationRequest) (*dto.CreateLocationResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/locations/:id
func UpdateLocation(ctx context.Context, id string, req *dto.UpdateLocationRequest) (*dto.UpdateLocationResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/locations/:id
func DeleteLocation(ctx context.Context, id string, req *dto.DeleteLocationRequest) (*dto.DeleteLocationResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/staffs
func GetStaffs(ctx context.Context, req *dto.GetStaffsRequest) (*dto.GetStaffsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/staffs/:id
func GetStaff(ctx context.Context, id string, req *dto.GetStaffRequest) (*dto.GetStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/staffs
func CreateStaff(ctx context.Context, req *dto.CreateStaffRequest) (*dto.CreateStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/staffs/:id
func UpdateStaff(ctx context.Context, id string, req *dto.UpdateStaffRequest) (*dto.UpdateStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/staffs/:id
func DeleteStaff(ctx context.Context, id string, req *dto.DeleteStaffRequest) (*dto.DeleteStaffResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/staff-pools
func GetStaffPools(ctx context.Context, req *dto.GetStaffPoolsRequest) (*dto.GetStaffPoolsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/staff-pools/:id
func GetStaffPool(ctx context.Context, id string, req *dto.GetStaffPoolRequest) (*dto.GetStaffPoolResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/staff-pools
func CreateStaffPool(ctx context.Context, req *dto.CreateStaffPoolRequest) (*dto.CreateStaffPoolResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/staff-pools/:id
func UpdateStaffPool(ctx context.Context, id string, req *dto.UpdateStaffPoolRequest) (*dto.UpdateStaffPoolResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/staff-pools/:id
func DeleteStaffPool(ctx context.Context, id string, req *dto.DeleteStaffPoolRequest) (*dto.DeleteStaffPoolResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/staff-pools/:id/members
func AddStaffPoolMember(ctx context.Context, id string, req *dto.AddStaffPoolMemberRequest) (*dto.AddStaffPoolMemberResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/staff-pools/:id/members/:staff_id
func DeleteStaffPoolMember(ctx context.Context, id string, staff_id string, req *dto.DeleteStaffPoolMemberRequest) (*dto.DeleteStaffPoolMemberResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/staff/:id/busy-times
func GetBusyTimes(ctx context.Context, id string, req *dto.GetBusyTimesRequest) (*dto.GetBusyTimesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/customers
func GetCustomers(ctx context.Context, req *dto.GetCustomersRequest) (*dto.GetCustomersResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/customers/:id
func GetCustomer(ctx context.Context, id string, req *dto.GetCustomerRequest) (*dto.GetCustomerResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/customers
func CreateCustomer(ctx context.Context, req *dto.CreateCustomerRequest) (*dto.CreateCustomerResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/customers/:id
func UpdateCustomer(ctx context.Context, id string, req *dto.UpdateCustomerRequest) (*dto.UpdateCustomerResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/customers/:id
func DeleteCustomer(ctx context.Context, id string, req *dto.DeleteCustomerRequest) (*dto.DeleteCustomerResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/availabilities
func GetAvailabilities(ctx context.Context, req *dto.GetAvailabilitiesRequest) (*dto.GetAvailabilitiesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/availability/:id
func GetAvailability(ctx context.Context, id string, req *dto.GetAvailabilityRequest) (*dto.GetAvailabilityResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/availability
func CreateAvailability(ctx context.Context, req *dto.CreateAvailabilityRequest) (*dto.CreateAvailabilityResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/availability/:id
func UpdateAvailability(ctx context.Context, id string, req *dto.UpdateAvailabilityRequest) (*dto.UpdateAvailabilityResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/availability/:id
func DeleteAvailability(ctx context.Context, id string, req *dto.DeleteAvailabilityRequest) (*dto.DeleteAvailabilityResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/availabilities/available-times
func GetAvailableTimes(ctx context.Context, req *dto.GetAvailableTimesRequest) (*dto.GetAvailableTimesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/availability-exceptions
func GetAvailabilityExceptions(ctx context.Context, req *dto.GetAvailabilityExceptionsRequest) (*dto.GetAvailabilityExceptionsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/availability-exceptions/:id
func GetAvailabilityException(ctx context.Context, id string, req *dto.GetAvailabilityExceptionRequest) (*dto.GetAvailabilityExceptionResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/availability-exceptions
func CreateAvailabilityException(ctx context.Context, req *dto.CreateAvailabilityExceptionRequest) (*dto.CreateAvailabilityExceptionResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/availability-exceptions/:id
func UpdateAvailabilityException(ctx context.Context, id string, req *dto.UpdateAvailabilityExceptionRequest) (*dto.UpdateAvailabilityExceptionResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/availability-exceptions/:id
func DeleteAvailabilityException(ctx context.Context, id string, req *dto.DeleteAvailabilityExceptionRequest) (*dto.DeleteAvailabilityExceptionResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/waitlist/:id
func GetWaitlist(ctx context.Context, id string, req *dto.GetWaitlistRequest) (*dto.GetWaitlistResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/waitlist
func CreateWaitlist(ctx context.Context, req *dto.CreateWaitlistRequest) (*dto.CreateWaitlistResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/waitlist/:id
func UpdateWaitlist(ctx context.Context, id string, req *dto.UpdateWaitlistRequest) (*dto.UpdateWaitlistResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/waitlist/:id
func DeleteWaitlist(ctx context.Context, id string, req *dto.DeleteWaitlistRequest) (*dto.DeleteWaitlistResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/waitlists/:id/entries
func GetWaitlistEntries(ctx context.Context, id string, req *dto.GetWaitlistEntriesRequest) (*dto.GetWaitlistEntriesResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/waitlists/:id/entries
func CreateWaitlistEntry(ctx context.Context, id string, req *dto.CreateWaitlistEntryRequest) (*dto.CreateWaitlistEntryResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/waitlists/:id/entries/:entry_id
func DeleteWaitlistEntry(ctx context.Context, id string, entry_id string, req *dto.DeleteWaitlistEntryRequest) (*dto.DeleteWaitlistEntryResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/promo-codes
func GetPromoCodes(ctx context.Context, req *dto.GetPromoCodesRequest) (*dto.GetPromoCodesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/promo-code/:id
func GetPromoCode(ctx context.Context, id string, req *dto.GetPromoCodeRequest) (*dto.GetPromoCodeResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/promo-code
func CreatePromoCode(ctx context.Context, req *dto.CreatePromoCodeRequest) (*dto.CreatePromoCodeResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/promo-code/:id
func UpdatePromoCode(ctx context.Context, id string, req *dto.UpdatePromoCodeRequest) (*dto.UpdatePromoCodeResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/promo-code/:id
func DeletePromoCode(ctx context.Context, id string, req *dto.DeletePromoCodeRequest) (*dto.DeletePromoCodeResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/promo-codes/:id/usage
func GetPromoCodeUsage(ctx context.Context, id string, req *dto.GetPromoCodeUsageRequest) (*dto.GetPromoCodeUsageResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/meeting-polls
func GetMeetingPolls(ctx context.Context, req *dto.GetMeetingPollsRequest) (*dto.GetMeetingPollsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/meeting-polls/:id
func GetMeetingPoll(ctx context.Context, id string, req *dto.GetMeetingPollRequest) (*dto.GetMeetingPollResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/meeting-polls
func CreateMeetingPoll(ctx context.Context, req *dto.CreateMeetingPollRequest) (*dto.CreateMeetingPollResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/meeting-polls/:id
func UpdateMeetingPoll(ctx context.Context, id string, req *dto.UpdateMeetingPollRequest) (*dto.UpdateMeetingPollResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/meeting-polls/:id
func DeleteMeetingPoll(ctx context.Context, id string, req *dto.DeleteMeetingPollRequest) (*dto.DeleteMeetingPollResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/meeting-polls/:id/options
func GetMeetingPollOptions(ctx context.Context, id string, req *dto.GetMeetingPollOptionsRequest) (*dto.GetMeetingPollOptionsResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/meeting-polls/:id/options
func CreateMeetingPollOption(ctx context.Context, id string, req *dto.CreateMeetingPollOptionRequest) (*dto.CreateMeetingPollOptionResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/meeting-polls/:id/options/:option_id
func UpdateMeetingPollOption(ctx context.Context, id string, option_id string, req *dto.UpdateMeetingPollOptionRequest) (*dto.UpdateMeetingPollOptionResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/meeting-polls/:id/options/:option_id
func DeleteMeetingPollOption(ctx context.Context, id string, option_id string, req *dto.DeleteMeetingPollOptionRequest) (*dto.DeleteMeetingPollOptionResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/meeting-polls/:id/participants
func GetMeetingPollParticipants(ctx context.Context, id string, req *dto.GetMeetingPollParticipantsRequest) (*dto.GetMeetingPollParticipantsResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/meeting-polls/:id/participants
func AddMeetingPollParticipant(ctx context.Context, id string, req *dto.AddMeetingPollParticipantRequest) (*dto.AddMeetingPollParticipantResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/meeting-polls/:id/participants/:email
func DeleteMeetingPollParticipant(ctx context.Context, id string, email string, req *dto.DeleteMeetingPollParticipantRequest) (*dto.DeleteMeetingPollParticipantResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/meeting-polls/:id/votes
func SubmitMeetingPollVote(ctx context.Context, id string, req *dto.SubmitMeetingPollVoteRequest) (*dto.SubmitMeetingPollVoteResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/meeting-polls/:id/votes
func GetMeetingPollVotes(ctx context.Context, id string, req *dto.GetMeetingPollVotesRequest) (*dto.GetMeetingPollVotesResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/meeting-polls/:id/finalize
func FinalizeMeetingPoll(ctx context.Context, id string, req *dto.FinalizeMeetingPollRequest) (*dto.FinalizeMeetingPollResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/booking-pages
func GetBookingPages(ctx context.Context, req *dto.GetBookingPagesRequest) (*dto.GetBookingPagesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/booking-pages/:id
func GetBookingPage(ctx context.Context, id string, req *dto.GetBookingPageRequest) (*dto.GetBookingPageResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/booking-pages
func CreateBookingPage(ctx context.Context, req *dto.CreateBookingPageRequest) (*dto.CreateBookingPageResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/booking-pages/:id
func UpdateBookingPage(ctx context.Context, id string, req *dto.UpdateBookingPageRequest) (*dto.UpdateBookingPageResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/booking-pages/:id
func DeleteBookingPage(ctx context.Context, id string, req *dto.DeleteBookingPageRequest) (*dto.DeleteBookingPageResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/booking-pages/:id/services
func AddBookingPageService(ctx context.Context, id string, req *dto.AddBookingPageServiceRequest) (*dto.AddBookingPageServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/booking-pages/:id/services/:service_id
func DeleteBookingPageService(ctx context.Context, id string, service_id string, req *dto.DeleteBookingPageServiceRequest) (*dto.DeleteBookingPageServiceResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/forms
func GetForms(ctx context.Context, req *dto.GetFormsRequest) (*dto.GetFormsResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/forms/:id
func GetForm(ctx context.Context, id string, req *dto.GetFormRequest) (*dto.GetFormResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/forms
func CreateForm(ctx context.Context, req *dto.CreateFormRequest) (*dto.CreateFormResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/forms/:id
func UpdateForm(ctx context.Context, id string, req *dto.UpdateFormRequest) (*dto.UpdateFormResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/forms/:id
func DeleteForm(ctx context.Context, id string, req *dto.DeleteFormRequest) (*dto.DeleteFormResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/forms/:id/assignments
func AssignForm(ctx context.Context, id string, req *dto.AssignFormRequest) (*dto.AssignFormResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/business-rules
func GetBusinessRules(ctx context.Context, req *dto.GetBusinessRulesRequest) (*dto.GetBusinessRulesResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/business-rules/:id
func GetBusinessRule(ctx context.Context, id string, req *dto.GetBusinessRuleRequest) (*dto.GetBusinessRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/business-rules
func CreateBusinessRule(ctx context.Context, req *dto.CreateBusinessRuleRequest) (*dto.CreateBusinessRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/business-rules/:id
func UpdateBusinessRule(ctx context.Context, id string, req *dto.UpdateBusinessRuleRequest) (*dto.UpdateBusinessRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/business-rules/:id
func DeleteBusinessRule(ctx context.Context, id string, req *dto.DeleteBusinessRuleRequest) (*dto.DeleteBusinessRuleResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/webhooks
func GetWebhooks(ctx context.Context, req *dto.GetWebhooksRequest) (*dto.GetWebhooksResponse, error) {
	return nil, nil
}

// encore:api auth method=GET path=/webhooks/:id
func GetWebhook(ctx context.Context, id string, req *dto.GetWebhookRequest) (*dto.GetWebhookResponse, error) {
	return nil, nil
}

// encore:api auth method=POST path=/webhooks
func CreateWebhook(ctx context.Context, req *dto.CreateWebhookRequest) (*dto.CreateWebhookResponse, error) {
	return nil, nil
}

// encore:api auth method=PUT path=/webhooks/:id
func UpdateWebhook(ctx context.Context, id string, req *dto.UpdateWebhookRequest) (*dto.UpdateWebhookResponse, error) {
	return nil, nil
}

// encore:api auth method=DELETE path=/webhooks/:id
func DeleteWebhook(ctx context.Context, id string, req *dto.DeleteWebhookRequest) (*dto.DeleteWebhookResponse, error) {
	return nil, nil
}
