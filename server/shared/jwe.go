package shared

import (
	"errors"
	"os"
	"time"

	"github.com/google/uuid"
	"github.com/lestrrat-go/jwx/v2/jwa"
	"github.com/lestrrat-go/jwx/v2/jwe"
	"github.com/lestrrat-go/jwx/v2/jwk"
	"github.com/lestrrat-go/jwx/v2/jws"
	"github.com/lestrrat-go/jwx/v2/jwt"
)

// RevocationChecker is an interface for checking if a token is revoked via jti.
type RevocationChecker interface {
	IsRevoked(jti string) bool
}

// IJWEClient defines the interface for JWE operations.
type IJWEClient interface {
	GenerateEncryptedJWT(sub string, tokenType string, customClaims map[string]interface{}) (string, error)
	ValidateEncryptedJWT(token string, expectedType string) (jwt.Token, error)
}

// JWEClientOption is a functional option for configuring JWEClient.
type JWEClientOption func(*JWEClient)

// JWEClient is the implementation for secure JWE-based token management.
type JWEClient struct {
	issuer            string
	audience          string
	signingPrivKey    jwk.Key
	signingPubKey     jwk.Key
	encryptionPubKey  jwk.Key
	decryptionPrivKey jwk.Key
	signingKid        string
	encryptionKid     string
	signingAlg        jwa.SignatureAlgorithm
	keyEncAlg         jwa.KeyEncryptionAlgorithm
	contentEnc        jwa.ContentEncryptionAlgorithm
	revocationChecker RevocationChecker
	clockSkew         time.Duration
	accessTTL         time.Duration
	refreshTTL        time.Duration
}

// NewJWEClient creates a new JWEClient with the provided options.
func NewJWEClient(options ...JWEClientOption) *JWEClient {
	client := &JWEClient{
		signingAlg: jwa.ES256,           // Default: ECDSA P-256 for signing
		keyEncAlg:  jwa.ECDH_ES_A256KW,  // Default: ECDH-ES with A256KW for key encryption
		contentEnc: jwa.A256GCM,         // Default: AES-256-GCM for content encryption
		clockSkew:  5 * time.Second,     // Default clock skew allowance
		accessTTL:  10 * time.Minute,    // Default access token TTL (5-15 min)
		refreshTTL: 14 * 24 * time.Hour, // Default refresh token TTL (7-30 days)
	}
	for _, option := range options {
		option(client)
	}
	return client
}

// WithIssuer sets the issuer claim.
func WithIssuer(iss string) JWEClientOption {
	return func(c *JWEClient) { c.issuer = iss }
}

// WithAudience sets the audience claim.
func WithAudience(aud string) JWEClientOption {
	return func(c *JWEClient) { c.audience = aud }
}

// WithSigningKid sets the kid for signing keys.
func WithSigningKid(kid string) JWEClientOption {
	return func(c *JWEClient) { c.signingKid = kid }
}

// WithEncryptionKid sets the kid for encryption keys.
func WithEncryptionKid(kid string) JWEClientOption {
	return func(c *JWEClient) { c.encryptionKid = kid }
}

// WithSigningAlg sets the signing algorithm (must be RS256 or ES256).
func WithSigningAlg(alg jwa.SignatureAlgorithm) JWEClientOption {
	return func(c *JWEClient) {
		if alg != jwa.RS256 && alg != jwa.ES256 {
			panic("invalid signing algorithm; must be RS256 or ES256")
		}
		c.signingAlg = alg
	}
}

// WithKeyEncAlg sets the key encryption algorithm (must be RSA-OAEP-256 or ECDH-ES+A256KW).
func WithKeyEncAlg(alg jwa.KeyEncryptionAlgorithm) JWEClientOption {
	return func(c *JWEClient) {
		if alg != jwa.RSA_OAEP_256 && alg != jwa.ECDH_ES_A256KW {
			panic("invalid key encryption algorithm; must be RSA-OAEP-256 or ECDH-ES+A256KW")
		}
		c.keyEncAlg = alg
	}
}

