import { getTranslations } from "next-intl/server";
// import { connection } from "next/server"; // @if !auth
import { buttonVariants } from "@/components/button/button-variants"; // @if auth
import { SITE_NAME } from "@/config/metadata";
import { SignOutButton } from "@/features/auth/sign-out-button"; // @if auth
import { Link } from "@/i18n/navigation";
import { getSession } from "@/lib/auth/session"; // @if auth
import { ThemeToggle } from "./theme-toggle";

/** The header bar without session-dependent content, also used as the Suspense fallback. */
export function HeaderFrame({ children }: Readonly<{ children?: React.ReactNode }>) {
  return (
    <header className="bg-background/90 fixed inset-x-0 top-0 z-20 h-16 border-b backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between px-4">
        {children}
      </div>
    </header>
  );
}

export async function SiteHeader() {
  // @if auth
  const [t, session] = await Promise.all([getTranslations("Header"), getSession()]);
  // @endif
  // @if !auth
  // // A fully static page has no nonce on its inline scripts, so the CSP would block them.
  // await connection();
  // const t = await getTranslations("Header");
  // @endif

  return (
    <HeaderFrame>
      <Link className="text-base font-semibold tracking-tight" href="/">
        {SITE_NAME}
      </Link>
      <nav aria-label={t("navigation")} className="flex items-center gap-2">
        <ThemeToggle />
        {/* @if auth */}
        {session ? (
          <>
            <Link className={buttonVariants({ size: "sm", variant: "ghost" })} href="/dashboard">
              {t("dashboard")}
            </Link>
            <SignOutButton />
          </>
        ) : (
          <Link className={buttonVariants({ size: "sm", variant: "outline" })} href="/sign-in">
            {t("signIn")}
          </Link>
        )}
        {/* @endif */}
      </nav>
    </HeaderFrame>
  );
}
