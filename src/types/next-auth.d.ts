import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "admin" | "staff" | "viewer";
    } & DefaultSession["user"];
  }

  interface User {
    role?: "admin" | "staff" | "viewer";
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    localId?: string;
    sessionEpoch?: number;
    role?: "admin" | "staff" | "viewer";
  }
}
