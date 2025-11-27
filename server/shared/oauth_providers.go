package shared

import (
	"os"

	"golang.org/x/oauth2"
)

func NewGoogleOauthProvider(clientId string, clientSecret string, redirectURL string) *OAuthProvider {
	return &OAuthProvider{
		Name: "google",
		Config: OAuthProviderConfig{
			ClientId:     clientId,
			ClientSecret: clientSecret,
			RedirectUrl:  redirectURL,
			Scopes: []string{
				"https://www.googleapis.com/auth/userinfo.email",
				"https://www.googleapis.com/auth/userinfo.profile",
			},
			AuthUrl:      "https://accounts.google.com/o/oauth2/v2/auth",
			TokenUrl:     "https://oauth2.googleapis.com/token",
			UserInfoUrl:  "https://www.googleapis.com/oauth2/v3/userinfo",
			UsePKCE:      true,
			AuthStyle:    oauth2.AuthStyleInParams,
			AllowRefresh: true,
		},
	}
}

func NewGitHubOauthProvider(clientId string, clientSecret string, redirectURL string) *OAuthProvider {
	return &OAuthProvider{
		Name: "github",
		Config: OAuthProviderConfig{
			ClientId:     clientId,
			ClientSecret: clientSecret,
			RedirectUrl:  redirectURL,
			Scopes:       []string{"user:email", "read:user"},
			AuthUrl:      "https://github.com/login/oauth/authorize",
			TokenUrl:     "https://github.com/login/oauth/access_token",
			UserInfoUrl:  "https://api.github.com/user",
			UsePKCE:      true,
			AuthStyle:    oauth2.AuthStyleInParams,
			AllowRefresh: false,
		},
	}
}

func NewFacebookOauthProvider(clientId string, clientSecret string, redirectURL string) *OAuthProvider {
	return &OAuthProvider{
		Name: "facebook",
		Config: OAuthProviderConfig{
			ClientId:     clientId,
			ClientSecret: clientSecret,
			RedirectUrl:  redirectURL,
			Scopes:       []string{"email", "public_profile"},
			AuthUrl:      "https://www.facebook.com/v18.0/dialog/oauth",
			TokenUrl:     "https://graph.facebook.com/v18.0/oauth/access_token",
			UserInfoUrl:  "https://graph.facebook.com/me?fields=id,name,email,picture",
			UsePKCE:      true,
			AuthStyle:    oauth2.AuthStyleInParams,
			AllowRefresh: true,
		},
	}
}

func NewDiscordOauthProvider(clientId string, clientSecret string, redirectURL string) *OAuthProvider {
	return &OAuthProvider{
		Name: "discord",
		Config: OAuthProviderConfig{
			ClientId:     clientId,
			ClientSecret: clientSecret,
			RedirectUrl:  redirectURL,
			Scopes:       []string{"identify", "email"},
			AuthUrl:      "https://discord.com/api/oauth2/authorize",
			TokenUrl:     "https://discord.com/api/oauth2/token",
			UserInfoUrl:  "https://discord.com/api/users/@me",
			UsePKCE:      true,
			AuthStyle:    oauth2.AuthStyleInParams,
			AllowRefresh: true,
		},
	}
}

func NewMicrosoftOauthProvider(clientId string, clientSecret string, redirectURL string) *OAuthProvider {
	return &OAuthProvider{
		Name: "microsoft",
		Config: OAuthProviderConfig{
			ClientId:     clientId,
			ClientSecret: clientSecret,
			RedirectUrl:  redirectURL,
			Scopes:       []string{"User.Read", "openid", "profile", "email"},
			AuthUrl:      "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
			TokenUrl:     "https://login.microsoftonline.com/common/oauth2/v2.0/token",
			UserInfoUrl:  "https://graph.microsoft.com/v1.0/me",
			UsePKCE:      true,
			AuthStyle:    oauth2.AuthStyleInParams,
			AllowRefresh: true,
		},
	}
}

func NewAppleOauthProvider(clientId string, clientSecret string, redirectURL string) *OAuthProvider {
	return &OAuthProvider{
		Name: "apple",
		Config: OAuthProviderConfig{
			ClientId:     clientId,
			ClientSecret: clientSecret,
			RedirectUrl:  redirectURL,
			Scopes:       []string{"name", "email"},
			AuthUrl:      "https://appleid.apple.com/auth/authorize",
			TokenUrl:     "https://appleid.apple.com/auth/token",
			UserInfoUrl:  "https://appleid.apple.com/auth/userinfo",
			UsePKCE:      true,
			AuthStyle:    oauth2.AuthStyleInParams,
			AllowRefresh: true,
		},
	}
}

func NewLinkedInOauthProvider(clientId string, clientSecret string, redirectURL string) *OAuthProvider {
	return &OAuthProvider{
		Name: "linkedin",
		Config: OAuthProviderConfig{
			ClientId:     clientId,
			ClientSecret: clientSecret,
			RedirectUrl:  redirectURL,
			Scopes:       []string{"r_liteprofile", "r_emailaddress"},
			AuthUrl:      "https://www.linkedin.com/oauth/v2/authorization",
			TokenUrl:     "https://www.linkedin.com/oauth/v2/accessToken",
			UserInfoUrl:  "https://api.linkedin.com/v2/me",
			UsePKCE:      true,
			AuthStyle:    oauth2.AuthStyleInParams,
			AllowRefresh: true,
		},
	}
}

func NewTwitterOauthProvider() *OAuthProvider {
	return &OAuthProvider{
		Name: "twitter",
		Config: OAuthProviderConfig{
			ClientId:     os.Getenv("TWITTER_CLIENT_ID"),
			ClientSecret: os.Getenv("TWITTER_CLIENT_SECRET"),
			RedirectUrl:  os.Getenv("TWITTER_REDIRECT_URL"),
			Scopes:       []string{"tweet.read", "users.read"},
			AuthUrl:      "https://twitter.com/i/oauth2/authorize",
			TokenUrl:     "https://api.twitter.com/2/oauth2/token",
			UserInfoUrl:  "https://api.twitter.com/2/users/me",
			UsePKCE:      true,
			AuthStyle:    oauth2.AuthStyleInParams,
			AllowRefresh: true,
		},
	}
}
