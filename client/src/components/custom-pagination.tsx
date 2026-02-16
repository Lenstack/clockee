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
}

export const CustomPagination = ({ totalPages = 0 }: CustomPaginationProps) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = Number(searchParams.get("page") || 1);
  const limit = Number(searchParams.get("limit") || 20);

  const handlePageChange = (newPage: number) => {
    setSearchParams({ page: newPage.toString(), limit: limit.toString() });
  };

  const handleLimitChange = (newLimit: string) => {
    setSearchParams({ page: page.toString(), limit: newLimit });
  };

  return (
    <div className="flex items-center justify-between gap-2">
      <Select defaultValue="20" onValueChange={handleLimitChange}>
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
              className="border"
              onClick={() => handlePageChange(page - 1)}
            />
          </PaginationItem>
          <PaginationItem>
            <PaginationLink className="border">1</PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationLink className="border">1</PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationLink className="border">1</PaginationLink>
          </PaginationItem>
          <PaginationItem>
            <PaginationEllipsis />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              className="border"
              isActive={page === totalPages}
              onClick={() => handlePageChange(page + 1)}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
};
