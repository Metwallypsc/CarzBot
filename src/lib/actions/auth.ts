"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/auth";

export async function loginAction(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const email = formData.get("email");
  const password = formData.get("password");
  const callbackUrl = formData.get("callbackUrl");

  try {
    await signIn("credentials", {
      audience: "admin",
      email,
      password,
      redirectTo: typeof callbackUrl === "string" && /^\/admin(?:\/[a-zA-Z0-9_-]+)*$/.test(callbackUrl) ? callbackUrl : "/admin",
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return "البريد الإلكتروني أو كلمة المرور غير صحيحة";
    }
    throw error;
  }

  redirect("/admin");
}
