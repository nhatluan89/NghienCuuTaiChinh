import { useEffect, useState } from "react";
import { PublicPortal } from "./components/PublicPortal";
import { AdminDashboard } from "./components/AdminDashboard";

export function App() {
  const [path, setPath] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = (nextPath: string) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, "", nextPath);
      setPath(nextPath);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (path.startsWith("/admin")) {
    return <AdminDashboard onNavigate={navigate} />;
  }

  return <PublicPortal currentPath={path} onNavigate={navigate} />;
}

export default App;
