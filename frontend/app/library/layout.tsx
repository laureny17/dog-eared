import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";

/**
 * Layout for all authenticated app routes
 * Renders a minimal top nav w/ the app name and a logout button.
 */
export default function LibraryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <nav className="border-b border-foreground/10 h-14 flex items-center px-6">
        <div className="flex-1">
          <Link href="/library" className="font-semibold text-sm tracking-tight">
            dog-eared
          </Link>
        </div>
        <LogoutButton />
      </nav>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
