package shared

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net/http"
	"net/url"
	"time"

	"encore.dev/rlog"
)

// Web Push implementation with VAPID (RFC 8291, RFC 8188, RFC 8030).
// Zero external dependencies — uses Go stdlib only.

var pushEnabled bool

var secrets struct {
	VAPIDPublicKey  string
	VAPIDPrivateKey string
	VAPIDSubject    string
}

// PushSubscription represents a W3C Push API subscription from the browser.
type PushSubscription struct {
	Endpoint string              `json:"endpoint"`
	Keys     PushSubscriptionKeys `json:"keys"`
}

type PushSubscriptionKeys struct {
	P256DH string `json:"p256dh"`
	Auth   string `json:"auth"`
}

type PushNotificationRequest struct {
	Title string
	Body  string
	Token string // JSON-encoded PushSubscription
}

type PushNotificationResponse struct {
	Success bool
	Error   string
}

type webPushCrypto struct {
	sub          PushSubscription
	vapidPub     *ecdh.PublicKey
	vapidPriv    *ecdh.PrivateKey
	vapidSubject string
}

func init() {
	pushEnabled = secrets.VAPIDPublicKey != "" && secrets.VAPIDPrivateKey != "" && secrets.VAPIDSubject != ""
	if pushEnabled {
		rlog.Info("Web Push (VAPID) configured")
	}
}

// SendPushNotification sends a web push notification using the W3C Push API.
// Token must be a JSON-encoded PushSubscription with endpoint and keys.
func SendPushNotification(ctx context.Context, req *PushNotificationRequest) (*PushNotificationResponse, error) {
	if !pushEnabled {
		return &PushNotificationResponse{Error: "VAPID keys not configured"}, nil
	}

	var sub PushSubscription
	if err := json.Unmarshal([]byte(req.Token), &sub); err != nil {
		return &PushNotificationResponse{Error: fmt.Sprintf("invalid push subscription: %v", err)}, nil
	}
	if sub.Endpoint == "" || sub.Keys.P256DH == "" || sub.Keys.Auth == "" {
		return &PushNotificationResponse{Error: "incomplete push subscription"}, nil
	}

	wp, err := newWebPush(sub)
	if err != nil {
		return &PushNotificationResponse{Error: err.Error()}, nil
	}

	payload := []byte(req.Body)
	if req.Title != "" {
		payload = []byte(req.Title + "\n" + req.Body)
	}

	if err := wp.send(ctx, payload); err != nil {
		return &PushNotificationResponse{Error: err.Error()}, nil
	}
	return &PushNotificationResponse{Success: true}, nil
}

func newWebPush(sub PushSubscription) (*webPushCrypto, error) {
	vapidPubKey, err := decodeVAPIDPublicKey(secrets.VAPIDPublicKey)
	if err != nil {
		return nil, fmt.Errorf("invalid VAPID public key: %w", err)
	}
	vapidPrivKey, err := decodeVAPIDPrivateKey(secrets.VAPIDPrivateKey)
	if err != nil {
		return nil, fmt.Errorf("invalid VAPID private key: %w", err)
	}

	return &webPushCrypto{
		sub:          sub,
		vapidPub:     vapidPubKey,
		vapidPriv:    vapidPrivKey,
		vapidSubject: secrets.VAPIDSubject,
	}, nil
}

