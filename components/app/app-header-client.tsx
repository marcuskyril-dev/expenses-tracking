"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils/cn";
import { AddExpenseDialog, type AddExpenseMember } from "@/components/expenses/add-expense-dialog";
import type { Category } from "@/lib/supabase/categories";
import { logout } from "@/lib/actions/auth";

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppHeaderClient({
  initials,
  label,
  categories,
  members,
  defaultPaidByMemberId,
}: {
  initials: string;
  label: string;
  categories: Category[];
  members: AddExpenseMember[];
  defaultPaidByMemberId: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const closeTimeoutRef = useRef<number | null>(null);

  const navItems = [
    { href: "/", label: "Dashboard" },
    { href: "/reports", label: "Reports" },
  ] as const;

  function openAccountMenu() {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setAccountMenuOpen(true);
  }

  function closeAccountMenuSoon() {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
    }
    closeTimeoutRef.current = window.setTimeout(() => {
      setAccountMenuOpen(false);
      closeTimeoutRef.current = null;
    }, 120);
  }

  async function handleLogout() {
    setAccountMenuOpen(false);
    await logout();
    router.replace("/login");
    router.refresh();
  }

  return (
    <header className="border-b border-outline-variant bg-surface-container-lowest">
      <div className="mx-auto flex w-full max-w-content items-center justify-between gap-6 px-gutter py-4">
        <Link
          href="/"
          className="shrink-0 font-heading text-lg font-bold tracking-tight text-on-surface"
        >
          SnackMoney
        </Link>

        <div className="flex flex-1 items-center justify-end gap-4">
          <nav className="flex items-center gap-6 text-sm">
            {navItems.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative font-label text-sm font-bold text-on-surface-variant transition-colors hover:text-on-surface",
                    active && "text-on-surface",
                  )}
                >
                  {item.label}
                  <span
                    className={cn(
                      "pointer-events-none absolute -bottom-2 left-0 h-0.5 w-full bg-primary transition-opacity",
                      active ? "opacity-100" : "opacity-0",
                    )}
                  />
                </Link>
              );
            })}

            <AddExpenseDialog
              categories={categories}
              members={members}
              defaultPaidByMemberId={defaultPaidByMemberId}
            >
              <button
                type="button"
                className="relative cursor-pointer font-label text-sm font-bold text-on-surface-variant transition-colors hover:text-on-surface"
              >
                Add Expense
              </button>
            </AddExpenseDialog>
          </nav>

          <div
            className="relative"
            onMouseEnter={openAccountMenu}
            onMouseLeave={closeAccountMenuSoon}
            onFocusCapture={openAccountMenu}
            onBlurCapture={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                closeAccountMenuSoon();
              }
            }}
          >
            <Link
              href="/settings"
              aria-label={label ? `Account (${label})` : "Account"}
              aria-haspopup="menu"
              aria-expanded={accountMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface-container font-label text-sm font-bold text-on-surface transition-colors hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {initials}
            </Link>

            <div
              role="menu"
              aria-label="Account menu"
              className={cn(
                "absolute right-0 top-full z-50 mt-2 w-40 overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-lg",
                accountMenuOpen ? "block" : "hidden",
              )}
            >
              <Link
                href="/settings"
                role="menuitem"
                className="block px-3 py-2 text-sm font-label font-semibold text-on-surface hover:bg-surface-container-high focus:bg-surface-container-high focus:outline-none"
                onClick={() => setAccountMenuOpen(false)}
              >
                Settings
              </Link>

              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-left text-sm font-label font-semibold text-on-surface hover:bg-surface-container-high focus:bg-surface-container-high focus:outline-none"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
