package authentication

import (
	"context"

	"encore.app/authentication/dto"
	"encore.app/authentication/utils"
	"encore.dev/beta/auth"
	"encore.dev/storage/cache"
	"encore.dev/storage/sqldb"
)

// Database and cache initialization.
var (
	databaseManager = sqldb.NewDatabase("clockee", sqldb.DatabaseConfig{Migrations: "./migrations"})
	cacheManager    = cache.NewCluster("clockee", cache.ClusterConfig{EvictionPolicy: cache.AllKeysLRU})
	secretKey       = "a-string-secret-at-least-256-bits-long"
)

//encore:authhandler
func AuthenticationHandler(ctx context.Context, access_token string) (auth.UID, error) {
	// Validate the JWT token using the utils package
	payload, err := utils.ValidateJWT(access_token, secretKey)
	if err != nil {
		return "", err
	}
	// Return the UserID as the auth.UID
	return auth.UID(payload.UserID), nil
}

//encore:api public method=POST path=/sign_up
func SignUp(ctx context.Context, req *dto.SignUpRequest) (*dto.SignUpResponse, error) {
	return nil, nil
}

//encore:api public method=POST path=/sign_in
func SignIn(ctx context.Context, req *dto.SignInRequest) (*dto.SignInResponse, error) {
	return nil, nil
}

//encore:api auth method=POST path=/sign_out
func SignOut(ctx context.Context, req *dto.SignOutRequest) (*dto.SignOutResponse, error) {
	return nil, nil
}

//encore:api auth method=POST path=/me
func Me(ctx context.Context) (*dto.MeResponse, error) {
	return nil, nil
}

//encore:api auth method=POST path=/refresh_token
func RefreshToken(ctx context.Context, req *dto.RefreshTokenRequest) (*dto.RefreshTokenResponse, error) {
	return nil, nil
}