func (wp *webPushCrypto) send(ctx context.Context, payload []byte) error {
	ephemeralKey, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		return fmt.Errorf("generate ephemeral key: %w", err)
	}

	clientPubBytes, err := base64.RawURLEncoding.DecodeString(wp.sub.Keys.P256DH)
	if err != nil {
		return fmt.Errorf("decode client public key: %w", err)
	}
	clientPub, err := ecdh.P256().NewPublicKey(clientPubBytes)
	if err != nil {
		return fmt.Errorf("parse client public key: %w", err)
	}

	authSecret, err := base64.RawURLEncoding.DecodeString(wp.sub.Keys.Auth)
	if err != nil {
		return fmt.Errorf("decode auth secret: %w", err)
	}

	sharedSecret, err := ephemeralKey.ECDH(clientPub)
	if err != nil {
		return fmt.Errorf("ECDH shared secret: %w", err)
	}

	prk, err := hkdf.Extract(sha256.New, sharedSecret, authSecret)
	if err != nil {
		return fmt.Errorf("hkdf extract: %w", err)
	}
	ephemeralPub := ephemeralKey.PublicKey()
	ephemeralPubBytes := ephemeralPub.Bytes()

	salt := make([]byte, 16)
	if _, err := io.ReadFull(rand.Reader, salt); err != nil {
		return fmt.Errorf("generate salt: %w", err)
	}

	cekInfo := createInfoString("aes128gcm", clientPubBytes, ephemeralPubBytes)
	nonceInfo := createInfoString("nonce", clientPubBytes, ephemeralPubBytes)

	cek, err := deriveKey(prk, cekInfo, 16)
	if err != nil {
		return fmt.Errorf("derive CEK: %w", err)
	}
	nonce, err := deriveKey(prk, nonceInfo, 12)
	if err != nil {
		return fmt.Errorf("derive nonce: %w", err)
	}

	block, err := aes.NewCipher(cek)
	if err != nil {
		return fmt.Errorf("create AES cipher: %w", err)
	}
	aesgcm, err := cipher.NewGCM(block)
	if err != nil {
		return fmt.Errorf("create GCM: %w", err)
	}

	plaintext := append(payload, 0x02)
	ciphertext := aesgcm.Seal(nil, nonce, plaintext, nil)

	record := &bytes.Buffer{}
	record.Write(salt)
	record.Write(binary.BigEndian.AppendUint32(nil, 4096))
	record.WriteByte(byte(len(ephemeralPubBytes)))
	record.Write(ephemeralPubBytes)
	record.Write(ciphertext)

	vapidJWT, err := createVAPIDJWT(wp.vapidPriv, wp.sub.Endpoint, wp.vapidSubject)
	if err != nil {
		return fmt.Errorf("create VAPID JWT: %w", err)
	}

	vapidPubBase64 := base64.RawURLEncoding.EncodeToString(wp.vapidPub.Bytes())

	// VAPID-authenticated POST to push service endpoint
	httpReq, err := http.NewRequestWithContext(ctx, "POST", wp.sub.Endpoint, record)
	if err != nil {
		return fmt.Errorf("create request: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/octet-stream")
	httpReq.Header.Set("TTL", "86400") // 24 hours
	httpReq.Header.Set("Content-Encoding", "aes128gcm")
	httpReq.Header.Set("Authorization", "vapid t="+vapidJWT+", k="+vapidPubBase64)

	httpResp, err := http.DefaultClient.Do(httpReq)
	if err != nil {
		return fmt.Errorf("push request: %w", err)
	}
	defer httpResp.Body.Close()

	// HTTP 201 = success, 204 = no content (also success for some push services)
	if httpResp.StatusCode != http.StatusCreated && httpResp.StatusCode != http.StatusNoContent {
		body, _ := io.ReadAll(httpResp.Body)
		return fmt.Errorf("push service returned HTTP %d: %s", httpResp.StatusCode, string(body))
	}

	return nil
}

func deriveKey(prk []byte, info string, length int) ([]byte, error) {
	return hkdf.Expand(sha256.New, prk, info, length)
}

func createInfoString(encoding string, recipientPub, senderPub []byte) string {
	info := &bytes.Buffer{}
	info.WriteString("Content-Encoding: ")
	info.WriteString(encoding)
	info.WriteByte(0)
	info.WriteString("P-256")
	info.WriteByte(0)

	recipientLen := make([]byte, 2)
	binary.BigEndian.PutUint16(recipientLen, uint16(len(recipientPub)))
	info.Write(recipientLen)
	info.Write(recipientPub)

	senderLen := make([]byte, 2)
	binary.BigEndian.PutUint16(senderLen, uint16(len(senderPub)))
	info.Write(senderLen)
	info.Write(senderPub)

	return info.String()
}

