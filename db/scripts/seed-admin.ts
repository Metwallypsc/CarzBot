import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "../index";
import { users } from "../schema";

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME ?? "Admin";

  if (!email || !password) {
    throw new Error(
      "Set ADMIN_EMAIL and ADMIN_PASSWORD env vars before running this script."
    );
  }
  if (password.length < 12 || Buffer.byteLength(password,"utf8") > 72) {
    throw new Error("ADMIN_PASSWORD must be 12 characters or more and at most 72 UTF-8 bytes.");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const normalizedEmail = email.toLowerCase();

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing) {
    if (process.env.ALLOW_ADMIN_UPDATE !== "true") throw new Error("Existing account; explicit ALLOW_ADMIN_UPDATE=true required after verifying identity and role.");
    await db
      .update(users)
      .set({ passwordHash, name, role: "admin" })
      .where(eq(users.id, existing.id));
    console.log(`Updated existing admin user: ${normalizedEmail}`);
  } else {
    await db.insert(users).values({
      email: normalizedEmail,
      passwordHash,
      name,
      role: "admin",
    });
    console.log(`Created admin user: ${normalizedEmail}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
