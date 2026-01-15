"use client";
import { switchOrganizationAction } from "@/actions/auth-actions";
import { entities } from "@/generated/client";
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";

interface OrgsListProps {
  orgs: entities.Organization[];
}

export const OrgsList = ({ orgs }: OrgsListProps) => {
  const handleSwitchOrganization = async (organizationId: string) => {
    const response = await switchOrganizationAction({
      organization_id: organizationId,
    });
    if (response.code === 200) {
      toast.success("Organization switched successfully!");
    }
  };

  return (
    <>
      {orgs.map((org) => (
        <div
          key={org.Id}
          className="flex flex-col gap-4 md:not-nth-[3n]:border-r border-b"
        >
          <Image
            className="h-5 w-fit dark:invert"
            src={
              org.Image
                ? org.Image
                : "https://html.tailus.io/blocks/customers/column.svg"
            }
            alt={org.Name}
            width={120}
            height={120}
          />
          <h3 className="text-sm font-medium">{org.Name}</h3>
          <p className="text-sm">{org.Slug}</p>
          <div className="flex justify-between gap-2">
            <Link
              className="text-sm hover:underline"
              href={`/${org.Slug}/dashboard`}
              onClick={() => handleSwitchOrganization(org.Id)}
            >
              Go to Dashboard
            </Link>
          </div>
        </div>
      ))}
    </>
  );
};
