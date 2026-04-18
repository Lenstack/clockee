import { useQuery } from "@tanstack/react-query";

export function useReviews() {
  return useQuery({
    queryKey: ["reviews"],
    queryFn: async () => ({ reviews: [] }),
  });
}