// WithContentEnc sets the content encryption (must be A256GCM).
func WithContentEnc(enc jwa.ContentEncryptionAlgorithm) JWEClientOption {
	return func(c *JWEClient) {
		if enc != jwa.A256GCM {
			panic("invalid content encryption; must be A256GCM")
		}
		c.contentEnc = enc
	}
}

// WithClockSkew sets the acceptable clock skew.
func WithClockSkew(skew time.Duration) JWEClientOption {
	return func(c *JWEClient) { c.clockSkew = skew }
}

// WithAccessTTL sets the access token TTL.
func WithAccessTTL(ttl time.Duration) JWEClientOption {
	return func(c *JWEClient) { c.accessTTL = ttl }
}

// WithRefreshTTL sets the refresh token TTL.
func WithRefreshTTL(ttl time.Duration) JWEClientOption {
	return func(c *JWEClient) { c.refreshTTL = ttl }
}

// WithRevocationChecker sets the revocation checker.
func WithRevocationChecker(rc RevocationChecker) JWEClientOption {
	return func(c *JWEClient) { c.revocationChecker = rc }
}

// WithSigningPrivateKeyPEM loads signing private key from PEM string (securely from env/vault in prod).
func WithSigningPrivateKeyPEM(pem string) JWEClientOption {
	return func(c *JWEClient) {
		key, err := jwk.ParseKey([]byte(pem), jwk.WithPEM(true))
		if err != nil {
			panic(err)
		}
		c.signingPrivKey = key
		pub, err := jwk.PublicKeyOf(key)
		if err != nil {
			panic(err)
		}
		pub.Set(jwk.KeyIDKey, c.signingKid)
		pub.Set(jwk.AlgorithmKey, c.signingAlg)
		pub.Set(jwk.KeyUsageKey, "sig")
		c.signingPubKey = pub
	}
}

// WithEncryptionPublicKeyPEM loads encryption public key from PEM string.
func WithEncryptionPublicKeyPEM(pem string) JWEClientOption {
	return func(c *JWEClient) {
		key, err := jwk.ParseKey([]byte(pem), jwk.WithPEM(true))
		if err != nil {
			panic(err)
		}
		key.Set(jwk.KeyIDKey, c.encryptionKid)
		key.Set(jwk.AlgorithmKey, c.keyEncAlg)
		key.Set(jwk.KeyUsageKey, "enc")
		c.encryptionPubKey = key
	}
}

// WithDecryptionPrivateKeyPEM loads decryption private key from PEM string.
func WithDecryptionPrivateKeyPEM(pem string) JWEClientOption {
	return func(c *JWEClient) {
		key, err := jwk.ParseKey([]byte(pem), jwk.WithPEM(true))
		if err != nil {
			panic(err)
		}
		c.decryptionPrivKey = key
	}
}

// WithKeysFromEnv loads keys from environment variables (example; use Vault/KMS in prod).
func WithKeysFromEnv() JWEClientOption {
	return func(c *JWEClient) {
		WithSigningPrivateKeyPEM(os.Getenv("SIGNING_PRIV_PEM"))(c)
		WithEncryptionPublicKeyPEM(os.Getenv("ENCRYPTION_PUB_PEM"))(c)
		WithDecryptionPrivateKeyPEM(os.Getenv("DECRYPTION_PRIV_PEM"))(c)
	}
}

