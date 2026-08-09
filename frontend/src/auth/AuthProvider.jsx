import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { UNAUTHORIZED_EVENT } from "../api/client";
import { authService } from "../services/authService";
import { AuthContext } from "./context";


export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] =
    useState(true);
  const [initializationError, setInitializationError] =
    useState(null);

  const restoreSession = useCallback(async () => {
    setIsInitializing(true);
    setInitializationError(null);

    try {
      const session = await authService.getSession();
      setUser(session.user);
    } catch (error) {
      setUser(null);

      if (error?.status !== 401) {
        setInitializationError(
          error?.message
          ?? "Unable to reach the ARGOS API.",
        );
      }
    } finally {
      setIsInitializing(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    function handleUnauthorized() {
      setUser(null);
    }

    window.addEventListener(
      UNAUTHORIZED_EVENT,
      handleUnauthorized,
    );

    return () => {
      window.removeEventListener(
        UNAUTHORIZED_EVENT,
        handleUnauthorized,
      );
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const session = await authService.login(credentials);
    setUser(session.user);
    setInitializationError(null);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(() => ({
    user,
    isInitializing,
    initializationError,
    login,
    logout,
    restoreSession,
  }), [
    initializationError,
    isInitializing,
    login,
    logout,
    restoreSession,
    user,
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
