"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SearchFormProps = {
  /** Prefill the input (e.g. current ?q= on /browse). */
  defaultValue?: string;
  placeholder?: string;
  /** Focus the input on mount (mobile "tap search icon" flow). */
  focusOnMount?: boolean;
  className?: string;
  inputClassName?: string;
};

/**
 * Submit-on-enter search that navigates to /browse?q=…
 * The URL is the source of truth — no local result state.
 */
export function SearchForm({
  defaultValue,
  placeholder = "Search everything except attendance….🥲",
  focusOnMount = false,
  className,
  inputClassName,
}: SearchFormProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusOnMount) inputRef.current?.focus();
  }, [focusOnMount]);

  return (
    <form
      role="search"
      className={cn("relative w-full", className)}
      onSubmit={(event) => {
        event.preventDefault();
        const q = inputRef.current?.value.trim();
        router.push(q ? `/browse?q=${encodeURIComponent(q)}` : "/browse");
      }}
    >
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        ref={inputRef}
        type="search"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        aria-label="Search items"
        enterKeyHint="search"
        className={cn("h-9 rounded-full pl-9", inputClassName)}
      />
    </form>
  );
}
