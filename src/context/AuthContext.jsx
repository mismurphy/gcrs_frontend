import { createContext, useContext, useEffect, useState } from "react";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userRights, setUserRights] = useState([]); // <-- store rights in memory

  const validateToken = async () => {
    const token = localStorage.getItem("authToken");
    const baseURL = import.meta.env.VITE_API_URL;

    if (!token) {
      setIsAuthenticated(false);
      setUserRights([]);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${baseURL}/api/auth/token-validation`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json(); 
        setIsAuthenticated(true);
        setUserRights(data.user.rights || []);
      } else {
        // localStorage.removeItem("authToken");
        // setIsAuthenticated(false);
        // setUserRights([]);
      }
    } catch (err) {
      console.error("Token validation failed:", err);
      // setIsAuthenticated(false);
      // setUserRights([]);
      // localStorage.removeItem("authToken");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    validateToken();
  }, []);

  // Call this on login to set token and rights
  const login = (token, rights = []) => {
    localStorage.setItem("authToken", token); 
    setIsAuthenticated(true);
    setUserRights(rights); 
  };

  const updateRights = (rights = []) => {
    setUserRights(rights);
  };

  const logout = () => {
    localStorage.removeItem("authToken");
    setIsAuthenticated(false);
    setUserRights([]);
  };

  return (
    <AuthContext.Provider
      value={{ isAuthenticated, userRights, login, updateRights, logout, loading, validateToken, setUserRights}}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuthContext must be used within AuthProvider");
  return context;
};


