import { db } from "@/lib/db";
import { cached } from "@/lib/cache";
import { getCurrentUser } from "@/lib/auth/session";

interface GreetingData {
  text: string;
  subtext: string | null;
}

/**
 * Resolves the current time slot based on IST (Indian Standard Time).
 */
function getTimeSlot(): string {
  const now = new Date();
  // Convert to IST (UTC+5:30)
  const istHour = (now.getUTCHours() + 5 + Math.floor((now.getUTCMinutes() + 30) / 60)) % 24;

  if (istHour >= 5 && istHour < 12) return "morning";
  if (istHour >= 12 && istHour < 17) return "afternoon";
  if (istHour >= 17 && istHour < 21) return "evening";
  return "night";
}

/**
 * Server component that renders a personalized greeting in the hero section.
 * Uses admin-configured greeting templates with {{name}} and {{count}} placeholders.
 * Falls back to default text when no templates exist or user is anonymous.
 */
export async function PersonalizedGreeting() {
  const user = await getCurrentUser();

  // Default greeting for anonymous users
  if (!user) {
    return <DefaultGreeting />;
  }

  // Check if greetings are enabled (cached — admin setting changes rarely)
  const config = await cached("siteConfig:greeting", () =>
    db.siteConfig.findUnique({
      where: { id: "global" },
      select: { greetingEnabled: true },
    })
  );
  if (!config?.greetingEnabled) {
    return <DefaultGreeting />;
  }

  const timeSlot = getTimeSlot();
  const firstName = user.name.split(" ")[0];

  // Get new items count since last 24 hours for {{count}} placeholder
  const newItemsCount = await db.item.count({
    where: {
      status: "ACTIVE",
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      ...(user.campusId ? { campusId: user.campusId } : {}),
    },
  });

  // Find matching greeting template (cached — admin templates change rarely)
  const templates = await cached(`greetings:${timeSlot}`, () =>
    db.greetingTemplate.findMany({
      where: { timeSlot, active: true },
      orderBy: { priority: "desc" },
    })
  );

  if (templates.length === 0) {
    return <DefaultGreeting name={firstName} count={newItemsCount} />;
  }

  // Pick one (highest priority, or random if same priority)
  const template = templates[0];
  const text = template.text
    .replace(/\{\{name\}\}/g, firstName)
    .replace(/\{\{count\}\}/g, String(newItemsCount));
  const subtext = template.subtext
    ?.replace(/\{\{name\}\}/g, firstName)
    ?.replace(/\{\{count\}\}/g, String(newItemsCount)) ?? null;

  return <GreetingDisplay text={text} subtext={subtext} />;
}

function DefaultGreeting({
  name,
  count,
}: {
  name?: string;
  count?: number;
} = {}) {
  return (
    <>
      <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-balance md:text-6xl">
        {name ? (
          <>
            Hey {name}!{" "}
            <span className="text-primary">Your marketplace.</span>
          </>
        ) : (
          <>
            Your campus.{" "}
            <span className="text-primary">Your marketplace.</span>
          </>
        )}
      </h1>
      <p className="max-w-xl text-base font-medium tracking-wide text-pretty text-foreground/90 md:text-lg">
        {count && count > 0
          ? `${count} new items today. Find what you need.`
          : "Find what you need. Sell what you don\u0027t."}
      </p>
      <p className="max-w-xl text-sm italic tracking-wide text-muted-foreground md:text-base">
        No shipping. No strangers. Just your buddies.
      </p>
    </>
  );
}

function GreetingDisplay({ text, subtext }: GreetingData) {
  return (
    <>
      <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-balance md:text-6xl">
        {text}
      </h1>
      {subtext && (
        <p className="max-w-xl text-base font-medium tracking-wide text-pretty text-foreground/90 md:text-lg">
          {subtext}
        </p>
      )}
      <p className="max-w-xl text-sm italic tracking-wide text-muted-foreground md:text-base">
        No shipping. No strangers. Just your buddies.
      </p>
    </>
  );
}
