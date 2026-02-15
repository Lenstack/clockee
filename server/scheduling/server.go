package scheduling

import (
	"context"
	"errors"
	"net/http"
	"time"

	"encore.app/server/shared"
	"encore.app/server/shared/dto"
	"encore.app/server/shared/entities"
	"encore.dev/beta/auth"
	"encore.dev/rlog"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
	"github.com/google/uuid"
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

	req.PageRequest.Normalize()

	return &dto.GetAppointmentsResponse{
		Code:         200,
		Message:      "appointments retrieved successfully",
		Appointments: []*entities.Appointment{},
		PageResponse: req.BuildResponse(100),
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

	req.PageRequest.Normalize()

	return &dto.GetServicesResponse{
		Code:         200,
		Message:      "services retrieved successfully",
		Services:     []*entities.Service{},
		PageResponse: req.BuildResponse(100),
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

	req.PageRequest.Normalize()

	return &dto.GetResourcesResponse{
		Code:         200,
		Message:      "resource retrieved successfully",
		Resources:    []*entities.Resource{},
		PageResponse: req.BuildResponse(100),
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

//encore:api auth method=GET path=/locations
func GetLocations(ctx context.Context, req *dto.GetLocationsRequest) (*dto.GetLocationsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetLocationsResponse{
		Code:         200,
		Message:      "locations retrieved successfully",
		Locations:    []*entities.Location{},
		PageResponse: req.BuildResponse(100),
	}, nil
}

//encore:api auth method=GET path=/locations/:id
func GetLocation(ctx context.Context, id string, req *dto.GetLocationRequest) (*dto.GetLocationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.GetLocationResponse{
		Code:     200,
		Message:  "location retrieved successfully",
		Location: &entities.Location{},
	}, nil
}

//encore:api auth method=POST path=/locations
func CreateLocation(ctx context.Context, req *dto.CreateLocationRequest) (*dto.CreateLocationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.CreateLocationResponse{
		Code:     200,
		Message:  "location created successfully",
		Location: &entities.Location{},
	}, nil
}

//encore:api auth method=PUT path=/locations/:id
func UpdateLocation(ctx context.Context, id string, req *dto.UpdateLocationRequest) (*dto.UpdateLocationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.UpdateLocationResponse{
		Code:    200,
		Message: "location updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/locations/:id
func DeleteLocation(ctx context.Context, id string, req *dto.DeleteLocationRequest) (*dto.DeleteLocationResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	return &dto.DeleteLocationResponse{
		Code:    200,
		Message: "location deleted successfully",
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

	req.PageRequest.Normalize()

	return &dto.GetAvailabilitiesResponse{
		Code:           200,
		Message:        "availabilities retrieved successfully",
		Availabilities: []*entities.Availability{},
		PageResponse:   req.BuildResponse(100),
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

	req.PageRequest.Normalize()

	return &dto.GetPromoCodesResponse{
		Code:         200,
		Message:      "promo codes retrieved successfully",
		PromoCodes:   []*entities.PromoCode{},
		PageResponse: req.BuildResponse(100),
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

	req.PageRequest.Normalize()

	return &dto.GetMeetingPollsResponse{
		Code:         200,
		Message:      "meeting polls retrieved successfully",
		MeetingPolls: []*entities.MeetingPoll{},
		PageResponse: req.BuildResponse(100),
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

	req.PageRequest.Normalize()

	return &dto.GetStaffsResponse{
		Code:         200,
		Message:      "staffs retrieved successfully",
		Staffs:       []*entities.Staff{},
		PageResponse: req.BuildResponse(100),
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

//encore:api auth method=GET path=/customers
func GetCustomers(ctx context.Context, req *dto.GetCustomersRequest) (*dto.GetCustomersResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	orgID, err := getActiveOrganization(ctx, string(userID))
	if err != nil {
		return nil, err
	}

	var exists bool
	err = databaseManager.QueryRow(ctx, `
        SELECT EXISTS(
            SELECT 1 FROM members
            WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
        )
    `, userID, orgID).Scan(&exists)
	if err != nil || !exists {
		return nil, errors.New("access denied to this organization")
	}

	pageReq := shared.PageRequest{Page: req.Page, Limit: req.Limit}
	pageReq.Normalize()

	var total int
	err = databaseManager.QueryRow(ctx, `
        SELECT COUNT(*) FROM customers
        WHERE organization_id = $1 AND deleted_at IS NULL
    `, orgID).Scan(&total)
	if err != nil {
		return nil, err
	}

	customers := []*entities.Customer{}
	rows, err := databaseManager.Query(ctx, `
        SELECT id, organization_id, user_id, name, email, phone, avatar,
               notes, tags, custom_fields, stripe_customer_id, total_bookings,
               total_no_shows, total_cancellations, total_spent, last_booking_at,
               metadata, created_at, updated_at
        FROM customers
        WHERE organization_id = $1 AND deleted_at IS NULL
        ORDER BY created_at DESC
        LIMIT $2 OFFSET $3
    `, orgID, pageReq.Limit, pageReq.Offset())
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var c entities.Customer
		err := rows.Scan(
			&c.Id, &c.OrganizationId, &c.UserId, &c.Name, &c.Email, &c.Phone,
			&c.Avatar, &c.Notes, &c.Tags, &c.CustomFields, &c.StripeCustomerId,
			&c.TotalBookings, &c.TotalNoShows, &c.TotalCancellations,
			&c.TotalSpent, &c.LastBookingAt, &c.Metadata, &c.CreatedAt, &c.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}
		customers = append(customers, &c)
	}
	if err = rows.Err(); err != nil {
		return nil, err
	}

	pagination := pageReq.BuildResponse(total)

	return &dto.GetCustomersResponse{
		Code:       200,
		Message:    "customers retrieved successfully",
		Customers:  customers,
		Pagination: pagination,
	}, nil
}

//encore:api auth method=GET path=/customers/:id
func GetCustomer(ctx context.Context, id string, req *dto.GetCustomerRequest) (*dto.GetCustomerResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetCustomerResponse{
		Code:     200,
		Message:  "customer retrieved successfully",
		Customer: &entities.Customer{},
	}, nil
}

//encore:api auth method=POST path=/customers
func CreateCustomer(ctx context.Context, req *dto.CreateCustomerRequest) (*dto.CreateCustomerResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	orgID, err := getActiveOrganization(ctx, string(userID))
	if err != nil {
		return nil, err
	}

	var memberRole string
	err = databaseManager.QueryRow(ctx, `
        SELECT role FROM members
        WHERE user_id = $1 AND organization_id = $2 AND deleted_at IS NULL
    `, userID, orgID).Scan(&memberRole)
	if err != nil {
		return nil, errors.New("not a member of this organization")
	}

	if memberRole != "owner" && memberRole != "admin" {
		return nil, errors.New("insufficient permissions")
	}

	newCustomer := &entities.Customer{
		Id:             uuid.New().String(),
		UserId:         shared.PtrString(string(userID)),
		OrganizationId: orgID,
		Email:          req.Email,
		Name:           req.Name,
		Phone:          &req.Phone,
		Notes:          &req.Notes,
		CreatedAt:      shared.PtrTime(time.Now()),
		UpdatedAt:      shared.PtrTime(time.Now()),
	}

	err = databaseManager.QueryRow(ctx, `
		INSERT INTO customers (id, user_id, organization_id, email, name, phone, notes, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING id
	`, newCustomer.Id, newCustomer.UserId, newCustomer.OrganizationId, newCustomer.Email,
		newCustomer.Name, newCustomer.Phone, newCustomer.Notes, newCustomer.CreatedAt, newCustomer.UpdatedAt).Scan(&newCustomer.Id)
	if err != nil {
		return nil, errors.New("failed to create customer")
	}

	return &dto.CreateCustomerResponse{
		Code:     201,
		Message:  "customer created successfully",
		Customer: newCustomer,
	}, nil
}

//encore:api auth method=PUT path=/customers/:id
func UpdateCustomer(ctx context.Context, id string, req *dto.UpdateCustomerRequest) (*dto.UpdateCustomerResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateCustomerResponse{
		Code:    200,
		Message: "customer updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/customers/:id
func DeleteCustomer(ctx context.Context, id string, req *dto.DeleteCustomerRequest) (*dto.DeleteCustomerResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteCustomerResponse{
		Code:    200,
		Message: "customer deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/staff-pools
func GetStaffPools(ctx context.Context, req *dto.GetStaffPoolsRequest) (*dto.GetStaffPoolsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetStaffPoolsResponse{
		Code:         200,
		Message:      "staff pools retrieved successfully",
		StaffPools:   []*entities.StaffPool{},
		PageResponse: req.BuildResponse(100),
	}, nil
}

//encore:api auth method=GET path=/staff-pools/:id
func GetStaffPool(ctx context.Context, id string, req *dto.GetStaffPoolRequest) (*dto.GetStaffPoolResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetStaffPoolResponse{
		Code:      200,
		Message:   "staff pool retrieved successfully",
		StaffPool: &entities.StaffPool{},
	}, nil
}

//encore:api auth method=POST path=/staff-pools
func CreateStaffPool(ctx context.Context, req *dto.CreateStaffPoolRequest) (*dto.CreateStaffPoolResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateStaffPoolResponse{
		Code:    201,
		Message: "staff pool created successfully",
	}, nil
}

//encore:api auth method=PUT path=/staff-pools/:id
func UpdateStaffPool(ctx context.Context, id string, req *dto.UpdateStaffPoolRequest) (*dto.UpdateStaffPoolResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateStaffPoolResponse{
		Code:    200,
		Message: "staff pool updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/staff-pools/:id
func DeleteStaffPool(ctx context.Context, id string, req *dto.DeleteStaffPoolRequest) (*dto.DeleteStaffPoolResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteStaffPoolResponse{
		Code:    200,
		Message: "staff pool deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/staff-pools/:id/members
func AddStaffPoolMember(ctx context.Context, id string, req *dto.AddStaffPoolMemberRequest) (*dto.AddStaffPoolMemberResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.AddStaffPoolMemberResponse{
		Code:    201,
		Message: "staff pool member added successfully",
	}, nil
}

//encore:api auth method=DELETE path=/staff-pools/:id/members/:staff_id
func DeleteStaffPoolMember(ctx context.Context, id string, staff_id string, req *dto.DeleteStaffPoolMemberRequest) (*dto.DeleteStaffPoolMemberResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteStaffPoolMemberResponse{
		Code:    200,
		Message: "staff pool member deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/availability-exceptions
func GetAvailabilityExceptions(ctx context.Context, req *dto.GetAvailabilityExceptionsRequest) (*dto.GetAvailabilityExceptionsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetAvailabilityExceptionsResponse{
		Code:                   200,
		Message:                "availability exceptions retrieved successfully",
		AvailabilityExceptions: []*entities.AvailabilityException{},
		PageResponse:           req.BuildResponse(100),
	}, nil
}

//encore:api auth method=GET path=/availability-exceptions/:id
func GetAvailabilityException(ctx context.Context, id string, req *dto.GetAvailabilityExceptionRequest) (*dto.GetAvailabilityExceptionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetAvailabilityExceptionResponse{
		Code:                  200,
		Message:               "availability exception retrieved successfully",
		AvailabilityException: &entities.AvailabilityException{},
	}, nil
}

//encore:api auth method=POST path=/availability-exceptions
func CreateAvailabilityException(ctx context.Context, req *dto.CreateAvailabilityExceptionRequest) (*dto.CreateAvailabilityExceptionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateAvailabilityExceptionResponse{
		Code:    201,
		Message: "availability exception created successfully",
	}, nil
}

//encore:api auth method=PUT path=/availability-exceptions/:id
func UpdateAvailabilityException(ctx context.Context, id string, req *dto.UpdateAvailabilityExceptionRequest) (*dto.UpdateAvailabilityExceptionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateAvailabilityExceptionResponse{
		Code:    200,
		Message: "availability exception updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/availability-exceptions/:id
func DeleteAvailabilityException(ctx context.Context, id string, req *dto.DeleteAvailabilityExceptionRequest) (*dto.DeleteAvailabilityExceptionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteAvailabilityExceptionResponse{
		Code:    200,
		Message: "availability exception deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/booking-pages
func GetBookingPages(ctx context.Context, req *dto.GetBookingPagesRequest) (*dto.GetBookingPagesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetBookingPagesResponse{
		Code:         200,
		Message:      "booking pages retrieved successfully",
		BookingPages: []*entities.BookingPage{},
		PageResponse: req.BuildResponse(100),
	}, nil
}

//encore:api auth method=GET path=/booking-pages/:id
func GetBookingPage(ctx context.Context, id string, req *dto.GetBookingPageRequest) (*dto.GetBookingPageResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetBookingPageResponse{
		Code:        200,
		Message:     "booking page retrieved successfully",
		BookingPage: &entities.BookingPage{},
	}, nil
}

//encore:api auth method=POST path=/booking-pages
func CreateBookingPage(ctx context.Context, req *dto.CreateBookingPageRequest) (*dto.CreateBookingPageResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateBookingPageResponse{
		Code:    201,
		Message: "booking page created successfully",
	}, nil
}

//encore:api auth method=PUT path=/booking-pages/:id
func UpdateBookingPage(ctx context.Context, id string, req *dto.UpdateBookingPageRequest) (*dto.UpdateBookingPageResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateBookingPageResponse{
		Code:    200,
		Message: "booking page updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/booking-pages/:id
func DeleteBookingPage(ctx context.Context, id string, req *dto.DeleteBookingPageRequest) (*dto.DeleteBookingPageResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteBookingPageResponse{
		Code:    200,
		Message: "booking page deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/booking-pages/:id/services
func AddBookingPageService(ctx context.Context, id string, req *dto.AddBookingPageServiceRequest) (*dto.AddBookingPageServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.AddBookingPageServiceResponse{
		Code:    201,
		Message: "booking page service added successfully",
	}, nil
}

//encore:api auth method=DELETE path=/booking-pages/:id/services/:service_id
func DeleteBookingPageService(ctx context.Context, id string, service_id string, req *dto.DeleteBookingPageServiceRequest) (*dto.DeleteBookingPageServiceResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteBookingPageServiceResponse{
		Code:    200,
		Message: "booking page service deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/services/:id/staff
func AssignServiceStaff(ctx context.Context, id string, req *dto.AssignServiceStaffRequest) (*dto.AssignServiceStaffResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.AssignServiceStaffResponse{
		Code:    201,
		Message: "service staff assigned successfully",
	}, nil
}

//encore:api auth method=DELETE path=/services/:id/staff/:staff_id
func DeleteServiceStaff(ctx context.Context, id string, staff_id string, req *dto.DeleteServiceStaffRequest) (*dto.DeleteServiceStaffResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteServiceStaffResponse{
		Code:    200,
		Message: "service staff deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/services/:id/rules
func AssignServiceRule(ctx context.Context, id string, req *dto.AssignServiceRuleRequest) (*dto.AssignServiceRuleResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.AssignServiceRuleResponse{
		Code:    201,
		Message: "service rule assigned successfully",
	}, nil
}

//encore:api auth method=DELETE path=/services/:id/rules/:rule_id
func DeleteServiceRule(ctx context.Context, id string, rule_id string, req *dto.DeleteServiceRuleRequest) (*dto.DeleteServiceRuleResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteServiceRuleResponse{
		Code:    200,
		Message: "service rule deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/appointments/:id/history
func GetAppointmentHistory(ctx context.Context, id string, req *dto.GetAppointmentHistoryRequest) (*dto.GetAppointmentHistoryResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetAppointmentHistoryResponse{
		Code:               200,
		Message:            "appointment history retrieved successfully",
		AppointmentHistory: []*entities.AppointmentHistory{},
	}, nil
}

//encore:api auth method=POST path=/appointments/:id/recurring
func CreateRecurringPattern(ctx context.Context, id string, req *dto.CreateRecurringPatternRequest) (*dto.CreateRecurringPatternResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateRecurringPatternResponse{
		Code:    201,
		Message: "recurring pattern created successfully",
	}, nil
}

//encore:api auth method=PUT path=/appointments/:id/recurring
func UpdateRecurringPattern(ctx context.Context, id string, req *dto.UpdateRecurringPatternRequest) (*dto.UpdateRecurringPatternResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateRecurringPatternResponse{
		Code:    200,
		Message: "recurring pattern updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/appointments/:id/recurring
func DeleteRecurringPattern(ctx context.Context, id string, req *dto.DeleteRecurringPatternRequest) (*dto.DeleteRecurringPatternResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteRecurringPatternResponse{
		Code:    200,
		Message: "recurring pattern deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/appointments/:id/attendees
func GetAppointmentAttendees(ctx context.Context, id string, req *dto.GetAppointmentAttendeesRequest) (*dto.GetAppointmentAttendeesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetAppointmentAttendeesResponse{
		Code:                 200,
		Message:              "appointment attendees retrieved successfully",
		AppointmentAttendees: []*entities.AppointmentAttendee{},
		PageResponse:         req.BuildResponse(100),
	}, nil
}

//encore:api auth method=POST path=/appointments/:id/attendees
func AddAppointmentAttendee(ctx context.Context, id string, req *dto.AddAppointmentAttendeeRequest) (*dto.AddAppointmentAttendeeResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.AddAppointmentAttendeeResponse{
		Code:    201,
		Message: "appointment attendee added successfully",
	}, nil
}

//encore:api auth method=DELETE path=/appointments/:id/attendees/:customer_id
func DeleteAppointmentAttendee(ctx context.Context, id string, customer_id string, req *dto.DeleteAppointmentAttendeeRequest) (*dto.DeleteAppointmentAttendeeResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteAppointmentAttendeeResponse{
		Code:    200,
		Message: "appointment attendee deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/waitlists/:id/entries
func GetWaitlistEntries(ctx context.Context, id string, req *dto.GetWaitlistEntriesRequest) (*dto.GetWaitlistEntriesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetWaitlistEntriesResponse{
		Code:            200,
		Message:         "waitlist entries retrieved successfully",
		WaitlistEntries: []*entities.Waitlist{},
		PageResponse:    req.BuildResponse(100),
	}, nil
}

//encore:api auth method=POST path=/waitlists/:id/entries
func CreateWaitlistEntry(ctx context.Context, id string, req *dto.CreateWaitlistEntryRequest) (*dto.CreateWaitlistEntryResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateWaitlistEntryResponse{
		Code:    201,
		Message: "waitlist entry created successfully",
	}, nil
}

//encore:api auth method=DELETE path=/waitlists/:id/entries/:entry_id
func DeleteWaitlistEntry(ctx context.Context, id string, entry_id string, req *dto.DeleteWaitlistEntryRequest) (*dto.DeleteWaitlistEntryResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteWaitlistEntryResponse{
		Code:    200,
		Message: "waitlist entry deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/promo-codes/:id/usage
func GetPromoCodeUsage(ctx context.Context, id string, req *dto.GetPromoCodeUsageRequest) (*dto.GetPromoCodeUsageResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetPromoCodeUsageResponse{
		Code:           200,
		Message:        "promo code usage retrieved successfully",
		PromoCodeUsage: &entities.PromoCodeUsage{},
	}, nil
}

//encore:api auth method=GET path=/meeting-polls/:id/options
func GetMeetingPollOptions(ctx context.Context, id string, req *dto.GetMeetingPollOptionsRequest) (*dto.GetMeetingPollOptionsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetMeetingPollOptionsResponse{
		Code:         200,
		Message:      "meeting poll options retrieved successfully",
		PollOptions:  []*entities.MeetingPollOption{},
		PageResponse: req.BuildResponse(100),
	}, nil
}

//encore:api auth method=POST path=/meeting-polls/:id/options
func CreateMeetingPollOption(ctx context.Context, id string, req *dto.CreateMeetingPollOptionRequest) (*dto.CreateMeetingPollOptionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateMeetingPollOptionResponse{
		Code:    201,
		Message: "meeting poll option created successfully",
	}, nil
}

//encore:api auth method=PUT path=/meeting-polls/:id/options/:option_id
func UpdateMeetingPollOption(ctx context.Context, id string, option_id string, req *dto.UpdateMeetingPollOptionRequest) (*dto.UpdateMeetingPollOptionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateMeetingPollOptionResponse{
		Code:    200,
		Message: "meeting poll option updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/meeting-polls/:id/options/:option_id
func DeleteMeetingPollOption(ctx context.Context, id string, option_id string, req *dto.DeleteMeetingPollOptionRequest) (*dto.DeleteMeetingPollOptionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteMeetingPollOptionResponse{
		Code:    200,
		Message: "meeting poll option deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/meeting-polls/:id/participants
func GetMeetingPollParticipants(ctx context.Context, id string, req *dto.GetMeetingPollParticipantsRequest) (*dto.GetMeetingPollParticipantsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetMeetingPollParticipantsResponse{
		Code:                    200,
		Message:                 "meeting poll participants retrieved successfully",
		MeetingPollParticipants: []*entities.MeetingPollParticipant{},
		PageResponse:            req.BuildResponse(100),
	}, nil
}

//encore:api auth method=POST path=/meeting-polls/:id/participants
func AddMeetingPollParticipant(ctx context.Context, id string, req *dto.AddMeetingPollParticipantRequest) (*dto.AddMeetingPollParticipantResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.AddMeetingPollParticipantResponse{
		Code:    201,
		Message: "meeting poll participant added successfully",
	}, nil
}

//encore:api auth method=DELETE path=/meeting-polls/:id/participants/:email
func DeleteMeetingPollParticipant(ctx context.Context, id string, email string, req *dto.DeleteMeetingPollParticipantRequest) (*dto.DeleteMeetingPollParticipantResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteMeetingPollParticipantResponse{
		Code:    200,
		Message: "meeting poll participant deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/meeting-polls/:id/votes
func SubmitMeetingPollVote(ctx context.Context, id string, req *dto.SubmitMeetingPollVoteRequest) (*dto.SubmitMeetingPollVoteResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.SubmitMeetingPollVoteResponse{
		Code:    201,
		Message: "meeting poll vote submitted successfully",
	}, nil
}

//encore:api auth method=GET path=/meeting-polls/:id/votes
func GetMeetingPollVotes(ctx context.Context, id string, req *dto.GetMeetingPollVotesRequest) (*dto.GetMeetingPollVotesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetMeetingPollVotesResponse{
		Code:             200,
		Message:          "meeting poll votes retrieved successfully",
		MeetingPollVotes: []*entities.PollVote{},
		PageResponse:     req.BuildResponse(100),
	}, nil
}

//encore:api auth method=POST path=/meeting-polls/:id/finalize
func FinalizeMeetingPoll(ctx context.Context, id string, req *dto.FinalizeMeetingPollRequest) (*dto.FinalizeMeetingPollResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.FinalizeMeetingPollResponse{
		Code:    200,
		Message: "meeting poll finalized successfully",
	}, nil
}

//encore:api auth method=GET path=/forms
func GetForms(ctx context.Context, req *dto.GetFormsRequest) (*dto.GetFormsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetFormsResponse{
		Code:         200,
		Message:      "forms retrieved successfully",
		Forms:        []*entities.Form{},
		PageResponse: req.BuildResponse(100),
	}, nil
}

//encore:api auth method=GET path=/forms/:id
func GetForm(ctx context.Context, id string, req *dto.GetFormRequest) (*dto.GetFormResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetFormResponse{
		Code:    200,
		Message: "form retrieved successfully",
		Form:    &entities.Form{},
	}, nil
}

//encore:api auth method=POST path=/forms
func CreateForm(ctx context.Context, req *dto.CreateFormRequest) (*dto.CreateFormResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateFormResponse{
		Code:    201,
		Message: "form created successfully",
	}, nil
}

//encore:api auth method=PUT path=/forms/:id
func UpdateForm(ctx context.Context, id string, req *dto.UpdateFormRequest) (*dto.UpdateFormResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateFormResponse{
		Code:    200,
		Message: "form updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/forms/:id
func DeleteForm(ctx context.Context, id string, req *dto.DeleteFormRequest) (*dto.DeleteFormResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteFormResponse{
		Code:    200,
		Message: "form deleted successfully",
	}, nil
}

//encore:api auth method=POST path=/forms/:id/assignments
func AssignForm(ctx context.Context, id string, req *dto.AssignFormRequest) (*dto.AssignFormResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.AssignFormResponse{
		Code:    201,
		Message: "form assigned successfully",
	}, nil
}

//encore:api auth method=GET path=/appointments/:id/submissions
func GetFormSubmissions(ctx context.Context, id string, req *dto.GetFormSubmissionsRequest) (*dto.GetFormSubmissionsResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetFormSubmissionsResponse{
		Code:            200,
		Message:         "form submissions retrieved successfully",
		FormSubmissions: []*entities.FormSubmission{},
		PageResponse:    req.BuildResponse(100),
	}, nil
}

//encore:api auth method=POST path=/appointments/:id/submissions
func CreateFormSubmission(ctx context.Context, id string, req *dto.CreateFormSubmissionRequest) (*dto.CreateFormSubmissionResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateFormSubmissionResponse{
		Code:    201,
		Message: "form submission created successfully",
	}, nil
}

//encore:api auth method=GET path=/business-rules
func GetBusinessRules(ctx context.Context, req *dto.GetBusinessRulesRequest) (*dto.GetBusinessRulesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetBusinessRulesResponse{
		Code:          200,
		Message:       "business rules retrieved successfully",
		BusinessRules: []*entities.BusinessRule{},
		PageResponse:  req.BuildResponse(100),
	}, nil
}

//encore:api auth method=GET path=/business-rules/:id
func GetBusinessRule(ctx context.Context, id string, req *dto.GetBusinessRuleRequest) (*dto.GetBusinessRuleResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetBusinessRuleResponse{
		Code:         200,
		Message:      "business rule retrieved successfully",
		BusinessRule: &entities.BusinessRule{},
	}, nil
}

//encore:api auth method=POST path=/business-rules
func CreateBusinessRule(ctx context.Context, req *dto.CreateBusinessRuleRequest) (*dto.CreateBusinessRuleResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateBusinessRuleResponse{
		Code:    201,
		Message: "business rule created successfully",
	}, nil
}

//encore:api auth method=PUT path=/business-rules/:id
func UpdateBusinessRule(ctx context.Context, id string, req *dto.UpdateBusinessRuleRequest) (*dto.UpdateBusinessRuleResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateBusinessRuleResponse{
		Code:    200,
		Message: "business rule updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/business-rules/:id
func DeleteBusinessRule(ctx context.Context, id string, req *dto.DeleteBusinessRuleRequest) (*dto.DeleteBusinessRuleResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteBusinessRuleResponse{
		Code:    200,
		Message: "business rule deleted successfully",
	}, nil
}

//encore:api auth method=GET path=/availabilities/available-times
func GetAvailableTimes(ctx context.Context, req *dto.GetAvailableTimesRequest) (*dto.GetAvailableTimesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetAvailableTimesResponse{
		Code:           200,
		Message:        "available times retrieved successfully",
		AvailableTimes: []*entities.AvailableTime{},
		PageResponse:   req.BuildResponse(100),
	}, nil
}

//encore:api auth method=GET path=/staff/:id/busy-times
func GetBusyTimes(ctx context.Context, id string, req *dto.GetBusyTimesRequest) (*dto.GetBusyTimesResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetBusyTimesResponse{
		Code:         200,
		Message:      "busy times retrieved successfully",
		BusyTimes:    []*entities.BusyTime{},
		PageResponse: req.BuildResponse(100),
	}, nil
}

//encore:api auth method=GET path=/webhooks
func GetWebhooks(ctx context.Context, req *dto.GetWebhooksRequest) (*dto.GetWebhooksResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}

	req.PageRequest.Normalize()

	return &dto.GetWebhooksResponse{
		Code:         200,
		Message:      "webhooks retrieved successfully",
		Webhooks:     []*entities.Webhook{},
		PageResponse: req.BuildResponse(100),
	}, nil
}

//encore:api auth method=GET path=/webhooks/:id
func GetWebhook(ctx context.Context, id string, req *dto.GetWebhookRequest) (*dto.GetWebhookResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.GetWebhookResponse{
		Code:    200,
		Message: "webhook retrieved successfully",
		Webhook: &entities.Webhook{},
	}, nil
}

//encore:api auth method=POST path=/webhooks
func CreateWebhook(ctx context.Context, req *dto.CreateWebhookRequest) (*dto.CreateWebhookResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.CreateWebhookResponse{
		Code:    201,
		Message: "webhook created successfully",
	}, nil
}

//encore:api auth method=PUT path=/webhooks/:id
func UpdateWebhook(ctx context.Context, id string, req *dto.UpdateWebhookRequest) (*dto.UpdateWebhookResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.UpdateWebhookResponse{
		Code:    200,
		Message: "webhook updated successfully",
	}, nil
}

//encore:api auth method=DELETE path=/webhooks/:id
func DeleteWebhook(ctx context.Context, id string, req *dto.DeleteWebhookRequest) (*dto.DeleteWebhookResponse, error) {
	userID, _ := auth.UserID()
	if userID == "" {
		return nil, errors.New("unauthorized")
	}
	return &dto.DeleteWebhookResponse{
		Code:    200,
		Message: "webhook deleted successfully",
	}, nil
}

func getActiveOrganization(ctx context.Context, userID string) (string, error) {
	var orgID string
	err := databaseManager.QueryRow(ctx, `
        SELECT active_organization_id
        FROM sessions
        WHERE user_id = $1
          AND deleted_at IS NULL
          AND refresh_token_expires_at > NOW()
        ORDER BY created_at DESC
        LIMIT 1
    `, userID).Scan(&orgID)

	if err != nil || orgID == "" {
		return "", errors.New("no active organization found")
	}

	return orgID, nil
}
