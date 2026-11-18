import { useState } from "react";
import { useNavigate } from "react-router";
import { logout } from "../lib/fanApi";
import { LOGIN_PATH } from "../lib/fanProfileNavigation";
import { useSignedIn } from "../lib/useSignedIn";

/** Log out with an account, Log in without one; the same control in the sidebar and on the Fan Pass. */
export default function AccountButton({ className }: { className: string }) {
  const navigate = useNavigate();
  const signedIn = useSignedIn();
  const [busy, setBusy] = useState(false);
  async function handleLogOut() {
    setBusy(true);
    await logout();
    // A full reload resets every page that read the profile at mount.
    window.location.assign("/home");
  }
  if (!signedIn) return <button type="button" onClick={() => navigate(LOGIN_PATH)} className={className}>Log in</button>;
  return <button type="button" onClick={() => void handleLogOut()} disabled={busy} className={className}>
    {busy ? "Logging out …" : "Log out"}
  </button>;
}
