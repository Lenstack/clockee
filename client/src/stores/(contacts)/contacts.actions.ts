import { createServerApi } from "@/lib/api";
import {
  $contacts,
  $contactSelected,
  $contactsError,
  $contactsLoading,
  $contactsSearchQuery,
} from "@/stores/(contacts)/contacts.store";

export const getContacts = async () => {
  $contactsLoading.set(true);
  $contactsError.set(null);

  try {
    const api = await createServerApi("private");

    const contactsResponse = await api.scheduling.GetCustomers({});

    $contacts.set(contactsResponse.customers ?? []);
  } catch (error) {
    $contactsError.set("Failed to load contacts");
  } finally {
    $contactsLoading.set(false);
  }
};

export const setContactsSearchQuery = (value: string) => {
  $contactsSearchQuery.set(value);
};

export const clearContactsSearch = () => {
  $contactsSearchQuery.set("");
};

export const selectContact = (contactId: string) => {
  const contacts = $contacts.get();
  const found = contacts.find((c) => c.Id === contactId) ?? null;

  $contactSelected.set(found);
};

export const clearSelectedContact = () => {
  $contactSelected.set(null);
};
