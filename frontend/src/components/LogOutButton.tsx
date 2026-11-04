import { useState } from "react";
import { isSignedIn, logout } from "../lib/fanApi";

/** Shown only after logging in to an account; guests have nothing to log out of. */
export default function LogOutButton({ className }: { className: string }) {
  const [busy, setBusy] = useState(false);
  if (!isSignedIn()) return null;
  async function handleLogOut() {
    setBusy(true);
    await logout();
    // A full reload resets every page that read the profile at mount.
    window.location.assign("/home");
  }
  return <button type="button" onClick={() => void handleLogOut()} disabled={busy} className={className}>
    {busy ? "Logging out …" : "Log out"}
  </button>;
}
