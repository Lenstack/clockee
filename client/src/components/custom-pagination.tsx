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

interface CustomPaginationProps {}

export const CustomPagination = ({}: CustomPaginationProps) => {
  const [searchParams, setSearchParams] = useSearchParams();

  return (
    <div className="flex items-center justify-between gap-2">
      <Select defaultValue="25">
        <SelectTrigger className="w-24">
          <SelectValue placeholder="Items per page" />
        </SelectTrigger>
        <SelectContent align="start">
          <SelectGroup>
            <SelectLabel>Items per page</SelectLabel>
            <SelectItem value="25">25</SelectItem>
            <SelectItem value="50">50</SelectItem>
            <SelectItem value="100">100</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious className="border" />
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
            <PaginationEllipsis className="border" />
          </PaginationItem>
          <PaginationItem>
            <PaginationNext className="border" />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
};
