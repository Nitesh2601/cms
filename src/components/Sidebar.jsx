
"use client";

import {
  House,
  LogOut,
  Users,
} from "lucide-react";

export default function Sidebar({
  activePage,
  setActivePage,
  mobileMenuOpen,
  setMobileMenuOpen,
  onLogout,
}) {
  const navigation = [
    { name: "Overview", id: "overview", icon: House },
    { name: "Crowd Entries", id: "entries", icon: Users },
  ];

  return (
    <>
      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <button
          aria-label="Close menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[195px] flex-col bg-[#173F3D] text-white transition-transform lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Logo */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
          <span className="text-xl font-bold">
            ◉ kloudspot
          </span>

          <button
            onClick={() => setMobileMenuOpen(false)}
            className="text-xl lg:hidden"
            aria-label="Close sidebar"
          >
            ×
          </button>
        </div>

        {/* Navigation */}
        <nav className="mt-6 flex-1 space-y-2 px-3">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;

            return (
              <button
                key={item.id}
                onClick={() => {
                  setActivePage(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-md px-3 py-3 text-left text-sm transition ${
                  active
                    ? "bg-[#718985] text-white"
                    : "text-gray-300 hover:bg-white/10"
                }`}
              >
                <Icon size={18} />
                {item.name}
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <button
          onClick={onLogout}
          className="flex items-center gap-3 border-t border-white/10 px-6 py-5 text-sm text-gray-300 hover:bg-white/10"
        >
          <LogOut size={18} />
          Logout
        </button>
      </aside>
    </>
  );
}
