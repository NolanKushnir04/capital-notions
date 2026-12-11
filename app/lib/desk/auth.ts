import { redirect } from "next/navigation";
import { createDeskClient } from "@/app/lib/supabase/server";
import { isDeskPreview, PREVIEW_USER } from "./preview";

export type DeskRole = "owner" | "staff";

export type DeskUser = {
  id: string;
  email: string;
  name: string;
  role: DeskRole;
};

/**
 * The signed-in employee, or null. A Supabase account alone is not enough:
 * the user must also have a row in `desk_staff`.
 */
export async function getDeskUser(): Promise<DeskUser | null> {
  if (isDeskPreview()) return PREVIEW_USER;
  const supabase = await createDeskClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: staff } = await supabase
    .from("desk_staff")
    .select("name, role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!staff) return null;

  return {
    id: user.id,
    email: user.email ?? "",
    name: staff.name,
    role: staff.role as DeskRole,
  };
}

/** Use at the top of every desk page and desk server action. */
export async function requireDeskUser(): Promise<DeskUser> {
  const user = await getDeskUser();
  if (!user) redirect("/desk/login");
  return user;
}
