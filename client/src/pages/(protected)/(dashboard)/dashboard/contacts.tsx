import { ContactsPageSkeleton, ContactsPageError } from "@/skeletons";
import { useContacts } from "@/hooks/use-contacts";

export const ContactsPage = () => {
  const { data, isLoading, isError } = useContacts();

  if (isLoading) {
    return <ContactsPageSkeleton />;
  }

  if (isError) {
    return <ContactsPageError />;
  }

  return (
    <div className="p-4 space-y-4">
      {/* Contacts content will be implemented */}
    </div>
  );
};
