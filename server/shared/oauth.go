package shared

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"golang.org/x/oauth2"
)

// OAuthAuthURLOption contains the auth URL and required PKCE state
type OAuthAuthURLOption struct {
	AuthURL       string
	State         string
	CodeVerifier  string // Must be stored securely and passed to callback
	CodeChallenge string // Sent to provider
	ExpiresAt     time.Time
}

type IOAuthClient interface {
	OAuthGetAuthURL(provider string) (*OAuthAuthURLOption, error)
	OAuthCallback(provider string, code string, codeVerifier string) (OAuthUserInformation, error)
	OAuthRevokeToken(provider string, token string) error
	OAuthRefreshToken(provider string, refreshToken string) (OAuthTokenInformation, error)
}

type OAuthClientOption func(*OAuthClient)

type OAuthUserInformation struct {
	Id               string
	Name             string
	Email            string
	Avatar           string
	EmailVerified    bool
	Provider         string
	CreatedAt        *time.Time
	TokenInformation OAuthTokenInformation
}

type OAuthTokenInformation struct {
	AccessToken  string
	RefreshToken string
	TokenType    string
	Expiry       time.Time
}

type OAuthProviderConfig struct {
	ClientId          string
	ClientSecret      string
	RedirectUrl       string
	Scopes            []string
	AuthUrl           string
	TokenUrl          string
	UserInfoUrl       string
	UsePKCE           bool
	AuthStyle         oauth2.AuthStyle
	AllowRefresh      bool
	TokenExpiryBuffer time.Duration
}

type OAuthProvider struct {
	Name   string
	Config OAuthProviderConfig
}

type OAuthClient struct {
	providers   []OAuthProvider
	stateExpiry time.Duration
}

func NewOAuthClient(options ...OAuthClientOption) *OAuthClient {
	client := &OAuthClient{}
	for _, option := range options {
		option(client)
	}
	return client
}

func OAuthWithStateExpiry(duration time.Duration) OAuthClientOption {
	return func(c *OAuthClient) {
		c.stateExpiry = duration
	}
}

func OAuthWithProviders(providers ...OAuthProvider) OAuthClientOption {
	return func(c *OAuthClient) {
		c.providers = providers
	}
}

func (o *OAuthClient) getProvider(provider string) (OAuthProvider, error) {
	for _, p := range o.providers {
		if p.Name == provider {
			return p, nil
		}
	}
	return OAuthProvider{}, errors.New("provider not found")
}

func (o *OAuthClient) genStateOAuth() (string, time.Time, error) {
	const stateBytes = 32
	const validity = time.Minute

	token := make([]byte, stateBytes)
	if _, err := rand.Read(token); err != nil {
		return "", time.Time{}, fmt.Errorf("generating oauth state: %w", err)
	}

	state := base64.URLEncoding.EncodeToString(token)
	return state, time.Now().Add(validity), nil
}

func (o *OAuthClient) getUserInformation(provider string, userInformation map[string]any) (OAuthUserInformation, error) {
	switch provider {
	case "google":
		return OAuthUserInformation{
			Id:            userInformation["sub"].(string),
			Name:          userInformation["name"].(string),
			Email:         userInformation["email"].(string),
			Avatar:        userInformation["picture"].(string),
			EmailVerified: userInformation["email_verified"].(bool),
			Provider:      provider,
		}, nil
	case "facebook":
		return OAuthUserInformation{
			Id:       userInformation["id"].(string),
			Name:     userInformation["name"].(string),
			Email:    userInformation["email"].(string),
			Avatar:   userInformation["picture"].(map[string]any)["data"].(map[string]any)["url"].(string),
			Provider: provider,
		}, nil
	case "discord":
		return OAuthUserInformation{
			Id:       userInformation["id"].(string),
			Name:     userInformation["username"].(string),
			Email:    userInformation["email"].(string),
			Avatar:   "https://cdn.discordapp.com/avatars/" + userInformation["id"].(string) + "/" + userInformation["avatar"].(string) + ".png",
			Provider: provider,
		}, nil
	case "github":
		return OAuthUserInformation{
			Id:       userInformation["id"].(string),
			Name:     userInformation["name"].(string),
			Email:    userInformation["email"].(string),
			Avatar:   userInformation["avatar_url"].(string),
			Provider: provider,
		}, nil
	case "twitter":
		return OAuthUserInformation{
			Id:       userInformation["id_str"].(string),
			Name:     userInformation["name"].(string),
			Email:    userInformation["email"].(string),
			Avatar:   userInformation["profile_image_url_https"].(string),
			Provider: provider,
		}, nil
	case "linkedin":
		return OAuthUserInformation{
			Id:       userInformation["id"].(string),
			Name:     userInformation["name"].(string),
			Email:    userInformation["email"].(string),
			Avatar:   userInformation["pictureUrl"].(string),
			Provider: provider,
		}, nil
	case "microsoft":
		return OAuthUserInformation{
			Id:       userInformation["id"].(string),
			Name:     userInformation["displayName"].(string),
			Email:    userInformation["userPrincipalName"].(string),
			Avatar:   "https://graph.microsoft.com/v1.0/users/" + userInformation["id"].(string) + "/photo/$value",
			Provider: provider,
		}, nil
	case "apple":
		return OAuthUserInformation{
			Id:       userInformation["sub"].(string),
			Name:     userInformation["name"].(string),
			Email:    userInformation["email"].(string),
			Avatar:   userInformation["picture"].(string),
			Provider: provider,
		}, nil
	default:
		return OAuthUserInformation{}, errors.New("provider not found")
	}
}

