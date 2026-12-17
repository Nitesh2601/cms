
"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { CalendarDays } from "lucide-react";

import { getSites } from "@/services/overview";
import { SiteContext } from "@/context/SiteContext";

import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";
import Overview from "@/components/Overview";
import CrowdEntries from "@/components/CrowdEntries";

// Get today's date in the selected site's timezone.
function getTodayInTimezone(timeZone = "Asia/Kolkata") {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

export default function DashboardLayout() {
  const router = useRouter();

  const [activePage, setActivePage] = useState("overview");
  const [selectedSiteId, setSelectedSiteId] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const {
    data: sitesData = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["sites"],
    queryFn: getSites,
    staleTime: 5 * 60 * 1000,
  });

  const sites = Array.isArray(sitesData)
    ? sitesData
    : sitesData?.sites || [];

  // Select the first site after the API response.
  useEffect(() => {
    if (!selectedSiteId && sites.length > 0) {
      setSelectedSiteId(sites[0].siteId);
    }
  }, [sites, selectedSiteId]);

  const selectedSite = sites.find(
    (site) => site.siteId === selectedSiteId
  );

  const timezone = selectedSite?.timezone || "Asia/Kolkata";

  // Initialize the shared date once.
  // Switching sites will not reset the selected date.
  useEffect(() => {
    if (selectedSite && !selectedDate) {
      setSelectedDate(getTodayInTimezone(timezone));
    }
  }, [selectedSite, selectedDate, timezone]);

  

  const maxDate = getTodayInTimezone(timezone);

  const handleLogout = () => {
    sessionStorage.removeItem("authToken");
    router.push("/");
  };

  const contextValue = {
    sites,
    selectedSiteId,
    setSelectedSiteId,
    selectedSite,
    isSitesLoading: isLoading,
    isSitesError: isError,
    selectedDate,
    setSelectedDate,
  };

  return (
    <SiteContext.Provider value={contextValue}>
      <div className="min-h-screen bg-[#F5F6F8]">
        <Sidebar
          activePage={activePage}
          setActivePage={setActivePage}
          mobileMenuOpen={mobileMenuOpen}
          setMobileMenuOpen={setMobileMenuOpen}
          onLogout={handleLogout}
        />

        <div className="min-h-screen lg:ml-[195px]">
          <Navbar
            onMenuClick={() =>
              setMobileMenuOpen(!mobileMenuOpen)
            }
          />

          {/* Centralized date picker */}
          <div className="flex items-center justify-end border-b border-gray-200 bg-white px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 shadow-sm">
              <CalendarDays
                size={17}
                className="text-gray-500"
              />

              <input
                type="date"
                value={selectedDate || maxDate}
                max={maxDate}
                onChange={(event) =>
                  setSelectedDate(event.target.value)
                }
                className="cursor-pointer bg-transparent text-sm text-gray-700 outline-none"
                aria-label="Select dashboard date"
              />
            </div>
          </div>

          <main className="p-4 sm:p-6">
            {activePage === "overview" && <Overview />}

            {activePage === "entries" && <CrowdEntries />}
          </main>
        </div>
      </div>
    </SiteContext.Provider>
  );
}
