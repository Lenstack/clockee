import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

interface CustomPaginationProps {}

export const CustomPagination = ({}: CustomPaginationProps) => {
  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious className="border" />
        </PaginationItem>
        <PaginationItem>
          <PaginationLink className="border">1</PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationNext className="border" />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
};
