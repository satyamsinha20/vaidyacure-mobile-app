/**
 * Public website pages (no login): linked from the admin login page and the
 * mobile app, and given to Google Play (privacy policy, account deletion).
 */
export const PUBLIC_PAGES = [
  { href: '/about', label: 'About Us' },
  { href: '/privacy-policy', label: 'Privacy Policy' },
  { href: '/terms', label: 'Terms & Conditions' },
  { href: '/delete-account', label: 'Delete Account' },
] as const;

export const isPublicPage = (pathname: string): boolean => PUBLIC_PAGES.some((page) => page.href === pathname);

export const APP_NAME = 'VaidyaCure AI';
export const OWNER_NAME = 'Satyam Sinha';
export const POLICY_DATE = '11 December 2026';
