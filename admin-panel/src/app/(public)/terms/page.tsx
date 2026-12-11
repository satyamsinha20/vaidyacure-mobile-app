import type { Metadata } from "next";
import Link from "next/link";
import { List, PageTitle, Section } from "@/components/public/Prose";
import { APP_NAME, OWNER_NAME, POLICY_DATE } from "@/lib/publicPages";

export const metadata: Metadata = {
  title: `Terms & Conditions | ${APP_NAME}`,
  description: `Terms for using the ${APP_NAME} mobile app.`,
};

export default function TermsPage() {
  return (
    <>
      <PageTitle title="Terms & Conditions" date={POLICY_DATE} />
      <p>
        These terms apply to the <strong>{APP_NAME}</strong> mobile app, owned and run by <strong>{OWNER_NAME}</strong>,
        India. By using the app you agree to these terms and to our{" "}
        <Link className="text-emerald-700 underline" href="/privacy-policy">
          Privacy Policy
        </Link>
        .
      </p>

      <Section title="1. Not a replacement for a doctor">
        <List
          items={[
            "AI doctors are AI assistants, not registered medical practitioners. Their advice and reports are for information only.",
            "Real doctors in the app are registered practitioners and are responsible for their own advice.",
            "Remedy and search information is general information, not a prescription. Consult a qualified doctor before starting any medicine.",
            "In an emergency, call 112 or 108, or go to the nearest hospital.",
          ]}
        />
      </Section>

      <Section title="2. Who can use the app">
        <p>
          You must be 18 or older, or use the app with a parent or guardian. Give correct details for consultations.
        </p>
      </Section>

      <Section title="3. Your account">
        <p>
          You log in with your email and a one-time code. Keep access to your email safe. You can delete your account at
          any time from the{" "}
          <Link className="text-emerald-700 underline" href="/delete-account">
            Delete Account
          </Link>{" "}
          page.
        </p>
      </Section>

      <Section title="4. Wallet, payments and refunds">
        <List
          items={[
            "Wallet money is added by UPI and is added after the payment is checked.",
            "Wallet money can be used only inside the app and cannot be withdrawn.",
            "Doctor bookings are confirmed after the payment is checked. Refunds follow the rules shown in the app for each booking, such as when a doctor does not join.",
            "Never pay a doctor directly or outside the app.",
          ]}
        />
      </Section>

      <Section title="5. Ads">
        <p>
          Some free AI doctors are unlocked by watching short ads to the end. Ads are shown by Google AdMob. Closing an ad
          early does not count.
        </p>
      </Section>

      <Section title="6. Acceptable use">
        <List
          items={[
            "Do not use abusive language or share anything illegal.",
            "Do not share phone numbers, bank details, UPI IDs or other contact details in chats.",
            "Do not ask doctors for their personal details.",
            "Do not misuse the app, try to get around its limits, or use automated tools.",
          ]}
        />
        <p>Accounts that break these rules may be blocked.</p>
      </Section>

      <Section title="7. Limits of responsibility">
        <p>
          The app is provided &quot;as is&quot;. We work to keep it correct and available, but we do not promise it will
          always be available or free of errors. To the extent the law allows, we are not responsible for decisions made
          only on the basis of information in the app.
        </p>
      </Section>

      <Section title="8. Changes">
        <p>We may update these terms. The date at the top shows the latest version.</p>
      </Section>

      <Section title="9. Law">
        <p>These terms are governed by the laws of India.</p>
      </Section>

      <Section title="10. Contact">
        <p>
          Please use the <strong>Feedback</strong> section in the {APP_NAME} app.
        </p>
      </Section>
    </>
  );
}
