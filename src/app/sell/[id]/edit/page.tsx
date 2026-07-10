import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { SellForm } from "@/components/sell/sell-form";
import type { CategoryValue, ConditionValue } from "@/lib/validators/item";

export const metadata: Metadata = { title: "Edit listing · CampusKart" };

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/sell/${id}/edit`);

  const item = await db.item.findUnique({
    where: { id },
    include: { images: { orderBy: { position: "asc" } } },
  });

  // 404 (not 403) for other people's items: don't advertise what exists.
  if (!item || item.sellerId !== user.id) notFound();
  if (item.status === "HIDDEN") notFound(); // moderation takedown — not editable

  return (
    <SellForm
      mode="edit"
      seller={{ name: user.name, hostel: user.hostel }}
      initialItem={{
        id: item.id,
        title: item.title,
        description: item.description,
        priceRupees: Math.round(item.price / 100),
        category: item.category as CategoryValue,
        condition: item.condition as ConditionValue,
        images: item.images.map((img) => img.url),
        videoUrl: item.videoUrl,
      }}
    />
  );
}
