// Who is signed in, for every screen: read once from the keychain, then changed by signing in, up or out.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { SignInRequest, SignUpRequest } from "@fretwork/shared";
import { signIn, signOut, signUp } from "../../api/client";
import { forgetSession, keepSession, readSession, type Session } from "../../api/session-store";

export type SessionState = { status: "loading" } | { status: "signedOut" } | { status: "signedIn"; email: string };

interface SessionValue {
  state: SessionState;
  signIn(credentials: SignInRequest): Promise<void>;
  signUp(credentials: SignUpRequest): Promise<void>;
  /** Ends the session on the backend when it answers, and always on the phone. */
  signOut(): Promise<void>;
}

const SessionContext = createContext<SessionValue | undefined>(undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    readSession()
      .catch(() => undefined)
      .then((session) => setState(session ? { status: "signedIn", email: session.email } : { status: "signedOut" }));
  }, []);

  const value = useMemo<SessionValue>(() => {
    const start = async (session: Session) => {
      await keepSession(session);
      setState({ status: "signedIn", email: session.email });
    };
    return {
      state,
      signIn: async (credentials) => start(await signIn(credentials)),
      signUp: async (credentials) => start(await signUp(credentials)),
      signOut: async () => {
        await signOut().catch(() => undefined);
        await forgetSession();
        setState({ status: "signedOut" });
      },
    };
  }, [state]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession needs a SessionProvider above it.");
  return value;
}
