"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { api, errorText } from "../client";

export function StaffLogin() {
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      await api("staff-signin", { email: fields.get("email"), password: fields.get("password") });
      window.location.replace("/admin/dashboard");
    } catch (problem) {
      setError(errorText(problem));
      setPending(false);
    }
  }

  return <main className="staff-login" aria-labelledby="staff-login-title">
    <section className="staff-login-card">
      <img className="staff-login-logo" src="/favicon.png" width="48" height="48" alt="" />
      <h1 id="staff-login-title">Partnership desk</h1>
      <p>Sign in with your staff account.</p>
      <form method="post" onSubmit={signIn}>
        <label htmlFor="staff-email">Email address</label>
        <input id="staff-email" name="email" type="email" autoComplete="username" autoCapitalize="none" maxLength={254} required />
        <label htmlFor="staff-password">Password</label>
        <div className="staff-password-field">
          <input id="staff-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" maxLength={256} required />
          <button type="button" className="icon-button" aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((current) => !current)}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button button-dark" disabled={pending}>{pending ? "Signing in…" : <>Sign in <ArrowRight size={17} aria-hidden="true" /></>}</button>
      </form>
    </section>
  </main>;
}