func generateCodeVerifier() (string, error) {
	const verifierBytes = 32
	b := make([]byte, verifierBytes)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("generating code verifier: %w", err)
	}
	// Base64URL encode without padding (PKCE requirement per RFC 7636)
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func generateCodeChallenge(verifier string) string {
	sha := sha256.Sum256([]byte(verifier))
	// Base64URL encode without padding (PKCE requirement per RFC 7636)
	return base64.RawURLEncoding.EncodeToString(sha[:])
}

func (o *OAuthClient) OAuthGetAuthURL(provider string) (*OAuthAuthURLOption, error) {
	oauthProvider, err := o.getProvider(provider)
	if err != nil {
		return nil, err
	}

	oauthConfig := oauth2.Config{
		ClientID:     oauthProvider.Config.ClientId,
		ClientSecret: oauthProvider.Config.ClientSecret,
		RedirectURL:  oauthProvider.Config.RedirectUrl,
		Scopes:       oauthProvider.Config.Scopes,
		Endpoint: oauth2.Endpoint{
			AuthURL:   oauthProvider.Config.AuthUrl,
			TokenURL:  oauthProvider.Config.TokenUrl,
			AuthStyle: oauthProvider.Config.AuthStyle,
		},
	}

	state, expiresAt, err := o.genStateOAuth()
	if err != nil {
		return nil, err
	}

	// Generate PKCE code verifier and challenge (only if provider supports PKCE)
	var codeVerifier, codeChallenge string
	if oauthProvider.Config.UsePKCE {
		codeVerifier, err = generateCodeVerifier()
		if err != nil {
			return nil, err
		}
		codeChallenge = generateCodeChallenge(codeVerifier)
	}

	// Build auth URL with PKCE parameters if enabled
	authURL := oauthConfig.AuthCodeURL(state, oauth2.AccessTypeOnline)
	if oauthProvider.Config.UsePKCE && codeChallenge != "" {
		// Add PKCE parameters to auth URL
		if oauthProvider.Config.UsePKCE {
			authURL = oauthConfig.AuthCodeURL(state,
				oauth2.SetAuthURLParam("code_challenge", codeChallenge),
				oauth2.SetAuthURLParam("code_challenge_method", "S256"),
				oauth2.AccessTypeOnline,
			)
		}
	}

	return &OAuthAuthURLOption{
		AuthURL:       authURL,
		State:         state,
		CodeVerifier:  codeVerifier,
		CodeChallenge: codeChallenge,
		ExpiresAt:     expiresAt,
	}, nil
}

func (o *OAuthClient) OAuthCallback(provider string, code string, codeVerifier string) (OAuthUserInformation, error) {
	oauthProvider, err := o.getProvider(provider)
	if err != nil {
		return OAuthUserInformation{}, err
	}

	oauthConfig := oauth2.Config{
		ClientID:     oauthProvider.Config.ClientId,
		ClientSecret: oauthProvider.Config.ClientSecret,
		RedirectURL:  oauthProvider.Config.RedirectUrl,
		Scopes:       oauthProvider.Config.Scopes,
		Endpoint: oauth2.Endpoint{
			AuthURL:   oauthProvider.Config.AuthUrl,
			TokenURL:  oauthProvider.Config.TokenUrl,
			AuthStyle: oauthProvider.Config.AuthStyle,
		},
	}

	// Exchange code with PKCE verifier if provided
	var token *oauth2.Token
	if codeVerifier != "" && oauthProvider.Config.UsePKCE {
		token, err = oauthConfig.Exchange(context.Background(), code, oauth2.SetAuthURLParam("code_verifier", codeVerifier))
	} else {
		token, err = oauthConfig.Exchange(context.Background(), code)
	}
	if err != nil {
		return OAuthUserInformation{}, err
	}

	response, err := oauthConfig.Client(context.Background(), token).Get(oauthProvider.Config.UserInfoUrl)
	if err != nil {
		return OAuthUserInformation{}, err
	}
	defer response.Body.Close()

	userInformation := make(map[string]any)
	err = json.NewDecoder(response.Body).Decode(&userInformation)
	if err != nil {
		return OAuthUserInformation{}, err
	}

	userInformationParsed, err := o.getUserInformation(provider, userInformation)
	if err != nil {
		return OAuthUserInformation{}, err
	}

	userInformationParsed.TokenInformation.TokenType = token.TokenType
	userInformationParsed.TokenInformation.AccessToken = token.AccessToken
	userInformationParsed.TokenInformation.RefreshToken = token.RefreshToken
	userInformationParsed.TokenInformation.Expiry = token.Expiry

	return userInformationParsed, nil
}

func (o *OAuthClient) OAuthRefreshToken(provider string, refreshToken string) (OAuthTokenInformation, error) {
	oauthProvider, err := o.getProvider(provider)
	if err != nil {
		return OAuthTokenInformation{}, err
	}

	oauthConfig := oauth2.Config{
		ClientID:     oauthProvider.Config.ClientId,
		ClientSecret: oauthProvider.Config.ClientSecret,
		RedirectURL:  oauthProvider.Config.RedirectUrl,
		Scopes:       oauthProvider.Config.Scopes,
		Endpoint: oauth2.Endpoint{
			AuthURL:   oauthProvider.Config.AuthUrl,
			TokenURL:  oauthProvider.Config.TokenUrl,
			AuthStyle: oauthProvider.Config.AuthStyle,
		},
	}

	token, err := oauthConfig.TokenSource(context.Background(), &oauth2.Token{RefreshToken: refreshToken}).Token()
	if err != nil {
		return OAuthTokenInformation{}, err
	}

	return OAuthTokenInformation{
		AccessToken:  token.AccessToken,
		RefreshToken: token.RefreshToken,
		Expiry:       token.Expiry,
	}, nil
}
