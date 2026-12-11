import type { Metadata } from "next";
import Link from "next/link";
import { List, PageTitle, Section } from "@/components/public/Prose";
import { APP_NAME, OWNER_NAME, POLICY_DATE } from "@/lib/publicPages";

export const metadata: Metadata = {
  title: `Privacy Policy | ${APP_NAME}`,
  description: `How the ${APP_NAME} mobile app collects, uses and protects your information.`,
};

export default function PrivacyPolicyPage() {
  return (
    <>
      <PageTitle title="Privacy Policy" date={POLICY_DATE} />
      <p>
        This Privacy Policy explains what information the <strong>{APP_NAME}</strong> mobile app (&quot;the app&quot;,
        &quot;we&quot;) collects, why we collect it, who we share it with, how long we keep it and the choices you have.
        The app is owned and run by <strong>{OWNER_NAME}</strong>, India. By using the app you agree to this policy.
      </p>

      <Section title="1. Information we collect">
        <List
          items={[
            <>
              <strong>Details you give when you first open the app:</strong> name, email address, age and gender. With
              them we record basic device details (platform, Android version, phone brand and model, app version) and
              your IP address.
            </>,
            <>
              <strong>Patient details for a consultation:</strong> name, age, gender, height, weight, pregnancy or
              breastfeeding status, the health problem and symptoms you describe, and your chat with the AI doctor.
            </>,
            <>
              <strong>Account (email login):</strong> your email address and one-time login codes; optionally your name
              and a UPI ID for refunds; your wallet balance and wallet history.
            </>,
            <>
              <strong>Doctor bookings:</strong> appointment details, the problem you describe, your chat with the doctor,
              the doctor&apos;s report, and the payment details you submit (UPI reference number / UTR and the paying UPI
              ID).
            </>,
            <>
              <strong>Search:</strong> the words you search, and photos of medicine packs that you choose to take or pick
              for photo search. Voice search turns your speech into text with your phone&apos;s speech recognition
              service; we receive only the text.
            </>,
            <>
              <strong>Feedback:</strong> your rating and message, and a scrambled (hashed) form of device and network
              identifiers, used only to allow one feedback per week.
            </>,
            <>
              <strong>App install ID:</strong> a random ID created by the app on your phone. It is not linked to your
              name and is used for usage limits, ad unlocks and counting active installs.
            </>,
            <>
              <strong>Ads:</strong> the app shows ads from Google AdMob. Google may collect device identifiers, including
              the Android advertising ID, your IP address and ad interaction data (see section 4).
            </>,
          ]}
        />
      </Section>

      <Section title="2. How we use your information">
        <List
          items={[
            "To give AI consultations and reports, and to run doctor bookings, chats and follow-ups.",
            "To check payments, add wallet money and send refunds.",
            "To show search results and remedy information.",
            "To unlock free AI doctors after you watch ads, and to show ads.",
            "To send login codes and booking emails.",
            "To keep the app safe: usage limits, stopping abuse and fraud, and safety review of doctor chats.",
            "To fix problems and improve the app.",
          ]}
        />
        <p>We do not sell your personal information.</p>
      </Section>

      <Section title="3. Health information">
        <p>
          Health details you enter are sensitive. We use them only to give you the consultation or service you asked
          for. AI doctors are AI assistants, not registered medical practitioners, and their advice does not replace a
          doctor. Chats with real doctors are recorded for your safety; phone numbers, email addresses and UPI IDs in
          these chats are hidden automatically.
        </p>
      </Section>

      <Section title="4. Who we share information with">
        <List
          items={[
            <>
              <strong>AI service providers:</strong> the text of AI consultations, search questions and medicine photos
              is sent to third-party AI services to create replies, reports and search answers.
            </>,
            <>
              <strong>Search and health sources:</strong> search words are sent to a web search service and to public
              health sources such as MedlinePlus, the US FDA (openFDA) and Wikipedia.
            </>,
            <>
              <strong>Registered doctors:</strong> when you book a real doctor, the doctor sees your patient details,
              problem description and chat.
            </>,
            <>
              <strong>Google AdMob:</strong> for showing ads. Google&apos;s use of data is described at{" "}
              <a className="text-emerald-700 underline" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">
                policies.google.com/technologies/partner-sites
              </a>
              .
            </>,
            <>
              <strong>Service providers:</strong> our cloud hosting and email delivery services, only to run the app.
            </>,
            <>
              <strong>When the law requires it</strong>, or to protect the safety of users.
            </>,
          ]}
        />
      </Section>

      <Section title="5. How long we keep information">
        <List
          items={[
            "AI consultation chats are deleted from our servers within 24 hours. Reports you save are kept only on your phone.",
            "Account, wallet and booking details are kept while your account exists.",
            "Records of payments and paid consultations may be kept for longer where the law requires it.",
            "Login codes and ad unlocks expire within minutes to hours.",
          ]}
        />
      </Section>

      <Section title="6. Security">
        <p>
          Information is sent over encrypted connections (HTTPS). Access is limited to people who need it to run the
          app. Login codes are stored only in a scrambled (hashed) form. No method of storage or transfer is 100% secure,
          but we work to protect your information.
        </p>
      </Section>

      <Section title="7. Your choices">
        <List
          items={[
            "You can see and change your name and refund UPI ID in the app.",
            <>
              You can delete your account at any time from the{" "}
              <Link className="text-emerald-700 underline" href="/delete-account">
                Delete Account
              </Link>{" "}
              page.
            </>,
            "You can reset your advertising ID or turn off ad personalisation in your Android settings.",
            "You can stop all collection by uninstalling the app.",
          ]}
        />
      </Section>

      <Section title="8. Children">
        <p>
          The app is not meant to be used by children under 18 on their own. A parent or guardian may enter a
          child&apos;s details for a consultation.
        </p>
      </Section>

      <Section title="9. Changes to this policy">
        <p>We may update this policy. The date at the top shows the latest version.</p>
      </Section>

      <Section title="10. Contact">
        <p>
          For questions about this policy or your information, please use the <strong>Feedback</strong> section in the
          {" "}{APP_NAME} app.
        </p>
      </Section>
    </>
  );
}
