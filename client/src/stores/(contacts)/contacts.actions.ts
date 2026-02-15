import { createServerApi } from "@/lib/api";
import {
  $contacts,
  $contactSelected,
  $contactsError,
  $contactsLoading,
  $contactSearchQuery,
  $contactsPagination,
} from "@/stores/(contacts)/contacts.store";
import { createPaginationActions } from "@/stores/(pagination)/pagination.actions";

export const contactsPaginationActions =
  createPaginationActions($contactsPagination);

export const getContacts = async () => {
  $contactsLoading.set(true);
  $contactsError.set(null);

  try {
    const api = await createServerApi("private");
    const pagination = $contactsPagination.get();
    const contactsResponse = await api.scheduling.GetCustomers({
      page: pagination.page,
      limit: pagination.limit,
    });

    $contacts.set(contactsResponse.customers ?? []);
    contactsPaginationActions.setPagination({
      page: contactsResponse.pagination.page,
      totalPages: contactsResponse.pagination.total_pages,
      totalRows: contactsResponse.pagination.total_rows,
      hasNext: contactsResponse.pagination.has_next,
      hasPrev: contactsResponse.pagination.has_prev,
    });
  } catch (error) {
    $contactsError.set("Failed to load contacts");
  } finally {
    $contactsLoading.set(false);
  }
};

export const createContact = async (
  name: string,
  email: string,
  phone: string,
  address: string,
  notes: string,
) => {
  try {
    const api = await createServerApi("private");
    const response = await api.scheduling.CreateCustomer({
      name,
      email,
      phone,
      address,
      notes,
    });

    $contacts.set([...$contacts.get(), response.customer]);
    return { code: response.code, message: response.message };
  } catch (error) {
    $contactsError.set("Failed to create contact");
  }
};

export const setContactSearchQuery = (value: string) => {
  $contactSearchQuery.set(value);
};

export const clearContactSearch = () => {
  $contactSearchQuery.set("");
};

export const selectContact = (contactId: string) => {
  const contacts = $contacts.get();
  const found = contacts.find((c) => c.Id === contactId) ?? null;

  $contactSelected.set(found);
};

export const clearSelectedContact = () => {
  $contactSelected.set(null);
};
