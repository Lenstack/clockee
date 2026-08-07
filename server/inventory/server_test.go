package inventory

import (
	"context"
	"testing"

	"encore.app/server/shared/dto"

	"encore.dev/beta/errs"
	"encore.dev/et"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var ctx = context.Background()

// Fixed test identities: the auth subject must be a valid UUID.
const (
	testOrgA = "00000000-0000-0000-0000-000000000001"
	testOrgB = "00000000-0000-0000-0000-000000000002"
)

func TestHealthCheck(t *testing.T) {
	resp, err := HealthCheck(ctx)
	require.NoError(t, err)
	assert.NotNil(t, resp)
}

// ============================================================================
// ITEMS
// ============================================================================

func TestCreateItem_Success(t *testing.T) {
	et.OverrideAuthInfo(testOrgA, nil)

	resp, err := CreateItem(ctx, &dto.CreateInventoryItemRequest{
		OrganizationId: testOrgA,
		Sku:            "SKU-CREATE-001",
		Name:           "Alcohol 70%",
		Category:       dto.ItemCategoryConsumable,
	})
	require.NoError(t, err)
	assert.Equal(t, 201, resp.Code)
	require.NotNil(t, resp.Item)
	assert.Equal(t, testOrgA, resp.Item.OrganizationId)
	assert.Equal(t, "SKU-CREATE-001", resp.Item.Sku)
	// Defaults: requires_expiry=false, reorder_point=0
	assert.False(t, resp.Item.RequiresExpiry)
	assert.Equal(t, 0.0, resp.Item.ReorderPoint)
}

func TestCreateItem_Validation(t *testing.T) {
	et.OverrideAuthInfo(testOrgA, nil)

	// Missing name
	_, err := CreateItem(ctx, &dto.CreateInventoryItemRequest{
		OrganizationId: testOrgA,
		Sku:            "SKU-CREATE-INVALID",
		Category:       dto.ItemCategoryConsumable,
	})
	require.Error(t, err)
	assert.Equal(t, errs.InvalidArgument, errs.Code(err))

	// Bad category
	_, err = CreateItem(ctx, &dto.CreateInventoryItemRequest{
		OrganizationId: testOrgA,
		Sku:            "SKU-CREATE-INVALID-2",
		Name:           "Bad category",
		Category:       "not-a-category",
	})
	require.Error(t, err)
	assert.Equal(t, errs.InvalidArgument, errs.Code(err))
}

func TestCreateItem_DuplicateSku(t *testing.T) {
	et.OverrideAuthInfo(testOrgA, nil)

	req := &dto.CreateInventoryItemRequest{
		OrganizationId: testOrgA,
		Sku:            "SKU-DUP-001",
		Name:           "Dup sku item",
		Category:       dto.ItemCategoryInstrument,
	}
	_, err := CreateItem(ctx, req)
	require.NoError(t, err)

	_, err = CreateItem(ctx, req)
	require.Error(t, err)
	assert.Equal(t, errs.AlreadyExists, errs.Code(err))
}

func TestGetItem_NotFound(t *testing.T) {
	et.OverrideAuthInfo(testOrgA, nil)

	_, err := GetItem(ctx, "ffffffff-ffff-ffff-ffff-ffffffffffff", &dto.GetInventoryItemRequest{
		OrganizationId: testOrgA,
	})
	require.Error(t, err)
	assert.Equal(t, errs.NotFound, errs.Code(err))
}

func TestGetItem_OrgIsolation(t *testing.T) {
	et.OverrideAuthInfo(testOrgA, nil)

	created, err := CreateItem(ctx, &dto.CreateInventoryItemRequest{
		OrganizationId: testOrgA,
		Sku:            "SKU-ISOLATION-001",
		Name:           "Org isolation item",
		Category:       dto.ItemCategoryMedication,
	})
	require.NoError(t, err)

	// Same org: found.
	et.OverrideAuthInfo(testOrgA, nil)
	got, err := GetItem(ctx, created.Item.ID, &dto.GetInventoryItemRequest{OrganizationId: testOrgA})
	require.NoError(t, err)
	assert.Equal(t, created.Item.ID, got.Item.ID)

	// Cross-org: NotFound (REQ-INV-012).
	et.OverrideAuthInfo(testOrgB, nil)
	_, err = GetItem(ctx, created.Item.ID, &dto.GetInventoryItemRequest{OrganizationId: testOrgB})
	require.Error(t, err)
	assert.Equal(t, errs.NotFound, errs.Code(err))
}

func TestUpdateItem_Success(t *testing.T) {
	et.OverrideAuthInfo(testOrgA, nil)

	created, err := CreateItem(ctx, &dto.CreateInventoryItemRequest{
		OrganizationId: testOrgA,
		Sku:            "SKU-UPDATE-001",
		Name:           "Before update",
		Category:       dto.ItemCategoryBiosafety,
	})
	require.NoError(t, err)

	resp, err := UpdateItem(ctx, created.Item.ID, &dto.UpdateInventoryItemRequest{
		OrganizationId: testOrgA,
		Sku:            "SKU-UPDATE-001",
		Name:           "After update",
		Category:       dto.ItemCategoryBiosafety,
	})
	require.NoError(t, err)
	assert.Equal(t, 200, resp.Code)
	assert.Equal(t, "After update", resp.Item.Name)
}

func TestUpdateItem_NotFound(t *testing.T) {
	et.OverrideAuthInfo(testOrgA, nil)

	_, err := UpdateItem(ctx, "ffffffff-ffff-ffff-ffff-ffffffffffff", &dto.UpdateInventoryItemRequest{
		OrganizationId: testOrgA,
		Sku:            "SKU-UPDATE-MISSING",
		Name:           "Missing",
		Category:       dto.ItemCategoryConsumable,
	})
	require.Error(t, err)
	assert.Equal(t, errs.NotFound, errs.Code(err))
}

func TestDeleteItem_SoftDelete(t *testing.T) {
	et.OverrideAuthInfo(testOrgA, nil)

	created, err := CreateItem(ctx, &dto.CreateInventoryItemRequest{
		OrganizationId: testOrgA,
		Sku:            "SKU-DELETE-001",
		Name:           "To be deleted",
		Category:       dto.ItemCategoryConsumable,
	})
	require.NoError(t, err)

	del, err := DeleteItem(ctx, created.Item.ID, &dto.DeleteInventoryItemRequest{OrganizationId: testOrgA})
	require.NoError(t, err)
	assert.Equal(t, 200, del.Code)

	// Soft-deleted items are hidden from reads.
	_, err = GetItem(ctx, created.Item.ID, &dto.GetInventoryItemRequest{OrganizationId: testOrgA})
	require.Error(t, err)
	assert.Equal(t, errs.NotFound, errs.Code(err))

	// And hidden from the list.
	list, err := ListItems(ctx, &dto.ListInventoryItemsRequest{OrganizationId: testOrgA, Search: "To be deleted"})
	require.NoError(t, err)
	for _, item := range list.Items {
		assert.NotEqual(t, created.Item.ID, item.ID)
	}
}

func TestListItems_SearchFilter(t *testing.T) {
	et.OverrideAuthInfo(testOrgA, nil)

	_, err := CreateItem(ctx, &dto.CreateInventoryItemRequest{
		OrganizationId: testOrgA,
		Sku:            "SKU-LIST-001",
		Name:           "UniqueSearchTerm Gazes",
		Category:       dto.ItemCategoryInstrument,
	})
	require.NoError(t, err)

	list, err := ListItems(ctx, &dto.ListInventoryItemsRequest{
		OrganizationId: testOrgA,
		Search:         "uniquesearchterm",
	})
	require.NoError(t, err)
	assert.Equal(t, 200, list.Code)
	require.Len(t, list.Items, 1)
	assert.Equal(t, "UniqueSearchTerm Gazes", list.Items[0].Name)
	assert.Equal(t, 1, list.Pagination.TotalRows)
}
