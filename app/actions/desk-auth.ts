"use server";

import { redirect } from "next/navigation";
import { createDeskClient } from "@/app/lib/supabase/server";

export type SignInState = { status: "idle" | "error"; message?: string };

export async function signIn(
  _prevState: SignInState,
  formData: FormData
): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return { status: "error", message: "Enter your email and password." };
  }

  const supabase = await createDeskClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return { status: "error", message: "Email or password is incorrect." };
  }

  // Signed in, but only listed employees may use the desk.
  const { data: staff } = await supabase
    .from("desk_staff")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!staff) {
    await supabase.auth.signOut();
    return { status: "error", message: "This account does not have desk access." };
  }

  redirect("/desk");
}

export async function signOut() {
  const supabase = await createDeskClient();
  await supabase.auth.signOut();
  redirect("/desk/login");
}
