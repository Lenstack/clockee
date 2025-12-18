package scheduling

import (
	"context"
	"errors"
	"net/http"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
)

var (
	databaseManager = sqldb.Named("clockee")
	wsHub           = shared.NewWSHub(shared.WSDefaultConfig)
	cacheManager    = cache.NewCluster("cache-scheduling", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
)

//encore:api auth raw method=GET path=/ws/appointments
func AppointmentStream(w http.ResponseWriter, r *http.Request) {
	userID, _ := auth.UserID()
	if userID == "" {
		http.Error(w, "Unauthorized", http.StatusUnauthorized)
		return
	}

	rlog.Info("WebSocket connection from user", "user_id", userID, "remote_addr", r.RemoteAddr)
	wsHub.ServeWS(w, r)
}

//encore:api auth method=GET path=/appointments
func GetAppointments(ctx context.Context, req *dto.GetAppointmentsRequest) (*dto.GetAppointmentsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetAppointmentsResponse{
		Code:         200,
		Message:      "appointments retrieved successfully",
		Appointments: []*entities.Appointment{},
	}, nil
}

//encore:api auth method=GET path=/appointments/:id
func GetAppointment(ctx context.Context, id string, req *dto.GetAppointmentRequest) (*dto.GetAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetAppointmentResponse{
		Code:        200,
		Message:     "appointment retrieved successfully",
		Appointment: &entities.Appointment{},
	}, nil
}

// CreateAppointment by One on One, Group, Round Robin, Collective, One off meeting, Meeting poll.
//
//encore:api auth method=POST path=/appointments
func CreateAppointment(ctx context.Context, req *dto.CreateAppointmentRequest) (*dto.CreateAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateAppointmentResponse{
		Code:    201,
		Message: "appointment created successfully",
	}, nil
}

//encore:api auth method=PUT path=/appointments/:id
func UpdateAppointment(ctx context.Context, id string, req *dto.UpdateAppointmentRequest) (*dto.UpdateAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.UpdateAppointmentResponse{
		Code:    200,
		Message: "appointment updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/appointments/:id
func DeleteAppointment(ctx context.Context, id string, req *dto.DeleteAppointmentRequest) (*dto.DeleteAppointmentResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.DeleteAppointmentResponse{
		Code:    200,
		Message: "appointment deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/services
func GetServices(ctx context.Context, req *dto.GetServicesRequest) (*dto.GetServicesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetServicesResponse{
		Code:     200,
		Message:  "services retrieved successfully",
		Services: []*entities.Service{},
	}, nil
}

//encore:api auth method=GET path=/services/:id
func GetService(ctx context.Context, id string, req *dto.GetServiceRequest) (*dto.GetServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetServiceResponse{
		Code:    200,
		Message: "service retrieved successfully",
		Service: &entities.Service{},
	}, nil
}

//encore:api auth method=POST path=/services
func CreateService(ctx context.Context, req *dto.CreateServiceRequest) (*dto.CreateServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateServiceResponse{
		Code:    201,
		Message: "service created successfully",
	}, nil
}

//encore:api auth method=PUT path=/services/:id
func UpdateService(ctx context.Context, id string, req *dto.UpdateServiceRequest) (*dto.UpdateServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.UpdateServiceResponse{
		Code:    200,
		Message: "service updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/services/:id
func DeleteService(ctx context.Context, id string, req *dto.DeleteServiceRequest) (*dto.DeleteServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.DeleteServiceResponse{
		Code:    200,
		Message: "service deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/resources
func GetResources(ctx context.Context, req *dto.GetResourcesRequest) (*dto.GetResourcesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetResourcesResponse{
		Code:      200,
		Message:   "resource retrieved successfully",
		Resources: []*entities.Resource{},
	}, nil
}

//encore:api auth method=GET path=/resources/:id
func GetResource(ctx context.Context, id string, req *dto.GetResourceRequest) (*dto.GetResourceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetResourceResponse{
		Code:     200,
		Message:  "resource retrieved successfully",
		Resource: &entities.Resource{},
	}, nil
}

//encore:api auth method=POST path=/resources
func CreateResource(ctx context.Context, req *dto.CreateResourceRequest) (*dto.CreateResourceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateResourceResponse{
		Code:    201,
		Message: "resource created successfully",
	}, nil
}

//encore:api auth method=PUT path=/resources/:id
func UpdateResource(ctx context.Context, id string, req *dto.UpdateResourceRequest) (*dto.UpdateResourceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.UpdateResourceResponse{
		Code:    200,
		Message: "resource updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/resources/:id
func DeleteResource(ctx context.Context, id string, req *dto.DeleteResourceRequest) (*dto.DeleteResourceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.DeleteResourceResponse{
		Code:    200,
		Message: "resource deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/waitlists
func GetWaitlists(ctx context.Context, req *dto.GetWaitlistsRequest) (*dto.GetWaitlistsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetWaitlistsResponse{
		Code:      200,
		Message:   "waitlist retrieved successfully",
		Waitlists: []*entities.Waitlist{},
	}, nil
}

//encore:api auth method=GET path=/waitlist/:id
func GetWaitlist(ctx context.Context, id string, req *dto.GetWaitlistRequest) (*dto.GetWaitlistResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetWaitlistResponse{
		Code:     200,
		Message:  "waitlist retrieved successfully",
		Waitlist: &entities.Waitlist{},
	}, nil
}

//encore:api auth method=POST path=/waitlist
func CreateWaitlist(ctx context.Context, req *dto.CreateWaitlistRequest) (*dto.CreateWaitlistResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateWaitlistResponse{
		Code:    201,
		Message: "waitlist created successfully",
	}, nil
}

//encore:api auth method=PUT path=/waitlist/:id
func UpdateWaitlist(ctx context.Context, id string, req *dto.UpdateWaitlistRequest) (*dto.UpdateWaitlistResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.UpdateWaitlistResponse{
		Code:    200,
		Message: "waitlist updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/waitlist/:id
func DeleteWaitlist(ctx context.Context, id string, req *dto.DeleteWaitlistRequest) (*dto.DeleteWaitlistResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.DeleteWaitlistResponse{
		Code:    200,
		Message: "waitlist deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/availabilities
func GetAvailabilities(ctx context.Context, req *dto.GetAvailabilitiesRequest) (*dto.GetAvailabilitiesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetAvailabilitiesResponse{
		Code:           200,
		Message:        "availabilities retrieved successfully",
		Availabilities: []*entities.Availability{},
	}, nil
}

//encore:api auth method=GET path=/availability/:id
func GetAvailability(ctx context.Context, id string, req *dto.GetAvailabilityRequest) (*dto.GetAvailabilityResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetAvailabilityResponse{
		Code:         200,
		Message:      "availability retrieved successfully",
		Availability: &entities.Availability{},
	}, nil
}

//encore:api auth method=POST path=/availability
func CreateAvailability(ctx context.Context, req *dto.CreateAvailabilityRequest) (*dto.CreateAvailabilityResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateAvailabilityResponse{
		Code:    201,
		Message: "availability created successfully",
	}, nil
}

//encore:api auth method=PUT path=/availability/:id
func UpdateAvailability(ctx context.Context, id string, req *dto.UpdateAvailabilityRequest) (*dto.UpdateAvailabilityResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.UpdateAvailabilityResponse{
		Code:    200,
		Message: "availability updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/availability/:id
func DeleteAvailability(ctx context.Context, id string, req *dto.DeleteAvailabilityRequest) (*dto.DeleteAvailabilityResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.DeleteAvailabilityResponse{
		Code:    200,
		Message: "availability deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/promo-codes
func GetPromoCodes(ctx context.Context, req *dto.GetPromoCodesRequest) (*dto.GetPromoCodesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetPromoCodesResponse{
		Code:       200,
		Message:    "promo codes retrieved successfully",
		PromoCodes: []*entities.PromoCode{},
	}, nil
}

//encore:api auth method=GET path=/promo-code/:id
func GetPromoCode(ctx context.Context, id string, req *dto.GetPromoCodeRequest) (*dto.GetPromoCodeResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetPromoCodeResponse{
		Code:      200,
		Message:   "promo code retrieved successfully",
		PromoCode: &entities.PromoCode{},
	}, nil
}

//encore:api auth method=POST path=/promo-code
func CreatePromoCode(ctx context.Context, req *dto.CreatePromoCodeRequest) (*dto.CreatePromoCodeResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreatePromoCodeResponse{
		Code:    200,
		Message: "promo code created successfully",
	}, nil
}

//encore:api auth method=PUT path=/promo-code/:id
func UpdatePromoCode(ctx context.Context, id string, req *dto.UpdatePromoCodeRequest) (*dto.UpdatePromoCodeResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.UpdatePromoCodeResponse{
		Code:    200,
		Message: "promo code updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/promo-code/:id
func DeletePromoCode(ctx context.Context, id string, req *dto.DeletePromoCodeRequest) (*dto.DeletePromoCodeResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.DeletePromoCodeResponse{
		Code:    200,
		Message: "promo code deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/meeting-polls
func GetMeetingPolls(ctx context.Context, req *dto.GetMeetingPollsRequest) (*dto.GetMeetingPollsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetMeetingPollsResponse{
		Code:         200,
		Message:      "meeting polls retrieved successfully",
		MeetingPolls: []*entities.MeetingPoll{},
	}, nil
}

//encore:api auth method=GET path=/meeting-polls/:id
func GetMeetingPoll(ctx context.Context, id string, req *dto.GetMeetingPollRequest) (*dto.GetMeetingPollResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetMeetingPollResponse{
		Code:        200,
		Message:     "meeting poll retrieved successfully",
		MeetingPoll: &entities.MeetingPoll{},
	}, nil
}

//encore:api auth method=POST path=/meeting-polls
func CreateMeetingPoll(ctx context.Context, req *dto.CreateMeetingPollRequest) (*dto.CreateMeetingPollResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateMeetingPollResponse{
		Code:    200,
		Message: "meeting poll created successfully",
	}, nil
}

//encore:api auth method=PUT path=/meeting-polls/:id
func UpdateMeetingPoll(ctx context.Context, id string, req *dto.UpdateMeetingPollRequest) (*dto.UpdateMeetingPollResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.UpdateMeetingPollResponse{
		Code:    200,
		Message: "meeting poll updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/meeting-polls/:id
func DeleteMeetingPoll(ctx context.Context, id string, req *dto.DeleteMeetingPollRequest) (*dto.DeleteMeetingPollResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.DeleteMeetingPollResponse{
		Code:    200,
		Message: "meeting poll deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/staffs
func GetStaffs(ctx context.Context, req *dto.GetStaffsRequest) (*dto.GetStaffsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetStaffsResponse{
		Code:    200,
		Message: "staffs retrieved successfully",
		Staffs:  []*entities.Staff{},
	}, nil
}

//encore:api auth method=GET path=/staffs/:id
func GetStaff(ctx context.Context, id string, req *dto.GetStaffRequest) (*dto.GetStaffResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetStaffResponse{
		Code:    200,
		Message: "staff retrieved successfully",
		Staff:   &entities.Staff{},
	}, nil
}

//encore:api auth method=POST path=/staffs
func CreateStaff(ctx context.Context, req *dto.CreateStaffRequest) (*dto.CreateStaffResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateStaffResponse{
		Code:    200,
		Message: "staff created successfully",
	}, nil
}

//encore:api auth method=PUT path=/staffs/:id
func UpdateStaff(ctx context.Context, id string, req *dto.UpdateStaffRequest) (*dto.UpdateStaffResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.UpdateStaffResponse{
		Code:    200,
		Message: "staff updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/staffs/:id
func DeleteStaff(ctx context.Context, id string, req *dto.DeleteStaffRequest) (*dto.DeleteStaffResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.DeleteStaffResponse{
		Code:    200,
		Message: "staff deleted successfully",
	}, nil
}
