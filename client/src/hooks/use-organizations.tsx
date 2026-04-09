import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { createServerApi } from "@/lib/api";
import type { JSONValue } from "@/generated/client";
import { $currentOrganizationId } from "@/stores/(organization)/organization.store";
import { useNavigate } from "react-router";
import { PRIVATE_ROUTES } from "@/constants/routes";

export const useInfiniteGetOrganizations = (
  limit: number = 20,
  search: string = "",
) => {
  return useInfiniteQuery({
    queryKey: ["organizations", search],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const api = await createServerApi("private");

      const response = await api.organizations.GetOrganizations({
        page: pageParam,
        limit, // agregar search
      });

      return {
        items: response.organizations,
        nextPage:
          response.organizations.length === limit ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (lastPage) => lastPage.nextPage,
  });
};

export const useGetOrganizations = ({
  page,
  limit,
}: {
  page: number;
  limit: number;
}) => {
  return useQuery({
    queryKey: ["organizations", page, limit],
    queryFn: async () => {
      const api = await createServerApi("private");
      return api.organizations.GetOrganizations({
        page,
        limit,
      });
    },
  });
};

export const useGetOrganization = (organizationId: string) => {
  return useQuery({
    queryKey: ["organization", organizationId],
    queryFn: async () => {
      const api = await createServerApi("private");
      const response = await api.organizations.GetOrganization(organizationId);
      return response.organization;
    },
    enabled: !!organizationId,
  });
};

export const useCreateOrganization = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ name, slug }: { name: string; slug: string }) => {
      const api = await createServerApi("private");

      return api.organizations.CreateOrganization({
        name,
        slug,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
    },
  });
};

export const useUpdateOrganization = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      organizationId,
      name,
      slug,
      image,
      website,
      phone,
      address,
      timezone,
      locale,
      metadata,
      settings,
    }: {
      organizationId: string;
      name: string;
      slug: string;
      image: string;
      website: string;
      phone: string;
      address: string;
      timezone: string;
      locale: string;
      metadata: JSONValue;
      settings: JSONValue;
    }) => {
      const api = await createServerApi("private");

      return api.organizations.UpdateOrganization(organizationId, {
        name,
        slug,
        image,
        website,
        phone,
        address,
        timezone,
        locale,
        metadata,
        settings,
      });
    },

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations"],
      });
    },
  });
};

export const useSwitchOrganization = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (organizationId: string) => {
      const api = await createServerApi("private");

      return api.organizations.SwitchOrganization(organizationId);
    },
    onSuccess: (data) => {
      $currentOrganizationId.set(data.organization_id);
      queryClient.invalidateQueries({ queryKey: ["organizations"] });

      navigate(`/${data.organization_id}${PRIVATE_ROUTES.DASHBOARD}`, {
        replace: true,
      });
    },
  });
};

export const useDeleteOrganization = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (organizationId: string) => {
      const api = await createServerApi("private");

      return api.organizations.DeleteOrganization(organizationId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations"],
      });
    },
  });
};
