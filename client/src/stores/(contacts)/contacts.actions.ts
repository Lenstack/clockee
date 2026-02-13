import { createServerApi } from "@/lib/api";
import {
  $contacts,
  $contactSelected,
  $contactsError,
  $contactsLoading,
  $contactSearchQuery,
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

export const createContact = async (
  name: string,
  email: string,
  phone: string,
  address: string,
) => {
  $contactsLoading.set(true);
  $contactsError.set(null);

  try {
    const api = await createServerApi("private");

    const contactResponse = await api.scheduling.CreateCustomer({
      name,
      email,
      phone,
      address,
    });

    $contacts.set([...$contacts.get(), contactResponse.customer]);
  } catch (error) {
    $contactsError.set("Failed to create contact");
  } finally {
    $contactsLoading.set(false);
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
