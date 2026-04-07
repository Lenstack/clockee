package shared

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// ============================================================================
// VALIDATOR TESTS
// ============================================================================

type testStruct struct {
	Name  string `validate:"required"`
	Email string `validate:"required,email"`
	Age   int    `validate:"gte=0,lte=130"`
}

func TestValidateStruct_Valid(t *testing.T) {
	s := &testStruct{
		Name:  "John",
		Email: "john@example.com",
		Age:   25,
	}
	assert.NoError(t, ValidateStruct(s))
}

func TestValidateStruct_MissingRequired(t *testing.T) {
	s := &testStruct{
		Email: "john@example.com",
	}
	err := ValidateStruct(s)
	require.Error(t, err)
	assert.Contains(t, err.Error(), "Name")
}

func TestValidateStruct_InvalidEmail(t *testing.T) {
	s := &testStruct{
		Name:  "John",
		Email: "not-an-email",
	}
	assert.Error(t, ValidateStruct(s))
}

func TestValidateStruct_AgeOutOfRange(t *testing.T) {
	tests := []struct {
		name string
		age  int
	}{
		{"negative", -1},
		{"too old", 131},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			s := &testStruct{
				Name:  "John",
				Email: "john@example.com",
				Age:   tt.age,
			}
			assert.Error(t, ValidateStruct(s))
		})
	}
}

func TestValidateStruct_NilPointer(t *testing.T) {
	assert.Error(t, ValidateStruct(nil))
}

// ============================================================================
// PAGINATION TESTS
// ============================================================================

func TestPageRequest_Normalize_Defaults(t *testing.T) {
	p := &PageRequest{}
	p.Normalize()

	assert.Equal(t, 1, p.Page)
	assert.Equal(t, 20, p.Limit)
}

func TestPageRequest_Normalize_NegativePage(t *testing.T) {
	p := &PageRequest{Page: -1, Limit: 10}
	p.Normalize()

	assert.Equal(t, 1, p.Page)
	assert.Equal(t, 10, p.Limit)
}

func TestPageRequest_Normalize_ZeroPage(t *testing.T) {
	p := &PageRequest{Page: 0, Limit: 10}
	p.Normalize()

	assert.Equal(t, 1, p.Page)
}

func TestPageRequest_Normalize_LimitBelowMin(t *testing.T) {
	p := &PageRequest{Page: 1, Limit: 0}
	p.Normalize()

	assert.Equal(t, 20, p.Limit)
}

func TestPageRequest_Normalize_LimitAboveMax(t *testing.T) {
	p := &PageRequest{Page: 1, Limit: 200}
	p.Normalize()

	assert.Equal(t, 100, p.Limit)
}

func TestPageRequest_Normalize_ValidCustom(t *testing.T) {
	p := &PageRequest{Page: 3, Limit: 50}
	p.Normalize()

	assert.Equal(t, 3, p.Page)
	assert.Equal(t, 50, p.Limit)
}

func TestPageRequest_Offset(t *testing.T) {
	tests := []struct {
		name   string
		page   int
		limit  int
		offset int
	}{
		{"first page", 1, 20, 0},
		{"second page", 2, 20, 20},
		{"third page", 3, 10, 20},
		{"page 5 limit 50", 5, 50, 200},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			p := &PageRequest{Page: tt.page, Limit: tt.limit}
			assert.Equal(t, tt.offset, p.Offset())
		})
	}
}

func TestPageRequest_BuildResponse(t *testing.T) {
	p := &PageRequest{Page: 1, Limit: 10}
	p.Normalize()

	resp := p.BuildResponse(95)

	assert.Equal(t, 1, resp.Page)
	assert.Equal(t, 10, resp.Limit)
	assert.Equal(t, 95, resp.TotalRows)
	assert.Equal(t, 10, resp.TotalPages)
	assert.True(t, resp.HasNext)
	assert.False(t, resp.HasPrev)
}

func TestPageRequest_BuildResponse_LastPage(t *testing.T) {
	p := &PageRequest{Page: 10, Limit: 10}
	p.Normalize()

	resp := p.BuildResponse(95)

	assert.Equal(t, 10, resp.Page)
	assert.False(t, resp.HasNext)
	assert.True(t, resp.HasPrev)
}

func TestPageRequest_BuildResponse_Empty(t *testing.T) {
	p := &PageRequest{Page: 1, Limit: 10}
	p.Normalize()

	resp := p.BuildResponse(0)

	assert.Equal(t, 0, resp.TotalRows)
	assert.Equal(t, 0, resp.TotalPages)
	assert.False(t, resp.HasNext)
	assert.False(t, resp.HasPrev)
}

func TestPageRequest_BuildResponse_BeyondLastPage(t *testing.T) {
	p := &PageRequest{Page: 20, Limit: 10}
	p.Normalize()

	resp := p.BuildResponse(25)

	// Should clamp to last page
	assert.Equal(t, 3, resp.Page)
	assert.False(t, resp.HasNext)
	assert.True(t, resp.HasPrev)
}

func TestNewPaginatedResponse(t *testing.T) {
	data := []string{"a", "b", "c"}
	pageReq := PageRequest{Page: 1, Limit: 10}

	resp := NewPaginatedResponse(data, pageReq, 25)

	assert.Len(t, resp.Data, 3)
	assert.Equal(t, 25, resp.Pagination.TotalRows)
	assert.Equal(t, 3, resp.Pagination.TotalPages)
	assert.True(t, resp.Pagination.HasNext)
}

// ============================================================================
// POINTER UTILITIES TESTS
// ============================================================================

