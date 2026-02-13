import { computed } from "nanostores";
import {
  $contacts,
  $contactSelected,
  $contactSearchQuery,
} from "@/stores/(contacts)/contacts.store";

export const $filteredContacts = computed(
  [$contacts, $contactSearchQuery],
  (contacts, query) => {
    if (!query.trim()) return contacts;

    const q = query.toLowerCase();

    return contacts.filter(
      (contact) =>
        contact.Phone?.toLowerCase().includes(q) ||
        contact.Email?.toLowerCase().includes(q) ||
        contact.Id?.toLowerCase().includes(q),
    );
  },
);

export const $selectedContact = computed(
  [$contacts, $contactSelected],
  (contacts, selected) => {
    if (!selected) return null;

    return contacts.find((c) => c.Id === selected.Id) ?? null;
  },
);
