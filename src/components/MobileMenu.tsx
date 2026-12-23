"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type NavLink = { href: string; label: string };

export function isActive(href: string, pathname: string) {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

/** Menu "burger" per telefono: pulsante ☰ che apre un pannello con le voci. */
export function MobileMenu({
  links,
  userLabel,
  showPassword,
  logoutSlot,
}: {
  links: NavLink[];
  userLabel: string;
  showPassword: boolean;
  logoutSlot: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const current = links.find((l) => isActive(l.href, pathname));

  // Chiudi il menu quando si cambia pagina
  useEffect(() => setOpen(false), [pathname]);
  // Blocca lo scroll della pagina sotto il menu aperto
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? "Chiudi menu" : "Apri menu"}
        className="flex h-11 items-center gap-2 rounded-xl bg-white/15 px-3 font-semibold text-white active:bg-white/25"
      >
        <span className="text-sm">{current?.label ?? "Menu"}</span>
        <span className="relative block h-4 w-5" aria-hidden="true">
          <span className={`absolute left-0 h-0.5 w-5 rounded bg-white transition ${open ? "top-[7px] rotate-45" : "top-0"}`} />
          <span className={`absolute top-[7px] left-0 h-0.5 w-5 rounded bg-white transition ${open ? "opacity-0" : ""}`} />
          <span className={`absolute left-0 h-0.5 w-5 rounded bg-white transition ${open ? "top-[7px] -rotate-45" : "top-[14px]"}`} />
        </span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 -z-10 bg-slate-900/40" onClick={() => setOpen(false)} />
          <nav className="absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-4rem-env(safe-area-inset-top))] overflow-y-auto rounded-b-2xl bg-white p-3 text-slate-800 shadow-xl">
            <ul className="space-y-1">
              {links.map((l) => {
                const active = isActive(l.href, pathname);
                return (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className={`flex items-center justify-between rounded-xl px-4 py-3.5 text-base font-semibold ${
                        active ? "bg-brand-green text-white" : "active:bg-slate-100"
                      }`}
                    >
                      {l.label}
                      <span className={active ? "text-white/80" : "text-slate-300"}>›</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 px-2 pt-3 text-sm">
              <span className="text-slate-500">{userLabel}</span>
              <span className="flex items-center gap-2">
                {showPassword && (
                  <Link href="/cambia-password" className="btn-secondary btn-sm">
                    Password
                  </Link>
                )}
                {logoutSlot}
              </span>
            </div>
          </nav>
        </>
      )}
    </div>
  );
}
