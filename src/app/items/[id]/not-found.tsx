import Link from "next/link";
import { PackageX } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function ItemNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 px-4 py-20 text-center md:py-28">
      <div className="relative">
        <div
          aria-hidden
          className="absolute -inset-3 rounded-full bg-primary/10 blur-md"
        />
        <div className="relative flex size-16 items-center justify-center rounded-full border border-primary/20 bg-accent">
          <PackageX aria-hidden className="size-8 text-primary" />
        </div>
      </div>
      <div className="space-y-1.5">
        <h1 className="text-xl font-bold tracking-tight">
          This listing doesn&apos;t exist
        </h1>
        <p className="text-sm text-muted-foreground">
          It may have been removed by the seller, or the link is broken.
          Someone probably snagged a good deal.
        </p>
      </div>
      <Button size="lg" render={<Link href="/browse" />}>
        Browse other items
      </Button>
    </div>
  );
}
