import type { Metadata } from "next";
import { List, PageTitle, Section } from "@/components/public/Prose";
import { DeleteAccountForm } from "@/components/public/DeleteAccountForm";
import { APP_NAME } from "@/lib/publicPages";

export const metadata: Metadata = {
  title: `Delete Account | ${APP_NAME}`,
  description: `Delete your ${APP_NAME} account and its personal data.`,
};

export default function DeleteAccountPage() {
  return (
    <>
      <PageTitle title="Delete your account" />
      <p>
        You can delete your <strong>{APP_NAME}</strong> account here, without the app. Enter the email you use to log in
        to the app; we send a 6-digit code to it to make sure the account is yours.
      </p>
      <p className="mt-2">
        In the app, open <strong>Diagnosis → Wallet → Delete account</strong> to reach this page.
      </p>

      <Section title="What is deleted">
        <List
          items={[
            "Your email address, name and refund UPI ID.",
            "The details you gave when you first opened the app.",
            "Your AI consultation chats and all your logins.",
            "Your name on your past bookings.",
          ]}
        />
      </Section>

      <Section title="What is kept">
        <List
          items={[
            "Records of payments and paid consultations, without your name or email, where the law requires them.",
            "Any money left in your wallet cannot be used or withdrawn after the account is deleted.",
          ]}
        />
        <p>Reports saved in the app stay on your phone until you delete them or uninstall the app.</p>
      </Section>

      <Section title="Before you delete">
        <p>
          An appointment that is still going on (waiting for payment, confirmed or in progress) must be finished or
          cancelled first. Deleting cannot be undone. Logging in again later with the same email starts a new, empty
          account.
        </p>
      </Section>

      <DeleteAccountForm />
    </>
  );
}
