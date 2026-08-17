import "server-only";
import { auth } from "@/auth";

// Every mutating server action must call this itself — proxy.ts only gates
// page navigation, not the Server Function POST endpoints those pages call.
export async function requireStaff() {
  const session = await auth();
  if (!session?.user || !["admin", "staff"].includes(session.user.role)) {
    throw new Error("Unauthorized");
  }
  return session;
}

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "admin") {
    throw new Error("Unauthorized");
  }
  return session;
}
