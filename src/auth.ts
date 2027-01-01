import NextAuth, { customFetch } from "next-auth";
import Google from "next-auth/providers/google";
import { randomBytes } from "node:crypto";
import Credentials from "next-auth/providers/credentials";
import { googleConfigured } from "@/lib/auth-config";
import bcrypt from "bcryptjs";
import { sqlClient } from "@/db";
import { reportLater } from "@/lib/record-event";
import { privateScope,reserveRate } from "@/lib/rate-limit";

const GOOGLE_DISCOVERY_URL = "https://accounts.google.com/.well-known/openid-configuration";

const googleFetch: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  const requestUrl = input instanceof Request ? input.url : String(input);
  if (!response.ok || requestUrl !== GOOGLE_DISCOVERY_URL) return response;

  const metadata = (await response.clone().json()) as Record<string, unknown>;
  if (metadata.authorization_response_iss_parameter_supported !== true) return response;

  // Google advertises RFC 9207 support but omits `iss` in its callback; ID-token issuer validation remains enabled.
  return new Response(
    JSON.stringify({ ...metadata, authorization_response_iss_parameter_supported: false }),
    {
      status: response.status,
      statusText: response.statusText,
      headers: { "content-type": response.headers.get("content-type") ?? "application/json" },
    },
  );
};

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    ...(googleConfigured() ? [Google({ [customFetch]: googleFetch })] : []),
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const email = credentials?.email;
        const password = credentials?.password;
        if (typeof email !== "string" || typeof password !== "string" || email.length > 255 || Buffer.byteLength(password, "utf8") > 72) {
          return null;
        }

        if (!(await reserveRate("credential:global", 200)) || !(await reserveRate(privateScope("credential:email",email.trim().toLowerCase()), 12))) return null;
        const [user] = await sqlClient`SELECT u.id,u.email,u.name,u.role,u.password_hash,
          coalesce(s.session_epoch,0) AS epoch FROM users u
          LEFT JOIN account_security s ON s.user_id=u.id
          WHERE u.email=${email.trim().toLowerCase()} LIMIT 1`;

        if (!user || ('audience' in credentials && credentials.audience==='admin' && !['admin','staff'].includes(String(user.role)))) return null;

        const passwordMatches = await bcrypt.compare(password, String(user.password_hash));
        if (!passwordMatches) return null;

        return {
          id: String(user.id),
          email: user.email,
          name: user.name,
          role: user.role,
          credentialEpoch: Number(user.epoch),
        };
      },
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return account?.provider === "credentials";
      if (profile?.email_verified !== true || typeof profile.email !== "string" || !account.providerAccountId) return false;
      const email = profile.email.trim().toLowerCase();
      if (!email || email.length > 255) return false;
      const existing = await sqlClient`SELECT user_id FROM google_identities WHERE subject = ${account.providerAccountId}`;
      if (existing.length) return true;
      // Never link an existing account (particularly an admin) by email alone.
      const hash = await bcrypt.hash(randomBytes(32).toString("hex"), 12);
      const rows = await sqlClient`WITH new_user AS (
        INSERT INTO users (email, name, password_hash, role)
        VALUES (${email}, ${String(profile.name || email).slice(0, 255)}, ${hash}, 'viewer')
        ON CONFLICT (email) DO NOTHING RETURNING id
      ) INSERT INTO google_identities (subject, user_id)
        SELECT ${account.providerAccountId}, id FROM new_user RETURNING user_id`;
      if (rows.length) {
        reportLater({ kind: 'registration', page: 'register', label: 'google' }, String(rows[0].user_id));
        return true;
      }
      // A simultaneous callback can have completed registration while we waited.
      return (await sqlClient`SELECT 1 FROM google_identities WHERE subject=${account.providerAccountId}`).length===1;
    },
    async jwt({ token, user, account }) {
      if (account?.provider === "google") {
        const identityRows = await sqlClient`SELECT user_id FROM google_identities WHERE subject = ${account.providerAccountId}`;
        const [identity] = identityRows as unknown as Array<{ user_id: number }>;
        if (!identity) return null;
        token.localId = String(identity.user_id);
      } else if (user?.id) token.localId = String(user.id);
      // Recheck account existence and current privileges, including revocation.
      const localId = typeof token.localId === "string" ? token.localId : "";
      if (!localId || !/^\d+$/.test(localId)) return null;
      const currentRows = await sqlClient`SELECT u.role,coalesce(s.session_epoch,0) AS epoch FROM users u LEFT JOIN account_security s ON s.user_id=u.id WHERE u.id=${Number(localId)}`;
      const [current] = currentRows as unknown as Array<{ role: string; epoch: number }>;
      if (!current) return null;
      const epoch=Number(current.epoch);
      // A reset during bcrypt verification must invalidate this login too.
      if(account?.provider==='credentials'&&(!user||!('credentialEpoch' in user)||user.credentialEpoch!==epoch))return null;
      if (account || user) token.sessionEpoch=epoch;
      if (token.sessionEpoch !== epoch) return null;
      if (!["admin","staff","viewer"].includes(String(current.role))) return null;
      if (account && current.role === 'viewer') {
        reportLater({ kind: 'login', page: 'login', label: account.provider }, localId);
      }
      token.role = current.role as "admin"|"staff"|"viewer";
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = typeof token.localId === "string" ? token.localId : "";
        session.user.role = token.role === "admin" || token.role === "staff" ? token.role : "viewer";
      }
      return session;
    },
  },
});
