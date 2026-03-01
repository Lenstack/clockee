import { AppLogo } from "@/components/app-logo";
import { type entities } from "@/generated/client";
import { createServerApi } from "@/lib/api";
import { Link } from "react-router";

export const OrgsList = ({ orgs }: { orgs: entities.Organization[] }) => {
  const handleSwitchOrganization = async (organizationId: string) => {
    const api = await createServerApi("private");

    try {
      const response = await api.authentication.SwitchOrganization({
        organization_id: organizationId,
      });
      return response;
    } catch (error) {
      console.error("Error switching organization:", error);
      return null;
    }
  };

  return (
    <>
      {orgs.map((org) => (
        <div
          key={org.Id}
          className="flex flex-col gap-4 md:not-nth-[3n]:border-r border-b"
        >
          <AppLogo
            src={
              org.Image
                ? org.Image
                : "https://html.tailus.io/blocks/customers/column.svg"
            }
            alt=""
          />
          <h3 className="text-sm font-medium">{org.Name}</h3>
          <p className="text-sm">{org.Slug}</p>
          <div className="flex justify-between gap-2">
            <Link
              className="text-sm hover:underline"
              to={`/${org.Slug}/dashboard`}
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
