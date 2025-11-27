package shared

import (
	"crypto/rand"
	"encoding/base64"
	"errors"
	"net/http"
	"time"

	"golang.org/x/oauth2"
)

type IOAuthClient interface {
	OAuthSignIn(provider string, wr http.ResponseWriter) (string, error)
	OAuthCallback(provider string, state string, code string, wr http.ResponseWriter, req *http.Request) (OAuthUserInformation, error)
}

type OAuthClientOption func(*OAuthClient)

type OAuthUserInformation struct {
	Id            string
	Name          string
	Email         string
	Avatar        string
	EmailVerified bool
	Provider      string
	CreatedAt     *time.Time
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

func WithStateExpiry(duration time.Duration) OAuthClientOption {
	return func(c *OAuthClient) {
		c.stateExpiry = duration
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

func (o *OAuthClient) genStateOauth() (state string, expiration time.Time) {
	expiration = time.Now().Add(1 * time.Minute) // 1 minute
	token := make([]byte, 32)
	if _, err := rand.Read(token); err != nil {
		errors.New("error generating state oauth")
	}
	state = base64.URLEncoding.EncodeToString(token)
	return state, expiration
}

func (o *OAuthClient) OAuthSignIn(provider string, wr http.ResponseWriter) (string, error) {
	oauthProvider, err := o.getProvider(provider)
	if err != nil {
		return "", err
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

	state, _ := o.genStateOauth()

	return oauthConfig.AuthCodeURL(state, oauth2.AccessTypeOnline), nil
}
