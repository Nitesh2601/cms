
"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSelectedSite } from "@/context/SiteContext";
import { useSocket } from "@/hooks/useSocket";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import {
  getFootfall,
  getDwell,
  getOccupancy,
  getDemographics,
} from "@/services/overview";

// Get date and time parts in a timezone.
function getZonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  return Object.fromEntries(
    parts.map((part) => [part.type, Number(part.value)])
  );
}

function getDateString(date, timeZone) {
  const parts = getZonedParts(date, timeZone);

  return [
    parts.year,
    String(parts.month).padStart(2, "0"),
    String(parts.day).padStart(2, "0"),
  ].join("-");
}

// Convert a local date/time in a timezone into UTC.
function zonedDateTimeToUtc(
  year,
  month,
  day,
  hour,
  minute,
  second,
  timeZone
) {
  const target = Date.UTC(
    year,
    month - 1,
    day,
    hour,
    minute,
    second
  );

  let guess = target;

  for (let i = 0; i < 4; i++) {
    const parts = getZonedParts(new Date(guess), timeZone);

    const representedAsUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    );

    guess += target - representedAsUtc;
  }

  return guess;
}

function getZonedMidnight(year, month, day, timeZone) {
  return zonedDateTimeToUtc(
    year,
    month,
    day,
    0,
    0,
    0,
    timeZone
  );
}

function getDateRange(dateString, timeZone) {
  const [year, month, day] = dateString.split("-").map(Number);

  return {
    fromUtc: getZonedMidnight(
      year,
      month,
      day,
      timeZone
    ),
    toUtc: getZonedMidnight(
      year,
      month,
      day + 1,
      timeZone
    ),
  };
}

function getPreviousDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);

  const previous = new Date(
    Date.UTC(year, month - 1, day - 1)
  );

  return [
    previous.getUTCFullYear(),
    String(previous.getUTCMonth() + 1).padStart(2, "0"),
    String(previous.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function getRows(data) {
  if (Array.isArray(data)) {
    return data.filter(
      (item) => item && typeof item === "object"
    );
  }

  if (!data || typeof data !== "object") return [];

  for (const value of Object.values(data)) {
    if (Array.isArray(value)) {
      const rows = value.filter(
        (item) => item && typeof item === "object"
      );

      if (rows.length) return rows;
    }
  }

  for (const value of Object.values(data)) {
    const rows = getRows(value);
    if (rows.length) return rows;
  }

  return [];
}

function findKey(object, candidates) {
  return Object.keys(object || {}).find((key) =>
    candidates.includes(
      key.toLowerCase().replace(/[^a-z0-9]/g, "")
    )
  );
}

function toChartLabel(value, index, timeZone) {
  if (value === undefined || value === null) {
    return `Hour ${index + 1}`;
  }

  if (typeof value === "number" || /^\d{10,13}$/.test(String(value))) {
    const timestamp = Number(value);

    return new Date(
      String(value).length === 10
        ? timestamp * 1000
        : timestamp
    ).toLocaleTimeString("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  const text = String(value);

  // Handles local strings such as "16/12/2026 14:00:00".
  const match = text.match(/(\d{2}:\d{2})(?::\d{2})?$/);

  return match ? match[1] : text;
}

function normalizeOccupancy(data, timeZone) {
  const rows = getRows(data);

  return rows
    .map((row, index) => {
      const timeKey = findKey(row, [
        "hour",
        "utc",
        "timestamp",
        "time",
        "bucket",
        "label",
        "date",
        "local",
      ]);

      const valueKey = findKey(row, [
        "occupancy",
        "avg",
        "count",
        "totaloccupancy",
        "people",
        "value",
      ]);

      const utcKey = findKey(row, [
        "utc",
        "timestamp",
      ]);

      const value = Number(
        valueKey ? row[valueKey] : NaN
      );

      return {
        utc: utcKey ? Number(row[utcKey]) : null,
        hour: toChartLabel(
          timeKey ? row[timeKey] : null,
          index,
          timeZone
        ),
        occupancy: value,
      };
    })
    .filter((row) => Number.isFinite(row.occupancy));
}

function normalizeDemographics(data, timeZone) {
  const rows = getRows(data);

  return rows.map((row, index) => {
    const timeKey = findKey(row, [
      "hour",
      "utc",
      "timestamp",
      "time",
      "bucket",
      "label",
      "date",
      "local",
    ]);

    const maleKey = findKey(row, [
      "male",
      "males",
      "malecount",
      "malecounts",
    ]);

    const femaleKey = findKey(row, [
      "female",
      "females",
      "femalecount",
      "femalecounts",
    ]);

    const utcKey = findKey(row, [
      "utc",
      "timestamp",
    ]);

    return {
      utc: utcKey ? Number(row[utcKey]) : null,
      hour: toChartLabel(
        timeKey ? row[timeKey] : null,
        index,
        timeZone
      ),
      male: Number(maleKey ? row[maleKey] : 0),
      female: Number(femaleKey ? row[femaleKey] : 0),
    };
  });
}

function getComparison(current, previous) {
  if (
    current == null ||
    previous == null ||
    !Number.isFinite(Number(current)) ||
    !Number.isFinite(Number(previous)) ||
    Number(previous) === 0
  ) {
    return null;
  }

  const percentage =
    ((Number(current) - Number(previous)) /
      Number(previous)) *
    100;

  const rounded = Math.round(Math.abs(percentage));

  if (rounded === 0) {
    return "Same as yesterday";
  }

  return percentage > 0
    ? `${rounded}% more than yesterday`
    : `${rounded}% less than yesterday`;
}

function getPreviousOccupancy(data, targetUtc) {
  if (!data.length) return null;

  const validRows = data.filter(
    (row) =>
      row.utc != null &&
      Number.isFinite(row.utc) &&
      row.utc <= targetUtc
  );

  if (validRows.length) {
    return validRows[validRows.length - 1].occupancy;
  }

  // Fallback if the API does not provide usable UTC timestamps.
  return data[data.length - 1].occupancy;
}

function StatCard({ title, value, subtitle, icon }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-500">
          {title}
        </p>

        <span className="text-xl text-gray-400">
          {icon}
        </span>
      </div>

      <p className="mt-3 text-3xl font-semibold tracking-tight text-gray-900">
        {value}
      </p>

      <p className="mt-2 text-xs text-gray-500">
        {subtitle}
      </p>
    </div>
  );
}

function ChartCard({ title, subtitle, children }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-5">
        <h2 className="text-base font-semibold text-gray-900">
          {title}
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          {subtitle}
        </p>
      </div>

      {children}
    </section>
  );
}

function ChartMessage({ children }) {
  return (
    <div className="flex h-72 items-center justify-center rounded-lg bg-gray-50 text-sm text-gray-500">
      {children}
    </div>
  );
}

export default function Overview() {
  const {
    selectedSiteId,
    selectedSite,
    selectedDate: contextSelectedDate,
  } = useSelectedSite();

  const timezone = selectedSite?.timezone || "Asia/Kolkata";

  const {
    liveOccupancy,
    liveOccupancyHistory,
    liveDemographicsHistory,
  } = useSocket(selectedSiteId, timezone);
  
  // Update the current time periodically
  const [now, setNow] = useState(() => Date.now());
  
  // Use today's date until the shared date is initialized.
  const selectedDate =
    contextSelectedDate || getDateString(new Date(now), timezone);

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const today = getDateString(new Date(now), timezone);

  const isToday = selectedDate === today;

  const selectedRange = useMemo(
    () => getDateRange(selectedDate, timezone),
    [selectedDate, timezone]
  );

  const previousDate = useMemo(
    () => getPreviousDate(selectedDate),
    [selectedDate]
  );

  const previousFullRange = useMemo(
    () => getDateRange(previousDate, timezone),
    [previousDate, timezone]
  );

  // For today, compare data up to the current local time
  // against yesterday up to the same local time.
  const currentPayload = useMemo(() => {
    if (!isToday) {
      return {
        siteId: selectedSiteId,
        ...selectedRange,
      };
    }

    return {
      siteId: selectedSiteId,
      fromUtc: selectedRange.fromUtc,
      toUtc: Math.min(now, selectedRange.toUtc),
    };
  }, [
    selectedSiteId,
    selectedRange,
    isToday,
    now,
  ]);

  const previousPayload = useMemo(() => {
    const parts = getZonedParts(new Date(now), timezone);

    const previousToUtc = zonedDateTimeToUtc(
      Number(previousDate.split("-")[0]),
      Number(previousDate.split("-")[1]),
      Number(previousDate.split("-")[2]),
      parts.hour,
      parts.minute,
      parts.second,
      timezone
    );

    return {
      siteId: selectedSiteId,
      fromUtc: previousFullRange.fromUtc,
      toUtc: Math.min(
        previousToUtc,
        previousFullRange.toUtc
      ),
    };
  }, [
    selectedSiteId,
    previousDate,
    previousFullRange,
    timezone,
    now,
  ]);

  // Today's footfall and dwell use data up to now.
  // Past dates use the complete selected day.
  const footfallQuery = useQuery({
    queryKey: ["footfall", selectedSiteId, selectedDate],
    queryFn: () => getFootfall(currentPayload),
    enabled: Boolean(selectedSiteId && selectedDate),
    staleTime: 30000,
    refetchInterval: isToday ? 30000 : false,
  });

  const dwellQuery = useQuery({
    queryKey: ["dwell", selectedSiteId, selectedDate],
    queryFn: () => getDwell(currentPayload),
    enabled: Boolean(selectedSiteId && selectedDate),
    staleTime: 30000,
    refetchInterval: isToday ? 30000 : false,
  });

  // Yesterday's comparison data is only required for today.
  const previousFootfallQuery = useQuery({
    queryKey: ["footfall", previousPayload],
    queryFn: () => getFootfall(previousPayload),
    enabled: Boolean(selectedSiteId && isToday),
    staleTime: 5 * 60 * 1000,
  });

  const previousDwellQuery = useQuery({
    queryKey: ["dwell", previousPayload],
    queryFn: () => getDwell(previousPayload),
    enabled: Boolean(selectedSiteId && isToday),
    staleTime: 5 * 60 * 1000,
  });

  // Historical charts are fetched only for past dates.
  const occupancyQuery = useQuery({
    queryKey: ["occupancy", selectedSiteId, selectedDate],
    queryFn: () =>
      getOccupancy({
        siteId: selectedSiteId,
        ...selectedRange,
      }),
    enabled: Boolean(selectedSiteId && selectedDate && !isToday),
    staleTime: 30000,
  });

  const demographicsQuery = useQuery({
    queryKey: ["demographics", selectedSiteId, selectedDate],
    queryFn: () =>
      getDemographics({
        siteId: selectedSiteId,
        ...selectedRange,
      }),
    enabled: Boolean(selectedSiteId && selectedDate && !isToday),
    staleTime: 30000,
  });

  // Yesterday's occupancy is used only for today's comparison.
  const previousOccupancyQuery = useQuery({
    queryKey: ["occupancy", selectedSiteId, previousDate],
    queryFn: () =>
      getOccupancy({
        siteId: selectedSiteId,
        ...previousFullRange,
      }),
    enabled: Boolean(selectedSiteId && isToday),
    staleTime: 5 * 60 * 1000,
  });

  const historicalOccupancyData = useMemo(
    () => normalizeOccupancy(occupancyQuery.data, timezone),
    [occupancyQuery.data, timezone]
  );

  const historicalDemographicsData = useMemo(
    () => normalizeDemographics(demographicsQuery.data, timezone),
    [demographicsQuery.data, timezone]
  );

  const previousOccupancyData = useMemo(
    () => normalizeOccupancy(previousOccupancyQuery.data, timezone),
    [previousOccupancyQuery.data, timezone]
  );

  // Use live chart data today and historical API data for past dates.
  const occupancyData = useMemo(() => {
    if (!isToday) {
      return historicalOccupancyData.filter(
        (row) =>
          row.utc == null ||
          (row.utc >= selectedRange.fromUtc &&
            row.utc < selectedRange.toUtc)
      );
    }

    return liveOccupancyHistory
      .filter(
        (row) =>
          row.utc >= selectedRange.fromUtc &&
          row.utc <= now
      )
      .map((row) => ({
        ...row,
        occupancy: row.occupancy,
      }));
  }, [
    isToday,
    historicalOccupancyData,
    liveOccupancyHistory,
    selectedRange,
    now,
  ]);

  const demographicsData = useMemo(() => {
    if (!isToday) {
      return historicalDemographicsData.filter(
        (row) =>
          row.utc == null ||
          (row.utc >= selectedRange.fromUtc &&
            row.utc < selectedRange.toUtc)
      );
    }

    return liveDemographicsHistory.filter(
      (row) =>
        row.utc >= selectedRange.fromUtc &&
        row.utc <= now
    );
  }, [
    isToday,
    historicalDemographicsData,
    liveDemographicsHistory,
    selectedRange,
    now,
  ]);

  const footfall = footfallQuery.data?.footfall;
  const avgDwell = dwellQuery.data?.avgDwellMinutes;

  const previousFootfall =
    previousFootfallQuery.data?.footfall;

  const previousDwell =
    previousDwellQuery.data?.avgDwellMinutes;

  const previousOccupancy = useMemo(
    () =>
      getPreviousOccupancy(
        previousOccupancyData,
        previousPayload.toUtc
      ),
    [previousOccupancyData, previousPayload.toUtc]
  );

  const footfallComparison = isToday
    ? getComparison(footfall, previousFootfall)
    : null;

  const dwellComparison = isToday
    ? getComparison(avgDwell, previousDwell)
    : null;

  const occupancyComparison = isToday
    ? getComparison(liveOccupancy, previousOccupancy)
    : null;

  // Latest historical occupancy for a selected past date.
  const historicalOccupancy =
    historicalOccupancyData.length > 0
      ? historicalOccupancyData[
          historicalOccupancyData.length - 2
        ].occupancy
      : null;

  const occupancyValue = isToday
    ? liveOccupancy ?? "—"
    : historicalOccupancy ?? "—";

  const dateLabel = isToday ? "today" : selectedDate;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <div className="mb-7">
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Overview
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Crowd analytics and site activity
          </p>
        </div>

        {/* KPI cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard
            title={isToday ? "Live Occupancy" : "Occupancy"}
            value={occupancyValue}
            subtitle={
              isToday
                ? occupancyComparison || "People currently inside"
                : `Recorded occupancy on ${selectedDate}`
            }
            icon="👥"
          />

          <StatCard
            title={isToday ? "Today's Footfall" : "Footfall"}
            value={
              footfallQuery.isLoading
                ? "..."
                : footfall ?? "—"
            }
            subtitle={
              isToday
                ? footfallComparison || "Total entries so far today"
                : `Total entries on ${selectedDate}`
            }
            icon="🚶"
          />

          <StatCard
            title="Average Dwell Time"
            value={
              dwellQuery.isLoading
                ? "..."
                : avgDwell != null
                  ? `${Number(avgDwell).toFixed(1)} min`
                  : "—"
            }
            subtitle={
              isToday
                ? dwellComparison || "Average time spent today"
                : `Average time spent on ${selectedDate}`
            }
            icon="⏱"
          />
        </div>

        {/* Demographics */}
        <div className="mt-7">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Demographics
          </h2>

          <ChartCard
            title="Male vs Female Visitors"
            subtitle={
              isToday
                ? "Live male and female occupancy"
                : `Hourly visitor count for ${selectedDate}`
            }
          >
            {!isToday && demographicsQuery.isLoading ? (
              <ChartMessage>
                Loading demographics...
              </ChartMessage>
            ) : demographicsData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart
                  data={demographicsData}
                  margin={{
                    top: 10,
                    right: 20,
                    left: 0,
                    bottom: 5,
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="hour" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />

                  <Line
                    type="monotone"
                    dataKey="male"
                    name="Male"
                    stroke="#3985D6"
                    strokeWidth={2.5}
                    dot={false}
                  />

                  <Line
                    type="monotone"
                    dataKey="female"
                    name="Female"
                    stroke="#E58AB4"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <ChartMessage>
                {isToday
                  ? "Waiting for live demographics updates..."
                  : "No demographics data found for this date."}
              </ChartMessage>
            )}
          </ChartCard>
        </div>

        {/* Occupancy trend */}
        <div className="mt-6">
          <ChartCard
            title="Occupancy Trends"
            subtitle={
              isToday
                ? "Live occupancy updates"
                : `Hourly occupancy for ${selectedDate}`
            }
          >
            {!isToday && occupancyQuery.isLoading ? (
              <ChartMessage>
                Loading occupancy...
              </ChartMessage>
            ) : occupancyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart
                  data={occupancyData}
                  margin={{
                    top: 10,
                    right: 20,
                    left: 0,
                    bottom: 5,
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="hour" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />

                  <Line
                    type="monotone"
                    dataKey="occupancy"
                    name="Occupancy"
                    stroke="#16A36A"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <ChartMessage>
                {isToday
                  ? "Waiting for live occupancy updates..."
                  : "No occupancy data found for this date."}
              </ChartMessage>
            )}
          </ChartCard>
        </div>

        {selectedSite && (
          <p className="mt-5 text-xs text-gray-400">
            Showing data for {selectedSite.name} · {timezone} · {dateLabel}
          </p>
        )}
      </div>
    </div>
  );
}
