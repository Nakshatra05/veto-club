import { createRoot } from "react-dom/client";
import { Header, Home, Footer } from "./home";
import "./styles.css";
import { Workspace } from "./workspace";
import "./upgrade.css";
if (import.meta.env.PROD && "serviceWorker" in navigator)
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("/sw.js").catch(() => {}),
  );
createRoot(document.getElementById("root")!).render(
  <>
    <Header />
    {location.pathname === "/" ? <Home /> : <Workspace />}
    <Footer />
  </>,
);
