// Package dto provides standardized data transfer objects for the entire API.
//
// The APIResponse[T any] generic envelope ensures every endpoint returns a
// consistent JSON structure: {code, message, data, pagination?}. This eliminates
// ad-hoc field names (organization, services, appointments, etc.) in favor of
// a single "data" field, making frontend consumption predictable.
package dto

import "encore.app/server/shared"

// IDResponse is a minimal payload for create endpoints that only return
// the newly created resource's identifier.
type IDResponse struct {
	ID string `json:"id"`
}

// APIResponse is the standard envelope for all non-error API responses.
//
// Every successful response uses this generic struct. The type parameter T
// specifies the shape of the Data field, providing compile-time type safety
// in both Go handlers and the generated TypeScript client.
//
// Paginated endpoints include an optional Pagination field. Error responses
// are handled separately by Encore's errs.Error mechanism and do not use
// this envelope.
type APIResponse[T any] struct {
	Code    int                  `json:"code"`
	Message string               `json:"message"`
	Data    T                    `json:"data"`
	Pagination *shared.PageResponse `json:"pagination,omitempty"`
}

// OK returns a 200 response containing the given data.
//
// Usage:
//
//	return dto.OK(org, "organization retrieved successfully"), nil
func OK[T any](data T, msg string) *APIResponse[T] {
	return &APIResponse[T]{
		Code:    200,
		Message: msg,
		Data:    data,
	}
}

// OKPaginated returns a 200 response with a full paginated payload.
// The Data field uses shared.PaginatedResponse[T], which nests the item
// slice under "data" and pagination metadata under "pagination".
//
// Usage:
//
//	return dto.OKPaginated(services, pageReq, total, "services retrieved successfully"), nil
func OKPaginated[T any](data []T, pageReq shared.PageRequest, total int, msg string) *APIResponse[shared.PaginatedResponse[T]] {
	return &APIResponse[shared.PaginatedResponse[T]]{
		Code:    200,
		Message: msg,
		Data:    shared.NewPaginatedResponse(data, pageReq, total),
	}
}

// Created returns a 201 response after a resource is successfully created.
// data is typically the created entity or a struct containing the new ID.
//
// Usage:
//
//	return dto.Created(dto.IDResponse{ID: newID}, "organization created successfully"), nil
func Created[T any](data T, msg string) *APIResponse[T] {
	return &APIResponse[T]{
		Code:    201,
		Message: msg,
		Data:    data,
	}
}

// Success returns a response with only code and message, no data payload.
// Used for operations such as DELETE where no entity is returned.
//
// Usage:
//
//	return dto.Success(200, "organization deleted successfully"), nil
func Success(code int, msg string) *APIResponse[any] {
	return &APIResponse[any]{
		Code:    code,
		Message: msg,
		Data:    nil,
	}
}