func TestPtrString(t *testing.T) {
	s := "hello"
	ptr := PtrString(s)

	require.NotNil(t, ptr)
	assert.Equal(t, "hello", *ptr)
}

func TestPtrTime(t *testing.T) {
	now := time.Now()
	ptr := PtrTime(now)

	require.NotNil(t, ptr)
	assert.Equal(t, now, *ptr)
}

// ============================================================================
// CODE GENERATION TESTS
// ============================================================================

func TestGenerateRandomToken(t *testing.T) {
	token, err := GenerateRandomToken(32)
	require.NoError(t, err)
	assert.NotEmpty(t, token)
}

func TestGenerateRandomToken_Uniqueness(t *testing.T) {
	tokens := make(map[string]bool)
	for i := 0; i < 100; i++ {
		token, err := GenerateRandomToken(32)
		require.NoError(t, err)
		assert.False(t, tokens[token], "duplicate token generated")
		tokens[token] = true
	}
}

func TestGenerateRandomToken_DifferentLengths(t *testing.T) {
	lengths := []int{16, 32, 64, 128}
	for _, length := range lengths {
		t.Run(string(rune(length)), func(t *testing.T) {
			token, err := GenerateRandomToken(length)
			require.NoError(t, err)
			assert.NotEmpty(t, token)
		})
	}
}

func TestGenerateHashToken_Deterministic(t *testing.T) {
	input := "my-secret-token"
	hash1 := GenerateHashToken(input)
	hash2 := GenerateHashToken(input)

	assert.Equal(t, hash1, hash2)
}

func TestGenerateHashToken_DifferentInputs(t *testing.T) {
	hash1 := GenerateHashToken("token1")
	hash2 := GenerateHashToken("token2")

	assert.NotEqual(t, hash1, hash2)
}

func TestGenerateHashToken_SHA256Length(t *testing.T) {
	hash := GenerateHashToken("any-input")
	// SHA-256 produces 64 hex characters
	assert.Len(t, hash, 64)
}

func TestGenerateRandomCode(t *testing.T) {
	tests := []struct {
		name   string
		length int
	}{
		{"4 digits", 4},
		{"6 digits", 6},
		{"8 digits", 8},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			code, err := GenerateRandomCode(tt.length)
			require.NoError(t, err)
			assert.Len(t, code, tt.length)
			// Should be all digits
			for _, c := range code {
				assert.GreaterOrEqual(t, c, rune('0'))
				assert.LessOrEqual(t, c, rune('9'))
			}
		})
	}
}

func TestGenerateRandomCode_Padding(t *testing.T) {
	// Test that small numbers are zero-padded
	for i := 0; i < 50; i++ {
		code, err := GenerateRandomCode(6)
		require.NoError(t, err)
		assert.Len(t, code, 6)
	}
}

func TestGenerateRandomCode_Uniqueness(t *testing.T) {
	codes := make(map[string]bool)
	for i := 0; i < 100; i++ {
		code, err := GenerateRandomCode(8)
		require.NoError(t, err)
		assert.False(t, codes[code], "duplicate code generated")
		codes[code] = true
	}
}

// ============================================================================
// PASSWORD HASHING TESTS
// ============================================================================

func TestHashPassword(t *testing.T) {
	password := "SecureP@ssw0rd!"
	hashed, err := HashPassword(password)

	require.NoError(t, err)
	assert.NotEmpty(t, hashed)
	assert.NotEqual(t, password, hashed)
}

func TestHashPassword_DifferentHashes(t *testing.T) {
	password := "SecureP@ssw0rd!"
	hash1, err := HashPassword(password)
	require.NoError(t, err)
	hash2, err := HashPassword(password)
	require.NoError(t, err)

	// bcrypt includes salt, so hashes should be different
	assert.NotEqual(t, hash1, hash2)
}

func TestComparePassword_Correct(t *testing.T) {
	password := "SecureP@ssw0rd!"
	hashed, err := HashPassword(password)
	require.NoError(t, err)

	assert.NoError(t, ComparePassword(hashed, password))
}

func TestComparePassword_Incorrect(t *testing.T) {
	hashed, err := HashPassword("correct-password")
	require.NoError(t, err)

	assert.Error(t, ComparePassword(hashed, "wrong-password"))
}

func TestComparePassword_EmptyPassword(t *testing.T) {
	hashed, err := HashPassword("some-password")
	require.NoError(t, err)

	assert.Error(t, ComparePassword(hashed, ""))
}

// ============================================================================
// ARGON2 TOKEN HASHING TESTS
// ============================================================================

func TestHashRefreshToken(t *testing.T) {
	token := "refresh-token-value"
	hashed, err := HashRefreshToken(token)

	require.NoError(t, err)
	assert.NotEmpty(t, hashed)
	assert.NotEqual(t, token, hashed)
}

func TestVerifyRefreshToken_Valid(t *testing.T) {
	token := "refresh-token-value"
	hashed, err := HashRefreshToken(token)
	require.NoError(t, err)

	valid, err := VerifyRefreshToken(token, hashed)
	require.NoError(t, err)
	assert.True(t, valid)
}

func TestVerifyRefreshToken_Invalid(t *testing.T) {
	hashed, err := HashRefreshToken("original-token")
	require.NoError(t, err)

	valid, err := VerifyRefreshToken("wrong-token", hashed)
	require.NoError(t, err)
	assert.False(t, valid)
}

func TestVerifyRefreshToken_EmptyToken(t *testing.T) {
	hashed, err := HashRefreshToken("some-token")
	require.NoError(t, err)

	valid, err := VerifyRefreshToken("", hashed)
	require.NoError(t, err)
	assert.False(t, valid)
}
