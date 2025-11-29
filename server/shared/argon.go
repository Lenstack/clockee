package shared

import "github.com/alexedwards/argon2id"

func HashRefreshToken(token string) (string, error) {
	return argon2id.CreateHash(token, argon2id.DefaultParams)
}

func VerifyRefreshToken(token, hash string) (bool, error) {
	match, err := argon2id.ComparePasswordAndHash(token, hash)
	return match, err
}
