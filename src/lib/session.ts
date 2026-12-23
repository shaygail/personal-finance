import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

/** For pages: send signed-out visitors to the login page. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.userId) redirect("/login");
  return session.user;
}

/** For server actions: refuse to change anything when signed out. */
export async function assertUser() {
  const session = await auth();
  if (!session?.user?.userId) throw new Error("Not signed in");
  return session.user;
}
