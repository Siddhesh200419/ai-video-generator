"use client";
import React, { useContext, useEffect, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { onAuthStateChanged } from "firebase/auth";
import { Toaster } from "react-hot-toast";
import { auth } from "@/config/firebaseConfig";
import { AuthContext } from "@/_context/Authcontext";
import { CreationProvider } from "@/_context/CreationContext";
import { useCreditBalance } from "@/hooks/useCreditBalance";
import { queryClient } from "@/lib/queryClient";

function CreditBalance({ user, setUser, children }) {
  const creditBalance = useCreditBalance(user?.id);
  return (
    <AuthContext.Provider value={{ user, setUser, ...creditBalance }}>
      {children}
    </AuthContext.Provider>
  );
}

function Provider({ children }) {
  const [user, setUser] = useState();

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser ? undefined : null);
      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdToken();
          const resp = await fetch("/api/v1/users/me", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              name: firebaseUser?.displayName || firebaseUser?.email?.split("@")[0],
              pictureURL: firebaseUser?.photoURL,
            }),
          });
          if (!resp.ok) throw new Error("Unable to sync account");
          const result = await resp.json();
          if (active && auth.currentUser === firebaseUser) setUser(result);
        } catch (err) {
          console.error("Error syncing user:", err);
          if (!active || auth.currentUser !== firebaseUser) return;
          setUser({
            email: firebaseUser?.email,
            name: firebaseUser?.displayName || firebaseUser?.email?.split("@")[0],
            pictureURL: firebaseUser?.photoURL,
          });
        }
      } else {
        setUser(null);
        queryClient.clear();
      }
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <div>
        <CreditBalance user={user} setUser={setUser}>
          <CreationProvider>
            <NextThemesProvider
              attribute="class"
              defaultTheme="dark"
              enableSystem
              disableTransitionOnChange
            >
              {children}
              <Toaster
                position="top-center"
                toastOptions={{
                  duration: 4000,
                  style: {
                    background: "var(--card)",
                    color: "var(--foreground)",
                    border: "1px solid var(--border)",
                    borderRadius: "12px",
                    boxShadow: "none",
                  },
                }}
              />
            </NextThemesProvider>
          </CreationProvider>
        </CreditBalance>
      </div>
    </QueryClientProvider>
  );
}

export const useAuthContext = () => {
  const context = useContext(AuthContext);
  return context;
};

export default Provider;
