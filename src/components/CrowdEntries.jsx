
"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useSelectedSite } from "@/context/SiteContext";
import { getEntryExit } from "@/services/overview";

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
} from "@/components/ui/pagination";

function getZonedDateParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);

  const values = {};

  parts.forEach((part) => {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  });

  return values;
}

function zonedMidnightToUtc(year, month, day, timeZone) {
  const target = Date.UTC(year, month - 1, day);
  let guess = target;

  for (let i = 0; i < 3; i++) {
    const parts = getZonedDateParts(
      new Date(guess),
      timeZone
    );

    const actual = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day
    );

    guess += target - actual;
  }

  return guess;
}

function getDateRange(dateString, timeZone) {
  const [year, month, day] = dateString.split("-").map(Number);

  return {
    fromUtc: zonedMidnightToUtc(
      year,
      month,
      day,
      timeZone
    ),
    toUtc: zonedMidnightToUtc(
      year,
      month,
      day + 1,
      timeZone
    ),
  };
}

function formatDwellTime(minutes) {
  if (minutes == null) return "—";

  const totalMinutes = Number(minutes);

  if (!Number.isFinite(totalMinutes)) return "—";

  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = Math.round(totalMinutes % 60);

  if (hours === 0) return `${remainingMinutes} min`;

  return `${hours}h ${remainingMinutes}m`;
}

function getVisiblePages(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from(
      { length: totalPages },
      (_, index) => index + 1
    );
  }

  if (currentPage <= 3) {
    return [1, 2, 3, "...", totalPages];
  }

  if (currentPage >= totalPages - 2) {
    return [
      1,
      "...",
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }

  return [
    1,
    "...",
    currentPage - 1,
    currentPage,
    currentPage + 1,
    "...",
    totalPages,
  ];
}

export default function CrowdEntries() {
  const {
    selectedSiteId,
    selectedSite,
    selectedDate,
  } = useSelectedSite();

  const [pageNumber, setPageNumber] = useState(1);

  const pageSize = 50;

  const timezone =
    selectedSite?.timezone || "Asia/Kolkata";

  const dateRange = useMemo(
    () =>
      selectedDate
        ? getDateRange(selectedDate, timezone)
        : null,
    [selectedDate, timezone]
  );

  // Reset pagination whenever site or date changes.
  useEffect(() => {
    setPageNumber(1);
  }, [selectedSiteId, selectedDate]);

  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
  } = useQuery({
    queryKey: [
      "entry-exit",
      selectedSiteId,
      selectedDate,
      pageNumber,
      pageSize,
    ],

    queryFn: () =>
      getEntryExit({
        siteId: selectedSiteId,
        fromUtc: dateRange.fromUtc,
        toUtc: dateRange.toUtc,
        pageSize,
        pageNumber,
      }),

    enabled: Boolean(
      selectedSiteId && selectedDate && dateRange
    ),
  });

  const records = data?.records || [];
  const totalPages = data?.totalPages || 0;
  const totalRecords = data?.totalRecords || 0;

  const visiblePages = getVisiblePages(
    pageNumber,
    totalPages
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold text-gray-800">
          Crowd Entries
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          View visitor entry and exit records for{" "}
          {selectedSite?.name || "the selected site"}.
        </p>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="font-semibold text-gray-800">
              Visitor Records
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              {totalRecords} total records
            </p>
          </div>

          {isFetching && (
            <span className="text-xs text-gray-500">
              Updating...
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left">
            <thead className="bg-gray-50">
              <tr className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                <th className="px-5 py-4">Index</th>
                <th className="px-5 py-4">Name</th>
                <th className="px-5 py-4">Sex</th>
                <th className="px-5 py-4">Entry</th>
                <th className="px-5 py-4">Exit</th>
                <th className="px-5 py-4">Dwell Time</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {isLoading || !selectedDate ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-sm text-gray-500"
                  >
                    Loading visitor records...
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-sm text-red-500"
                  >
                    {error?.response?.data?.message ||
                      "Unable to load visitor records."}
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-sm text-gray-500"
                  >
                    No visitor records found for this date.
                  </td>
                </tr>
              ) : (
                records.map((record, index) => (
                  <tr
                    key={`${record.personId}-${record.entryUtc}`}
                    className="text-sm text-gray-700 transition hover:bg-gray-50"
                  >
                    <td className="px-5 py-4 text-gray-500">
                      {(pageNumber - 1) * pageSize + index + 1}
                    </td>

                    <td className="px-5 py-4 font-medium text-gray-800">
                      {record.personName || "Unknown"}
                    </td>

                    <td className="px-5 py-4">
                      {record.gender || "—"}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      {record.entryLocal || "—"}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      {record.exitLocal || "—"}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      {formatDwellTime(record.dwellMinutes)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 0 && (
          <div className="border-t border-gray-200 px-5 py-4">
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    onClick={(event) => {
                      event.preventDefault();

                      if (pageNumber > 1 && !isFetching) {
                        setPageNumber((previous) => previous - 1);
                      }
                    }}
                    className={
                      pageNumber <= 1 || isFetching
                        ? "pointer-events-none opacity-40"
                        : ""
                    }
                  />
                </PaginationItem>

                {visiblePages.map((page, index) => (
                  <PaginationItem key={`${page}-${index}`}>
                    {page === "..." ? (
                      <PaginationEllipsis />
                    ) : (
                      <PaginationLink
                        href="#"
                        isActive={pageNumber === page}
                        onClick={(event) => {
                          event.preventDefault();

                          if (!isFetching) {
                            setPageNumber(page);
                          }
                        }}
                      >
                        {page}
                      </PaginationLink>
                    )}
                  </PaginationItem>
                ))}

                <PaginationItem>
                  <PaginationNext
                    href="#"
                    onClick={(event) => {
                      event.preventDefault();

                      if (
                        pageNumber < totalPages &&
                        !isFetching
                      ) {
                        setPageNumber((previous) => previous + 1);
                      }
                    }}
                    className={
                      pageNumber >= totalPages || isFetching
                        ? "pointer-events-none opacity-40"
                        : ""
                    }
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </div>
    </div>
  );
}
