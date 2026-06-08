import { ContactsPageSkeleton, ContactsPageError } from "@/skeletons";
import { useContacts } from "@/hooks/use-contacts";
import { ContactsContainer } from "@/containers/dashboard/contacts/contacts_container";

export const ContactsPage = () => {
  const { data, isLoading, isError } = useContacts();

  if (isLoading) {
    return <ContactsPageSkeleton />;
  }

  if (isError) {
    return <ContactsPageError />;
  }

  return <ContactsContainer contacts={data.customers} />;
};