// createVAPIDJWT creates a signed JWT for VAPID authentication (RFC 8292).
func createVAPIDJWT(privateKey *ecdh.PrivateKey, endpoint, subject string) (string, error) {
	pushURL, err := url.Parse(endpoint)
	if err != nil {
		return "", fmt.Errorf("parse endpoint: %w", err)
	}
	audience := pushURL.Scheme + "://" + pushURL.Host

	header := `{"typ":"JWT","alg":"ES256"}`
	payloadMap := map[string]any{
		"aud": audience,
		"exp": time.Now().Add(24 * time.Hour).Unix(),
		"sub": subject,
	}
	payloadBytes, _ := json.Marshal(payloadMap)

	headerB64 := base64.RawURLEncoding.EncodeToString([]byte(header))
	payloadB64 := base64.RawURLEncoding.EncodeToString(payloadBytes)

	signingInput := headerB64 + "." + payloadB64
	digest := sha256.Sum256([]byte(signingInput))

	ecdsaPriv, err := ecdhToECDSAPrivate(privateKey)
	if err != nil {
		return "", fmt.Errorf("convert to ecdsa: %w", err)
	}

	r, s, err := ecdsa.Sign(rand.Reader, ecdsaPriv, digest[:])
	if err != nil {
		return "", fmt.Errorf("sign JWT: %w", err)
	}

	sig := make([]byte, 64)
	r.FillBytes(sig[:32])
	s.FillBytes(sig[32:])

	sigB64 := base64.RawURLEncoding.EncodeToString(sig)

	return signingInput + "." + sigB64, nil
}

// ecdhToECDSAPrivate converts an ecdh.PrivateKey (P-256) to an ecdsa.PrivateKey.
func ecdhToECDSAPrivate(ecdhKey *ecdh.PrivateKey) (*ecdsa.PrivateKey, error) {
	curve := elliptic.P256()
	privBytes := ecdhKey.Bytes()
	pubBytes := ecdhKey.PublicKey().Bytes()

	x, y := elliptic.Unmarshal(curve, pubBytes)
	if x == nil {
		return nil, errors.New("unmarshal public key")
	}

	k := new(big.Int).SetBytes(privBytes)
	return &ecdsa.PrivateKey{
		PublicKey: ecdsa.PublicKey{
			Curve: curve,
			X:     x,
			Y:     y,
		},
		D: k,
	}, nil
}

// decodeVAPIDPublicKey decodes a base64url-encoded VAPID public key.
func decodeVAPIDPublicKey(encoded string) (*ecdh.PublicKey, error) {
	raw, err := base64.RawURLEncoding.DecodeString(encoded)
	if err != nil {
		return nil, err
	}
	if len(raw) != 65 && len(raw) != 64 {
		// Try raw uncompressed (65 bytes includes 0x04 prefix)
		return nil, fmt.Errorf("invalid public key length: %d", len(raw))
	}
	if len(raw) == 64 {
		// Raw coordinates without 0x04 prefix — add it
		raw = append([]byte{0x04}, raw...)
	}
	return ecdh.P256().NewPublicKey(raw)
}

// decodeVAPIDPrivateKey decodes a base64url-encoded VAPID private key.
func decodeVAPIDPrivateKey(encoded string) (*ecdh.PrivateKey, error) {
	raw, err := base64.RawURLEncoding.DecodeString(encoded)
	if err != nil {
		return nil, err
	}
	return ecdh.P256().NewPrivateKey(raw)
}

// GenerateVAPIDKeys generates a new VAPID key pair (useful for setup).
func GenerateVAPIDKeys() (publicKey, privateKey string, err error) {
	priv, err := ecdh.P256().GenerateKey(rand.Reader)
	if err != nil {
		return "", "", err
	}
	pub := priv.PublicKey()

	pubB64 := base64.RawURLEncoding.EncodeToString(pub.Bytes())
	privB64 := base64.RawURLEncoding.EncodeToString(priv.Bytes())

	return pubB64, privB64, nil
}

// GetVAPIDPublicKey returns the base64url-encoded VAPID public key for clients to subscribe.
func GetVAPIDPublicKey() string {
	if !pushEnabled {
		return ""
	}
	return secrets.VAPIDPublicKey
}
