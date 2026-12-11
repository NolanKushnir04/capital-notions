import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isDeskPreview } from "@/app/lib/desk/preview";

/**
 * Desk gate: refreshes the Supabase session cookie and sends anyone not
 * signed in to /desk/login. Pages still check `desk_staff` themselves
 * (requireDeskUser), so this is a first filter, not the only one.
 */
export async function proxy(request: NextRequest) {
  // Local preview (dev server + DESK_PREVIEW=1 only): no login.
  if (isDeskPreview()) return NextResponse.next({ request });

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isLogin = request.nextUrl.pathname === "/desk/login";
  if (!user && !isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = "/desk/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/desk", "/desk/:path*"],
};
