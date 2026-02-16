import { createServerApi } from "@/lib/api";
import {
  $contacts,
  $contactSelected,
  $contactsError,
  $contactsLoading,
  $contactSearchQuery,
  $contactPagination,
} from "@/stores/(contacts)/contacts.store";

export const getContacts = async ({
  page = 1,
  limit = 20,
}: {
  page: number;
  limit: number;
}) => {
  $contactsLoading.set(true);
  $contactsError.set(null);

  try {
    const api = await createServerApi("private");
    const contactsResponse = await api.scheduling.GetCustomers({
      page: page,
      limit: limit,
    });

    $contacts.set(contactsResponse.customers ?? []);
    $contactPagination.set(contactsResponse.pagination ?? null);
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
