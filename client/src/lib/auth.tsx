import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

interface User {
  id: string;
  username: string;
  email: string;
  name: string;
  major: string | null;
  courseCount: number | null;
  level: number;
  xp: number;
  studyStreak: number;
  darkMode: boolean;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (user: User, token: string) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    // Check for existing token in localStorage
    const storedToken = localStorage.getItem("taskly_token");
    const storedUser = localStorage.getItem("taskly_user");

    if (storedToken && storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        console.log("Restoring authentication from localStorage:", parsedUser.username);
        setToken(storedToken);
        setUser(parsedUser);
      } catch (error) {
        console.log("Invalid stored data, clearing and auto-logging in...");
        // Invalid stored data, clear it and auto-login
        localStorage.removeItem("taskly_token");
        localStorage.removeItem("taskly_user");
        autoLogin();
      }
    } else {
      console.log("No stored authentication, auto-logging in...");
      // Auto-login for development purposes
      autoLogin();
    }
  }, []);

  const autoLogin = async () => {
    try {
      console.log("Attempting auto-login...");
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "alex.chen@university.edu",
          password: "password123"
        }),
      });

      if (response.ok) {
        const data = await response.json();
        console.log("Auto-login successful:", data.user);
        login(data.user, data.token);
      } else {
        console.error("Auto-login failed - response not ok:", response.status);
      }
    } catch (error) {
      console.error("Auto-login failed:", error);
    }
  };

  const login = (userData: User, authToken: string) => {
    console.log("Logging in user:", userData.username, "with token:", authToken.substring(0, 20) + "...");
    setUser(userData);
    setToken(authToken);
    localStorage.setItem("taskly_token", authToken);
    localStorage.setItem("taskly_user", JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("taskly_token");
    localStorage.removeItem("taskly_user");
    queryClient.clear(); // Clear all cached data
  };

  const value = {
    user,
    token,
    login,
    logout,
    isAuthenticated: !!user && !!token,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}