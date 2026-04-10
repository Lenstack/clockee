import { Card, CardContent } from "@/components/ui/card";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSearchParams } from "react-router";

interface CustomPaginationProps {
  totalPages?: number;
  hasNext?: boolean;
  hasPrev?: boolean;
}

export const CustomPagination = ({
  totalPages = 0,
  hasNext = false,
  hasPrev = false,
}: CustomPaginationProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Number(searchParams.get("page") ?? "1");
  const limit = Number(searchParams.get("limit") ?? "20");

  const handlePageChange = (newPage: number) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set("page", newPage.toString());
    setSearchParams(newParams);
  };

  const handleLimitChange = (newLimit: string) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set("limit", newLimit);
    newParams.set("page", "1"); // Reset to page 1 when changing limit
    setSearchParams(newParams);
  };

  const getPages = () => {
    const pages: (number | string)[] = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);

    if (start > 1) {
      pages.push(1);
      if (start > 2) pages.push("ellipsis-start");
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    if (end < totalPages) {
      if (end < totalPages - 1) pages.push("ellipsis-end");
      pages.push(totalPages);
    }

    return pages;
  };

  const pagesToRender = getPages();

  if (totalPages <= 0) {
    return null;
  }

  return (
    <Card className="shadow-none p-2">
      <CardContent className="p-0">
        <div className="flex items-center justify-between gap-2">
          <Select value={limit.toString()} onValueChange={handleLimitChange}>
            <SelectTrigger className="w-24">
              <SelectValue placeholder="Items per page" />
            </SelectTrigger>
            <SelectContent align="start">
              <SelectGroup>
                <SelectLabel>Items per page</SelectLabel>
                <SelectItem value="20">20</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
          <Pagination className="mx-0 w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  className="border cursor-pointer"
                  onClick={() => page > 1 && handlePageChange(page - 1)}
                  aria-disabled={!hasPrev}
                />
              </PaginationItem>
              {pagesToRender.map((p, index) =>
                typeof p === "string" ? (
                  <PaginationItem key={p + index}>
                    <PaginationEllipsis />
                  </PaginationItem>
                ) : (
                  <PaginationItem key={p}>
                    <PaginationLink
                      className="border cursor-pointer"
                      isActive={p === page}
                      onClick={() => handlePageChange(p)}
                    >
                      {p}
                    </PaginationLink>
                  </PaginationItem>
                ),
              )}
              <PaginationItem>
                <PaginationNext
                  className="border cursor-pointer"
                  onClick={() =>
                    page < totalPages && handlePageChange(page + 1)
                  }
                  aria-disabled={!hasNext}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </CardContent>
    </Card>
  );
};
