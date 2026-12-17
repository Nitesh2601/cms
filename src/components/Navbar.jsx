
"use client";

import {
  Bell,
  MapPin,
  Menu,
  UserCircle,
} from "lucide-react";

import { useSelectedSite } from "@/context/SiteContext";

export default function Navbar({ onMenuClick }) {
  const {
    sites,
    selectedSiteId,
    setSelectedSiteId,
    isSitesLoading,
    isSitesError,
  } = useSelectedSite();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 sm:px-6">

      {/* Left section */}
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">

        <button
          onClick={onMenuClick}
          className="lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu size={22} />
        </button>

        <span className="whitespace-nowrap font-semibold text-gray-800">
          Crowd Solutions
        </span>

        <div className="hidden h-6 w-px bg-gray-300 sm:block" />

        {/* Site selector */}
        <div className="flex min-w-0 items-center gap-2">
          <MapPin size={17} className="shrink-0 text-gray-600" />

          <select
            value={selectedSiteId}
            onChange={(event) =>
              setSelectedSiteId(event.target.value)
            }
            disabled={isSitesLoading || isSitesError || sites.length === 0}
            className="max-w-[150px] cursor-pointer truncate bg-transparent text-sm font-medium text-gray-700 outline-none sm:max-w-[200px]"
          >
            {isSitesLoading && (
              <option value="">Loading sites...</option>
            )}

            {isSitesError && (
              <option value="">Unable to load sites</option>
            )}

            {sites.map((site) => (
              <option key={site.siteId} value={site.siteId}>
                {site.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Right section */}
      <div className="flex shrink-0 items-center gap-3 sm:gap-4">

        <div className="hidden rounded-full border p-1 sm:flex">
          <button className="rounded-full bg-[#55B7AE] px-3 py-1 text-xs text-white">
            En
          </button>

          <button className="px-3 py-1 text-xs text-gray-500">
            €
          </button>
        </div>

        <button aria-label="Notifications">
          <Bell size={20} className="text-gray-600" />
        </button>

        <UserCircle size={28} className="text-gray-500" />

      </div>
    </header>
  );
}
