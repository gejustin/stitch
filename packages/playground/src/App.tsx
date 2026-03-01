import { useState, useEffect, useCallback } from "react";
import { Dashboard } from "./views/Dashboard";
import { ComponentDetail } from "./views/ComponentDetail";

export function App() {
  const [route, setRoute] = useState(() => {
    const hash = window.location.hash.slice(1);
    return hash || "/";
  });

  const navigate = useCallback((path: string) => {
    window.location.hash = path;
    setRoute(path);
  }, []);

  useEffect(() => {
    const handler = () => setRoute(window.location.hash.slice(1) || "/");
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);

  const componentMatch = route.match(/^\/component\/(.+)$/);
  if (componentMatch) {
    return <ComponentDetail name={componentMatch[1]} navigate={navigate} />;
  }

  return <Dashboard navigate={navigate} />;
}
