"use client";

import { useActionState } from "react";
import { signIn, type SignInState } from "@/app/actions/desk-auth";

const initialState: SignInState = { status: "idle" };

export default function DeskLoginPage() {
  const [state, formAction, isPending] = useActionState(signIn, initialState);

  return (
    <main className="page">
      <div className="desk-login">
        <p className="eyebrow">Employees only</p>
        <h1 className="page-title">Agent Desk</h1>
        <p className="page-intro">Sign in with your Capital Notions desk account.</p>

        <form action={formAction} className="form-card desk-login__form">
          <div className="field">
            <label htmlFor="email">Email address</label>
            <input id="email" type="email" name="email" required autoComplete="username" />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              name="password"
              required
              autoComplete="current-password"
            />
          </div>
          <button type="submit" className="button form-card__submit" disabled={isPending}>
            {isPending ? "Signing in…" : "Sign in"}
          </button>
          <p
            className={`form-message${state.status === "error" ? " form-message--error" : ""}`}
            role="status"
          >
            {state.message ?? ""}
          </p>
        </form>
      </div>
    </main>
  );
}
