import { requireDeskUser } from "@/app/lib/desk/auth";
import { signOut } from "@/app/actions/desk-auth";

// Per-user page: never cache.
export const dynamic = "force-dynamic";

export default async function DeskHomePage() {
  const user = await requireDeskUser();

  return (
    <main className="page">
      <header className="page-header desk-header">
        <div>
          <p className="eyebrow">Agent Desk</p>
          <h1 className="page-title">Reports in progress</h1>
        </div>
        <form action={signOut} className="desk-header__account">
          <span className="desk-header__user">
            {user.name}
            {user.role === "owner" ? " · Owner" : ""}
          </span>
          <button type="submit" className="button button--ghost">
            Sign out
          </button>
        </form>
      </header>

      <p className="page-intro">
        Report runs, gates and FLAGs will appear here once the desk runner is connected.
      </p>
    </main>
  );
}
