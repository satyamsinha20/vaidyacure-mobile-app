import Link from "next/link";
import { Leaf } from "lucide-react";
import { APP_NAME, OWNER_NAME, PUBLIC_PAGES } from "@/lib/publicPages";

/** Public website pages: About, Privacy Policy, Terms, Delete Account (no login needed) */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-[#F3F7F5] text-gray-900">
      <header className="bg-white border-b border-[#E2ECE5]">
        <div className="max-w-3xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <Link href="/about" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-800 flex items-center justify-center">
              <Leaf className="w-5 h-5 text-white" />
            </span>
            <span className="text-lg font-black tracking-tight">
              Vaidya<span className="text-emerald-600">Cure</span> <span className="text-emerald-700">AI</span>
            </span>
          </Link>
          <nav className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-gray-600">
            {PUBLIC_PAGES.map((page) => (
              <Link key={page.href} href={page.href} className="hover:text-emerald-700">
                {page.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        <article className="bg-white rounded-3xl border border-[#E2ECE5] p-6 sm:p-9 text-sm leading-relaxed text-gray-700">
          {children}
        </article>
      </main>

      <footer className="max-w-3xl mx-auto px-4 pb-8 text-center text-xs text-gray-500">
        © 2026 {OWNER_NAME} · {APP_NAME} mobile app
      </footer>
    </div>
  );
}
