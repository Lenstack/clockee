package dto

import (
	"encoding/json"
	"testing"

	"encore.app/server/shared"
)

// === Helpers ===

type testEntity struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// === OK ===

func TestOK_SerializesCorrectly(t *testing.T) {
	entity := testEntity{ID: "abc-123", Name: "Test"}
	resp := OK(entity, "test retrieved successfully")

	data, err := json.Marshal(resp)
	if err != nil {
		t.Fatal(err)
	}

	var raw map[string]any
	if err := json.Unmarshal(data, &raw); err != nil {
		t.Fatal(err)
	}

	if raw["code"] != float64(200) {
		t.Errorf("expected code 200, got %v", raw["code"])
	}
	if raw["message"] != "test retrieved successfully" {
		t.Errorf(`expected message "test retrieved successfully", got %v`, raw["message"])
	}

	dataObj, ok := raw["data"].(map[string]any)
	if !ok {
		t.Fatal("expected data to be an object")
	}
	if dataObj["id"] != "abc-123" {
		t.Errorf("expected data.id abc-123, got %v", dataObj["id"])
	}

	// Pagination must not appear in a non-paginated response
	if _, exists := raw["pagination"]; exists {
		t.Error("unexpected pagination field in non-paginated response")
	}
}

func TestOK_HasNoRootEntityField(t *testing.T) {
	resp := OK(testEntity{ID: "x"}, "ok")
	data, _ := json.Marshal(resp)

	var raw map[string]any
	json.Unmarshal(data, &raw)

	// Ensure no entity-specific field leaks to root
	for _, key := range []string{"organization", "service", "appointment", "customer", "user"} {
		if _, exists := raw[key]; exists {
			t.Errorf("root key %q found; all entities must be under 'data'", key)
		}
	}
}

// === OKPaginated ===

func TestOKPaginated_SerializesCorrectly(t *testing.T) {
	items := []testEntity{
		{ID: "1", Name: "A"},
		{ID: "2", Name: "B"},
	}
	pageReq := shared.PageRequest{Page: 1, Limit: 20}
	resp := OKPaginated(items, pageReq, 50, "list retrieved successfully")

	data, err := json.Marshal(resp)
	if err != nil {
		t.Fatal(err)
	}

	var raw map[string]any
	if err := json.Unmarshal(data, &raw); err != nil {
		t.Fatal(err)
	}

	if raw["code"] != float64(200) {
		t.Errorf("expected code 200, got %v", raw["code"])
	}

	// data should contain the PaginatedResponse shape
	dataObj, ok := raw["data"].(map[string]any)
	if !ok {
		t.Fatal("expected data to be an object (PaginatedResponse)")
	}

	// Inner items
	innerItems, ok := dataObj["data"].([]any)
	if !ok {
		t.Fatal("expected data.data to be an array")
	}
	if len(innerItems) != 2 {
		t.Errorf("expected 2 items, got %d", len(innerItems))
	}

	// Pagination inside data
	innerPagination, ok := dataObj["pagination"].(map[string]any)
	if !ok {
		t.Fatal("expected data.pagination to be an object")
	}
	if innerPagination["total_rows"] != float64(50) {
		t.Errorf("expected total_rows 50, got %v", innerPagination["total_rows"])
	}

	// Top-level pagination must be absent (it's nested inside data)
	if _, exists := raw["pagination"]; exists {
		t.Error("unexpected top-level pagination field in paginated response")
	}
}

func TestOKPaginated_EmptyList(t *testing.T) {
	resp := OKPaginated([]testEntity{}, shared.PageRequest{Page: 1, Limit: 20}, 0, "empty list")

	data, _ := json.Marshal(resp)
	var raw map[string]any
	json.Unmarshal(data, &raw)

	dataObj := raw["data"].(map[string]any)
	innerItems := dataObj["data"].([]any)
	if len(innerItems) != 0 {
		t.Errorf("expected empty array, got %d items", len(innerItems))
	}

	innerPagination := dataObj["pagination"].(map[string]any)
	if innerPagination["total_rows"] != float64(0) {
		t.Errorf("expected total_rows 0, got %v", innerPagination["total_rows"])
	}
}

// === Created ===

func TestCreated_SerializesCorrectly(t *testing.T) {
	idResp := IDResponse{ID: "new-uuid-here"}
	resp := Created(idResp, "created successfully")

	data, err := json.Marshal(resp)
	if err != nil {
		t.Fatal(err)
	}

	var raw map[string]any
	if err := json.Unmarshal(data, &raw); err != nil {
		t.Fatal(err)
	}

	if raw["code"] != float64(201) {
		t.Errorf("expected code 201, got %v", raw["code"])
	}

	dataObj := raw["data"].(map[string]any)
	if dataObj["id"] != "new-uuid-here" {
		t.Errorf("expected data.id 'new-uuid-here', got %v", dataObj["id"])
	}
}

// === Success ===

func TestSuccess_SerializesWithNullData(t *testing.T) {
	resp := Success(200, "deleted successfully")

	data, err := json.Marshal(resp)
	if err != nil {
		t.Fatal(err)
	}

	var raw map[string]any
	if err := json.Unmarshal(data, &raw); err != nil {
		t.Fatal(err)
	}

	if raw["code"] != float64(200) {
		t.Errorf("expected code 200, got %v", raw["code"])
	}
	if raw["message"] != "deleted successfully" {
		t.Errorf(`expected message "deleted successfully", got %v`, raw["message"])
	}

	// data must be null (not omitted)
	if raw["data"] != nil {
		t.Errorf("expected data to be null, got %v", raw["data"])
	}
}
