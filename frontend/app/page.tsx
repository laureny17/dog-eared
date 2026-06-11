import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Root route; home page has no content and just redirects
 * authenticated users to their library and everyone else to login
 */
export default async function Home() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (data?.claims) {
    redirect("/library");
  } else {
    redirect("/auth/login");
  }
}
