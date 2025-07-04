package authentication

import (
	"context"
	"errors"
	"time"

	"encore.app/authentication/dto"
	"encore.app/authentication/utils"
	"encore.dev/beta/auth"
	"encore.dev/storage/cache"
	"encore.dev/storage/objects"
	"encore.dev/storage/sqldb"
)

// Load secrets
var secrets struct {
	SecretKey string
}

// Database and cache initialization.
var (
	databaseManager = sqldb.NewDatabase("clockee", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("clockee", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	storageManager  = objects.NewBucket("clockee", objects.BucketConfig{Versioned: false})
)

// Sessions cache
var Sessions = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "sessions/:key",
	DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour),
})

// Blacklist cache
var Blacklist = cache.NewStringKeyspace[string](cacheManager, cache.KeyspaceConfig{
	KeyPattern:    "blacklist/:key",
	DefaultExpiry: cache.ExpireIn(30 * 24 * time.Hour),
})

//encore:authhandler
func AuthenticationHandler(ctx context.Context, access_token string) (auth.UID, error) {
	// Validate the JWT token using the utils package
	payload, err := utils.ValidateJWT(access_token, secrets.SecretKey)
	if err != nil {
		return "", err
	}

	// Validate the JWT token type
	if payload.Type != utils.AccessToken {
		return "", errors.New("invalid token type")
	}

	// Check if token is blacklisted
	if _, err := Blacklist.Get(ctx, access_token); err == nil {
		return "", errors.New("token is blacklisted")
	}

	// Return the UserID as the auth.UID
	return auth.UID(payload.UserId), nil
}

//encore:api public method=POST path=/sign_up
func SignUp(ctx context.Context, req *dto.SignUpRequest) (*dto.SignUpResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}

	return nil, nil
}

//encore:api public method=POST path=/sign_in
func SignIn(ctx context.Context, req *dto.SignInRequest) (*dto.SignInResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}

//encore:api auth method=POST path=/sign_out
func SignOut(ctx context.Context, req *dto.SignOutRequest) (*dto.SignOutResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}

//encore:api auth method=POST path=/me
func Me(ctx context.Context) (*dto.MeResponse, error) {
	return nil, nil
}

//encore:api auth method=POST path=/refresh_token
func RefreshToken(ctx context.Context, req *dto.RefreshTokenRequest) (*dto.RefreshTokenResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}

//encore:api public method=POST path=/sign_in/magic-link
func SignInMagicLink(ctx context.Context, req *dto.SignInMagicLinkRequest) (*dto.SignInMagicLinkResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}

//encore:api public method=POST path=/magic-link/verify
func MagicLinkVerify(ctx context.Context, req *dto.MagicLinkVerifyRequest) (*dto.MagicLinkVerifyResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}

//encore:api public method=POST path=/sign_in/social
func SignInSocial(ctx context.Context, req *dto.SignInSocialRequest) (*dto.SignInSocialResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}

//encore:api auth method=GET path=/organizations
func GetOrganizations(ctx context.Context) (*dto.GetOrganizationsResponse, error) {
	return nil, nil
}

//encore:api auth method=GET path=/organizations/:organizationId
func GetOrganization(ctx context.Context, organizationId string) (*dto.GetOrganizationResponse, error) {
	return nil, nil
}

//encore:api auth method=POST path=/organizations
func CreateOrganization(ctx context.Context, req *dto.CreateOrganizationRequest) (*dto.CreateOrganizationResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}

//encore:api auth method=PUT path=/organizations/:organizationId
func UpdateOrganization(ctx context.Context, organizationId string, req *dto.UpdateOrganizationRequest) (*dto.UpdateOrganizationResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}

//encore:api auth method=DELETE path=/organizations/:organizationId
func DeleteOrganization(ctx context.Context, organizationId string) (*dto.DeleteOrganizationResponse, error) {
	return nil, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/invitations
func GetInvitations(ctx context.Context, organizationId string) (*dto.GetInvitationsResponse, error) {
	return nil, nil
}

//encore:api auth method=POST path=/organizations/:organizationId/invitations
func CreateInvitation(ctx context.Context, organizationId string, req *dto.CreateInvitationRequest) (*dto.CreateInvitationResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}

//encore:api public method=POST path=/organizations/:organizationId/invitations/:invitationId/accept
func AcceptInvitation(ctx context.Context, organizationId string, invitationId string) (*dto.AcceptInvitationResponse, error) {
	return nil, nil
}

//encore:api public method=POST path=/organizations/:organizationId/invitations/:invitationId/cancel
func CancelInvitation(ctx context.Context, organizationId string, invitationId string) (*dto.CancelInvitationResponse, error) {
	return nil, nil
}

//encore:api public method=POST path=/organizations/:organizationId/invitations/:invitationId/reject
func RejectInvitation(ctx context.Context, organizationId string, invitationId string) (*dto.RejectInvitationResponse, error) {
	return nil, nil
}

//encore:api auth method=GET path=/organizations/:organizationId/members
func GetMembers(ctx context.Context, organizationId string) (*dto.GetMembersResponse, error) {
	return nil, nil
}

//encore:api auth method=DELETE path=/organizations/:organizationId/members/:memberId
func DeleteMember(ctx context.Context, organizationId string, memberId string) (*dto.DeleteMemberResponse, error) {
	return nil, nil
}

//encore:api auth method=PATCH path=/organizations/:organizationId/members/:memberId/role
func UpdateMemberRole(ctx context.Context, organizationId string, memberId string, req *dto.UpdateMemberRoleRequest) (*dto.UpdateMemberRoleResponse, error) {
	// Validate the request body
	if err := utils.ValidateStruct(req); err != nil {
		return nil, err
	}
	return nil, nil
}
