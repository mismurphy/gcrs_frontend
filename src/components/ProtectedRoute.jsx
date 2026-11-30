import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";
import { useEffect, useMemo, useState } from "react";
import menuItems from "menu-items";
import Unauthorised from "./Unauthorised";


const hasAccessToPath = (path, items, userRights) => {
  for (const item of items) {
    if (item.url && path.toLowerCase().startsWith(item.url.toLowerCase())) {
      if (!item.rights || item.rights.some((r) => userRights.includes(r))) {
        return true;
      }
      return false;
    }
    if (item.children && hasAccessToPath(path, item.children, userRights)) {
      return true;
    }
  }
  return false;
};

export default function ProtectedRoute() {
  const { isAuthenticated, loading, validateToken, userRights } = useAuthContext();
  const location = useLocation();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const check = async () => {
      setChecking(true);
      await validateToken();
      setChecking(false);
    };
    check();
  }, []);


  const hasAccess = useMemo(() => {
    if (!userRights) return false;
    if(location.pathname === '/profile' || location.pathname === '/change-password'){
      return <Outlet/>
    }
    return hasAccessToPath(location.pathname, menuItems.items, userRights);
  }, [location.pathname, userRights]);


  if (loading || checking) return <div>Loading....</div>;

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  
  if (!hasAccess) {
   return <Unauthorised />;
  }

  return <Outlet />;
}

