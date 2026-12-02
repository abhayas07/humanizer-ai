import { Suspense } from "react";
import { getServerUserContext } from "@/lib/supabase/server";
import { NavbarClient, type NavUser } from "./NavbarClient";

function NavbarFallback() {
  return <NavbarClient user={null} />;
}

async function NavbarWithUser() {
  const ctx = await getServerUserContext();
  const user: NavUser | null = ctx
    ? {
        id: ctx.user.id,
        email: ctx.user.email ?? "",
        fullName: ctx.profile?.full_name ?? null,
      }
    : null;

  return <NavbarClient user={user} />;
}

export function Navbar() {
  return (
    <Suspense fallback={<NavbarFallback />}>
      <NavbarWithUser />
    </Suspense>
  );
}
