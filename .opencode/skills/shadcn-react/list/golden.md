---
name: shadcn-react-list
summary: "Three-state list pattern — loading, error, data — with infinite scroll and search."
token_hint: full
---

# Golden Template — React List (Three-State + Infinite Scroll)

## Three-State List Pattern

```typescript
import { useInfiniteGetServices } from "@/hooks/use-services";
import { useSearchParam } from "@/hooks/use-search-param";
import { Spinner } from "@/components/ui/spinner";
import { Empty } from "@/components/ui/empty";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemTitle,
  ItemDescription,
  ItemActions,
  ItemContent,
} from "@/components/ui/item";

export function ServicesList() {
  // Debounced search param
  const [search, setSearch] = useSearchParam("search", "");

  // Infinite query
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    error,
  } = useInfiniteGetServices(search);

  // Flatten pages
  const items = data?.pages.flatMap((page) => page.items) ?? [];

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <Empty
        title="Failed to load services"
        description={error.message}
        action={
          <Button onClick={() => window.location.reload()}>Retry</Button>
        }
      />
    );
  }

  // Empty state
  if (!items.length) {
    return (
      <Empty
        title="No services found"
        description={search ? "Try a different search term" : "Create your first service to get started"}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Search */}
      <Input
        placeholder="Search services..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />

      {/* List */}
      <div className="space-y-2">
        {items.map((item) => (
          <Item key={item.id}>
            <ItemContent>
              <ItemTitle>{item.name}</ItemTitle>
              <ItemDescription>
                {item.duration} min · ${item.price / 100}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button variant="ghost" size="sm">Edit</Button>
              <Button variant="ghost" size="sm" className="text-destructive">Delete</Button>
            </ItemActions>
          </Item>
        ))}
      </div>

      {/* Load more */}
      {hasNextPage && (
        <Button
          variant="outline"
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
          className="w-full"
        >
          {isFetchingNextPage ? "Loading..." : "Load more"}
        </Button>
      )}
    </div>
  );
}
```

## Table List Pattern (with TanStack Table)

```typescript
import { useReactTable, getCoreRowModel, flexRender } from "@tanstack/react-table";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";

export function ServicesTable() {
  const { data, isLoading } = useGetServices();

  const columns = useMemo<ColumnDef<ServiceResponse>[]>(() => [
    { accessorKey: "name", header: "Name" },
    { accessorKey: "duration", header: "Duration", cell: ({ row }) => `${row.getValue("duration")} min` },
    { accessorKey: "price", header: "Price", cell: ({ row }) => `$${(row.getValue("price") as number) / 100}` },
    { accessorKey: "status", header: "Status" },
    {
      id: "actions",
      cell: ({ row }) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon">...</Button></DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Edit</DropdownMenuItem>
            <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ], []);

  const table = useReactTable({
    data: data?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (isLoading) return <Spinner />;

  return (
    <Table>
      <TableHeader>
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {headerGroup.headers.map((header) => (
              <TableHead key={header.id}>{flexRender(header.column.columnDef.header, header.getContext())}</TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow key={row.id}>
            {row.getVisibleCells().map((cell) => (
              <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
```

## List Rules

1. **Always handle three states**: loading → error → data
2. **Empty state with context**: Different message for "no results" vs "no data"
3. **Infinite scroll**: Use `useInfiniteQuery` + `fetchNextPage` + `hasNextPage`
4. **Debounced search**: Use `useSearchParam` hook (400ms debounce)
5. **Item components**: Use `Item`, `ItemTitle`, `ItemDescription`, `ItemActions` for consistency
6. **Price display**: Always divide by 100 (stored in cents)
7. **Skeleton loading**: Use `Skeleton` component for perceived performance
