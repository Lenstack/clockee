import { ContactsPageSkeleton, ContactsPageError } from "@/skeletons";

export const ContactsPage = () => {
  const isLoading = true;
  const isError = false;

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
