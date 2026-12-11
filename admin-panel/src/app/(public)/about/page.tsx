import type { Metadata } from "next";
import Link from "next/link";
import { List, PageTitle, Section } from "@/components/public/Prose";
import { APP_NAME, OWNER_NAME } from "@/lib/publicPages";

export const metadata: Metadata = {
  title: `About Us | ${APP_NAME}`,
  description: `About the ${APP_NAME} mobile app.`,
};

export default function AboutPage() {
  return (
    <>
      <PageTitle title="About Us" />
      <p>
        <strong>{APP_NAME}</strong> is a mobile app for health information and consultations. It brings AI doctors and
        registered real doctors together in one app, along with a library of remedies and a health search.
      </p>

      <Section title="What you can do in the app">
        <List
          items={[
            "Consult an AI doctor for a quick chat and a short health assessment.",
            "Book a registered real doctor for a chat consultation and a written report.",
            "Browse remedies by category: herbs, Ayurveda, homeopathy, allopathic medicines, oils, flowers, supplements, wellness and first aid.",
            "Search health topics and medicines by typing, by voice, or with a photo of a medicine pack.",
            "Use the app in English, Hindi or Hinglish.",
          ]}
        />
      </Section>

      <Section title="Important">
        <p>
          AI doctors are AI assistants, not registered medical practitioners. Their advice is for information only and
          does not replace a doctor. In an emergency, call 112 or 108, or go to the nearest hospital.
        </p>
      </Section>

      <Section title="Owner">
        <p>
          The {APP_NAME} mobile app is owned and run by <strong>{OWNER_NAME}</strong>, India.
        </p>
        <p>
          Questions or suggestions: please use the <strong>Feedback</strong> section in the app.
        </p>
      </Section>

      <p className="mt-8 text-xs text-gray-500">
        Read our <Link className="text-emerald-700 underline" href="/privacy-policy">Privacy Policy</Link> and{" "}
        <Link className="text-emerald-700 underline" href="/terms">Terms &amp; Conditions</Link>.
      </p>
    </>
  );
}
