"use client";

import { Button } from "@/components/ui/button";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";

export type DataPaginationProps = {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
};

export function pageCount(totalItems: number, pageSize: number): number {
  if (pageSize <= 0) {
    return 0;
  }
  return Math.ceil(totalItems / pageSize);
}

export function DataPagination({ page, pageSize, totalItems, onPageChange }: DataPaginationProps) {
  const totalPages = pageCount(totalItems, pageSize);
  if (totalPages <= 1) {
    return null;
  }

  const canPrev = page > 1;
  const canNext = page < totalPages;

  return (
    <Pagination className="justify-start">
      <PaginationContent className="flex-wrap">
        <PaginationItem>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canPrev}
            onClick={() => onPageChange(page - 1)}
          >
            Previous
          </Button>
        </PaginationItem>
        <PaginationItem>
          <p className="px-3 text-sm text-muted-foreground" aria-live="polite">
            Page {page} of {totalPages}
          </p>
        </PaginationItem>
        <PaginationItem>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!canNext}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
