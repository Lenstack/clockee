import {
  Pagination,
  PaginationContent,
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
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CustomPaginationProps {}

export const CustomPagination = ({}: CustomPaginationProps) => {
  return (
    <div className="flex items-center justify-between gap-2">
      <Select defaultValue="25">
        <SelectTrigger className="w-24">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="start">
          <SelectGroup>
            <SelectItem value="25">25</SelectItem>
            <SelectItem value="50">50</SelectItem>
            <SelectItem value="100">100</SelectItem>
            <SelectItem value="500">500</SelectItem>
            <SelectItem value="1000">1000</SelectItem>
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
            <PaginationNext className="border" />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
};
