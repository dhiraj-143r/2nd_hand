import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | FARZii",
  description: "Privacy Policy and Data Safety information for FARZii app and website.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <header className="border-b border-zinc-800 pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Last updated: September 17, 2026
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">1. Introduction</h2>
          <p className="text-zinc-300 leading-relaxed">
            Welcome to <strong>FARZii</strong> (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;), accessible via{" "}
            <a href="https://www.farzii.store" className="text-emerald-400 hover:underline">
              https://www.farzii.store
            </a>{" "}
            and the FARZii mobile application. We respect your privacy and are committed to protecting
            the personal data you share with us.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">2. Information We Collect</h2>
          <p className="text-zinc-300 leading-relaxed">
            To provide our marketplace services, we may collect the following information:
          </p>
          <ul className="list-disc list-inside space-y-2 text-zinc-300 ml-2">
            <li>
              <strong>Account Information:</strong> Name, email address, phone number, and campus/college affiliation when you register.
            </li>
            <li>
              <strong>Listing Data:</strong> Item titles, descriptions, pricing, and images you upload to buy or sell products.
            </li>
            <li>
              <strong>Communications:</strong> Messages exchanged with other users through our in-app chat system to facilitate transactions.
            </li>
            <li>
              <strong>Device & Usage Data:</strong> Device model, operating system, app interactions, and crash analytics to maintain security and stability.
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">3. How We Use Your Information</h2>
          <ul className="list-disc list-inside space-y-2 text-zinc-300 ml-2">
            <li>To operate, maintain, and provide the core marketplace functionality.</li>
            <li>To facilitate buyer-seller communication and deal coordination.</li>
            <li>To verify campus affiliation and prevent fraud, spam, or abusive behavior.</li>
            <li>To send notifications regarding chats, transactions, or account updates.</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">4. Data Sharing and Security</h2>
          <p className="text-zinc-300 leading-relaxed">
            We do not sell, rent, or trade your personal data to third parties. All network communications are encrypted using HTTPS (TLS/SSL). We implement strict security measures to protect your information against unauthorized access, alteration, or disclosure.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">5. Account & Data Deletion Request</h2>
          <p className="text-zinc-300 leading-relaxed">
            In accordance with Google Play policies, users have the right to request the deletion of their account and all associated personal data at any time.
          </p>
          <p className="text-zinc-300 leading-relaxed">
            To request account deletion:
          </p>
          <ul className="list-disc list-inside space-y-2 text-zinc-300 ml-2">
            <li>
              Log in and navigate to <strong>Profile &gt; Settings &gt; Delete Account</strong> within the app.
            </li>
            <li>
              Alternatively, send an email to{" "}
              <a href="mailto:support@farzii.store" className="text-emerald-400 hover:underline">
                support@farzii.store
              </a>{" "}
              with the subject &quot;Account Deletion Request&quot; from your registered email address.
            </li>
          </ul>
          <p className="text-zinc-300 leading-relaxed text-sm">
            Upon confirmation, your personal profile, active listings, and chat histories will be permanently removed from our active databases within 30 days.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">6. Contact Us</h2>
          <p className="text-zinc-300 leading-relaxed">
            If you have questions or concerns regarding this Privacy Policy, please contact us at:
          </p>
          <p className="text-zinc-300">
            Email:{" "}
            <a href="mailto:support@farzii.store" className="text-emerald-400 hover:underline">
              support@farzii.store
            </a>
            <br />
            Website:{" "}
            <a href="https://www.farzii.store" className="text-emerald-400 hover:underline">
              https://www.farzii.store
            </a>
          </p>
        </section>
      </div>
    </div>
  );
}
