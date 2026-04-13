package shared

import (
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/lestrrat-go/jwx/v2/jwa"
	"github.com/lestrrat-go/jwx/v2/jwk"
	"github.com/lestrrat-go/jwx/v2/jws"
	"github.com/lestrrat-go/jwx/v2/jwt"
)

const (
	JWTAccessTTL  = 10 * time.Minute    // Access token expires in 10 minutes
	JWTRefreshTTL = 14 * 24 * time.Hour // Refresh token expires in 14 days
	JWTAccess     = "access_token"
	JWTRefresh    = "refresh_token"
)

// RevocationChecker checks if a token (via jti) has been revoked.
type IJWTRevocationChecker interface {
	IsRevoked(jti string) bool
}

// IJWTClient defines operations for signed JWTs (JWS).
type IJWTClient interface {
	GenerateJWT(sub string, tokenType string, customClaims map[string]any) (string, error)
	ValidateJWT(token string, expectedType string) (jwt.Token, error)
}

// JWTClientOption configures the JWTClient.
type JWTClientOption func(*JWTClient)

// JWTClient handles signed JWT issuance and validation.
type JWTClient struct {
	issuer            string
	audience          string
	signingPrivKey    jwk.Key
	signingPubKey     jwk.Key
	signingKid        string
	signingAlg        jwa.SignatureAlgorithm
	revocationChecker IJWTRevocationChecker
	clockSkew         time.Duration
	accessTTL         time.Duration
	refreshTTL        time.Duration
}

// NewJWTClient creates a new JWTClient with sensible defaults.
func NewJWTClient(options ...JWTClientOption) *JWTClient {
	client := &JWTClient{
		signingAlg: jwa.ES256,       // Default: ECDSA P-256 (recommended)
		clockSkew:  5 * time.Second, // Generous but safe
		accessTTL:  JWTAccessTTL,    // Short-lived access tokens
		refreshTTL: JWTRefreshTTL,   // Refresh up to 14 days
	}

	for _, opt := range options {
		opt(client)
	}

	return client
}

// Functional options

func JWTWithIssuer(iss string) JWTClientOption {
	return func(c *JWTClient) { c.issuer = iss }
}

func JWTWithAudience(aud string) JWTClientOption {
	return func(c *JWTClient) { c.audience = aud }
}

func JWTWithSigningKid(kid string) JWTClientOption {
	return func(c *JWTClient) { c.signingKid = kid }
}

func JWTWithSigningAlg(alg jwa.SignatureAlgorithm) JWTClientOption {
	return func(c *JWTClient) {
		switch alg {
		case jwa.ES256, jwa.ES384, jwa.ES512, jwa.RS256, jwa.RS384, jwa.RS512, jwa.PS256, jwa.PS384, jwa.PS512:
			c.signingAlg = alg
		default:
			panic("unsupported or insecure signing algorithm")
		}
	}
}

func JWTWithClockSkew(skew time.Duration) JWTClientOption {
	return func(c *JWTClient) { c.clockSkew = skew }
}

func JWTWithAccessTTL(ttl time.Duration) JWTClientOption {
	return func(c *JWTClient) { c.accessTTL = ttl }
}

func JWTWithRefreshTTL(ttl time.Duration) JWTClientOption {
	return func(c *JWTClient) { c.refreshTTL = ttl }
}

func JWTWithRevocationChecker(rc IJWTRevocationChecker) JWTClientOption {
	return func(c *JWTClient) { c.revocationChecker = rc }
}

func JWTWithSigningPrivateKeyPEM(pem string) JWTClientOption {
	return func(c *JWTClient) {
		key, err := jwk.ParseKey([]byte(pem), jwk.WithPEM(true))
		if err != nil {
			panic("failed to parse signing private key: " + err.Error())
		}
		c.signingPrivKey = key

		pub, err := jwk.PublicKeyOf(key)
		if err != nil {
			panic("failed to derive public key: " + err.Error())
		}

		// Set standard JWK metadata
		pub.Set(jwk.KeyIDKey, c.signingKid)
		pub.Set(jwk.AlgorithmKey, c.signingAlg)
		pub.Set(jwk.KeyUsageKey, "sig")

		c.signingPubKey = pub
	}
}

// GenerateJWT creates a signed JWT (JWS) with jti and type claim.
func (c *JWTClient) GenerateJWT(sub string, tokenType string, customClaims map[string]any) (string, error) {
	var ttl time.Duration
	switch tokenType {
	case "access":
		ttl = c.accessTTL
	case "refresh":
		ttl = c.refreshTTL
	default:
		return "", errors.New("invalid token type: must be 'access' or 'refresh'")
	}

	now := time.Now()
	jti := uuid.New().String()

	tok := jwt.New()
	tok.Set(jwt.SubjectKey, sub)
	tok.Set(jwt.IssuerKey, c.issuer)
	tok.Set(jwt.AudienceKey, []string{c.audience})
	tok.Set(jwt.IssuedAtKey, now.Unix())
	tok.Set(jwt.NotBeforeKey, now.Unix())
	tok.Set(jwt.ExpirationKey, now.Add(ttl).Unix())
	tok.Set(jwt.JwtIDKey, jti)
	tok.Set("type", tokenType)

	for k, v := range customClaims {
		tok.Set(k, v)
	}

	headers := jws.NewHeaders()
	headers.Set(jwk.KeyIDKey, c.signingKid)

	signed, err := jwt.Sign(tok, jwt.WithKey(c.signingAlg, c.signingPrivKey, jws.WithProtectedHeaders(headers)))
	if err != nil {
		return "", err
	}

	return string(signed), nil
}

// ValidateJWT verifies signature, standard claims, type, and optional revocation.
func (c *JWTClient) ValidateJWT(tokenStr string, expectedType string) (jwt.Token, error) {
	// Parse and verify signature first
	verified, err := jws.Verify([]byte(tokenStr), jws.WithKey(c.signingAlg, c.signingPubKey))
	if err != nil {
		return nil, errors.New("signature verification failed: " + err.Error())
	}

	// Parse into jwt.Token and validate standard claims
	parsed, err := jwt.Parse(verified,
		jwt.WithValidate(true),
		jwt.WithVerify(false),
		jwt.WithIssuer(c.issuer),
		jwt.WithAudience(c.audience),
		jwt.WithAcceptableSkew(c.clockSkew),
		jwt.WithClock(jwt.ClockFunc(time.Now)),
	)
	if err != nil {
		return nil, err
	}

	// Check token type
	typ, ok := parsed.Get("type")
	if !ok || typ != expectedType {
		return nil, errors.New("invalid or missing token type")
	}

	// Extract and optionally check revocation via jti
	if c.revocationChecker != nil {
		jtiVal, ok := parsed.Get("jti")
		if !ok {
			return nil, errors.New("missing jti claim")
		}
		jti, ok := jtiVal.(string)
		if !ok || jti == "" {
			return nil, errors.New("invalid jti claim")
		}

		// You can customize this logic (e.g., only revoke refresh tokens)
		if c.revocationChecker.IsRevoked(jti) {
			return nil, errors.New("token has been revoked")
		}
	}

	return parsed, nil
}
