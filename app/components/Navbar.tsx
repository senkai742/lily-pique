"use client";
import styles from "./Navbar.module.css";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Phone, X, ShoppingBag, UserRound } from "lucide-react";
import { useState } from "react";
import { siteConfig } from "@/config/site";
import navItems, { accountLink } from "@/config/navItems";
import Logo from "./Logo";
import { useCart } from "@/app/context/CartContext";
import SearchModal from "./SearchModal";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const onAccount = pathname === accountLink.href || pathname.startsWith(`${accountLink.href}/`);
  const { cartCount, setIsDrawerOpen } = useCart();

  return (
    <header className="sticky top-0 z-50 border-b border-gold/20 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 gap-4 sm:h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">

        {/* Logo */}
        <div className="min-w-0 transition-transform duration-300 hover:scale-[1.03]">
          <Logo size={56} showText />
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-6 lg:flex xl:gap-10">
          {navItems.map((item) => {
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.title}
                href={item.href}
                className={`group relative py-1 text-sm font-medium transition-colors duration-200 ${isActive
                    ? "text-primary"
                    : "text-text hover:text-primary"
                  }`}
              >
                {item.title}

                <span
                  className={`absolute -bottom-1 left-0 h-[2px] bg-primary transition-all duration-300 ${isActive
                      ? "w-full"
                      : "w-0 group-hover:w-full"
                    }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* Actions Container */}
        <div className={styles.actions}>
          
          {/* Desktop CTA */}
          <div className="hidden lg:block">
            <Link
              href={`tel:${siteConfig.phones[0]}`}
              className="flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-medium text-white transition hover:bg-secondary"
            >
              <Phone size={16} />
              Call Now
            </Link>
          </div>

          {/* Search Button & Modal */}
          <SearchModal />

          <Link
            href={accountLink.href}
            aria-label={accountLink.title}
            title={accountLink.title}
            aria-current={onAccount ? "page" : undefined}
            onClick={() => setOpen(false)}
            className={`hidden sm:flex h-10 w-10 items-center justify-center rounded-full border transition active:scale-95 ${
              onAccount
                ? "border-primary bg-primary text-white"
                : "border-primary/20 bg-secondary/30 text-primary hover:bg-secondary"
            }`}
          >
            <UserRound size={20} aria-hidden="true" />
          </Link>

          {/* Cart Button */}
          <button
            onClick={() => { setOpen(false); setIsDrawerOpen(true); }}
            className="relative flex items-center justify-center rounded-full text-text sm:bg-secondary/30 sm:text-primary transition-all duration-200 hover:bg-secondary active:scale-95 sm:border border-primary/20"
            aria-label="Open Cart"
          >
            <ShoppingBag size={20} />
            {cartCount > 0 && (
              <span className="absolute top-0 right-0 sm:-top-1 sm:-right-1 flex h-4 min-w-4 px-0.5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white shadow-sm ring-2 ring-background">
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </button>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setOpen(!open)}
            aria-label="Toggle Menu"
            aria-expanded={open}
            className="flex items-center justify-center rounded-xl sm:border border-gold sm:bg-background text-text sm:shadow-sm transition-all duration-200 hover:bg-secondary hover:border-primary active:scale-95 lg:hidden"
          >
            {open ? (
              <X size={24} strokeWidth={2.5} />
            ) : (
              <Menu size={24} strokeWidth={2.5} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {open && (
        <div className="max-h-[calc(100dvh-5rem)] overflow-y-auto border-t border-gold/30 bg-background lg:hidden">
          <nav className="flex flex-col p-5">
            <Link
              href={accountLink.href}
              aria-current={onAccount ? "page" : undefined}
              onClick={() => setOpen(false)}
              className="mb-2 flex items-center gap-3 rounded-lg bg-secondary/40 px-3 py-3 text-sm font-semibold sm:hidden"
            >
              <UserRound size={18} aria-hidden="true" />
              {accountLink.title}
            </Link>

            {navItems.map((item) => {
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.title}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-lg px-3 py-3 text-sm transition ${isActive
                      ? "bg-secondary font-semibold text-primary"
                      : "text-text hover:bg-secondary/50"
                    }`}
                >
                  {item.title}
                </Link>
              );
            })}

            <Link
              href={`tel:${siteConfig.phones[0]}`}
              className="mt-5 flex items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-medium text-white transition hover:bg-secondary"
            >
              <Phone size={16} />
              Call Now
            </Link>

          </nav>
        </div>
      )}
    </header>
  );
}