// GenerateEncryptedJWT generates a signed-then-encrypted JWT (JWS inside JWE).
func (c *JWEClient) GenerateEncryptedJWT(sub string, tokenType string, customClaims map[string]interface{}) (string, error) {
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

	token := jwt.New()
	token.Set(jwt.IssuerKey, c.issuer)
	token.Set(jwt.AudienceKey, []string{c.audience}) // As slice for jwt lib
	token.Set(jwt.SubjectKey, sub)
	token.Set(jwt.IssuedAtKey, now.Unix())
	token.Set(jwt.NotBeforeKey, now.Unix())
	token.Set(jwt.ExpirationKey, now.Add(ttl).Unix())
	token.Set("jti", jti)
	token.Set("type", tokenType)
	for k, v := range customClaims {
		token.Set(k, v)
	}

	signHeaders := jws.NewHeaders()
	signHeaders.Set(jwk.KeyIDKey, c.signingKid)
	signed, err := jwt.Sign(token, jwt.WithKey(c.signingAlg, c.signingPrivKey, jws.WithProtectedHeaders(signHeaders)))
	if err != nil {
		return "", err
	}

	encHeaders := jwe.NewHeaders()
	encHeaders.Set(jwk.KeyIDKey, c.encryptionKid)
	encrypted, err := jwe.Encrypt(signed, jwe.WithKey(c.keyEncAlg, c.encryptionPubKey, jwe.WithProtectedHeaders(encHeaders)), jwe.WithContentEncryption(c.contentEnc))
	if err != nil {
		return "", err
	}

	return string(encrypted), nil
}

// ValidateEncryptedJWT validates and decrypts the JWE, verifies the inner JWS, checks claims, and revocation.
func (c *JWEClient) ValidateEncryptedJWT(token string, expectedType string) (jwt.Token, error) {
	// Parse to check headers without decrypting
	msg, err := jwe.Parse([]byte(token))
	if err != nil {
		return nil, errors.New("invalid JWE format")
	}
	if msg.ProtectedHeaders().Algorithm() != c.keyEncAlg {
		return nil, errors.New("rejected key encryption algorithm")
	}
	if msg.ProtectedHeaders().ContentEncryption() != c.contentEnc {
		return nil, errors.New("rejected content encryption algorithm")
	}
	if msg.ProtectedHeaders().KeyID() != c.encryptionKid {
		return nil, errors.New("invalid encryption kid")
	}

	// Decrypt
	decrypted, err := jwe.Decrypt([]byte(token), jwe.WithKey(c.keyEncAlg, c.decryptionPrivKey))
	if err != nil {
		return nil, errors.New("decryption failed")
	}

	// Verify inner JWS signature
	jwsMsg, err := jws.Parse(decrypted)
	if err != nil {
		return nil, errors.New("invalid inner JWS format")
	}
	if len(jwsMsg.Signatures()) == 0 {
		return nil, errors.New("no signatures in JWS")
	}
	sig := jwsMsg.Signatures()[0]
	if sig.ProtectedHeaders().Algorithm() != c.signingAlg {
		return nil, errors.New("rejected signing algorithm")
	}
	if sig.ProtectedHeaders().KeyID() != c.signingKid {
		return nil, errors.New("invalid signing kid")
	}
	verified, err := jws.Verify(decrypted, jws.WithKey(c.signingAlg, c.signingPubKey))
	if err != nil {
		return nil, errors.New("signature verification failed")
	}

	// Parse and validate JWT claims
	parsedToken, err := jwt.Parse(verified,
		jwt.WithValidate(true),
		jwt.WithIssuer(c.issuer),
		jwt.WithAudience(c.audience),
		jwt.WithAcceptableSkew(c.clockSkew),
		jwt.WithClock(jwt.ClockFunc(time.Now)),
	)
	if err != nil {
		return nil, err
	}

	// Check token type
	typ, ok := parsedToken.Get("type")
	if !ok || typ != expectedType {
		return nil, errors.New("invalid token type")
	}

	// Revocation check (for refresh or all high-risk)
	jti, ok := parsedToken.Get("jti")
	if !ok {
		return nil, errors.New("missing jti")
	}
	jtiStr, ok := jti.(string)
	if !ok {
		return nil, errors.New("invalid jti")
	}
	if c.revocationChecker != nil && (expectedType == "refresh" /* or add condition for high-risk access */) {
		if c.revocationChecker.IsRevoked(jtiStr) {
			return nil, errors.New("token revoked")
		}
	}

	return parsedToken, nil
}
