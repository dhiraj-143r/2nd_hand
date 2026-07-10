import Link from "next/link";

const categories = [
  { label: "Books", href: "/browse?category=books" },
  { label: "Electronics", href: "/browse?category=electronics" },
  { label: "Cycles", href: "/browse?category=cycle" },
  { label: "Furniture", href: "/browse?category=furniture" },
  { label: "Kitchen", href: "/browse?category=kitchen" },
  { label: "Sports", href: "/browse?category=sports" },
];

export function Footer() {
  return (
    <footer className="hidden border-t border-border/70 bg-muted/40 md:block">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-12 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-xs space-y-2">
          <p className="text-lg font-bold tracking-tight">
            Campus<span className="text-primary">Kart</span>
          </p>
          <p className="text-sm text-muted-foreground">
            Buy and sell second-hand campus essentials — from seniors who are
            moving out to freshers who are moving in.
          </p>
        </div>

        <nav aria-label="Categories" className="space-y-3">
          <p className="text-sm font-semibold">Categories</p>
          <ul className="grid grid-cols-2 gap-x-10 gap-y-2">
            {categories.map((category) => (
              <li key={category.label}>
                <Link
                  href={category.href}
                  className="rounded-sm text-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {category.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-3 lg:text-right">
          <p className="text-sm font-semibold">CampusKart</p>
          <p className="text-sm text-muted-foreground">
            Made for students, by students.
          </p>
          <p className="text-xs text-muted-foreground/80">
            © {new Date().getFullYear()} CampusKart
          </p>
        </div>
      </div>
    </footer>
  );
}
