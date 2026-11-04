import { useEffect, useState } from "react";
import { fetchFan, isSignedIn } from "./fanApi";

/** Whether the fan is logged in to an account: the stored flag at once, then the backend's answer. */
export function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(isSignedIn);
  useEffect(() => {
    let active = true;
    // fetchFan updates the flag; a network error leaves it as it was.
    void fetchFan().then(() => { if (active) setSignedIn(isSignedIn()); });
    return () => { active = false; };
  }, []);
  return signedIn;
}
