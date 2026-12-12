import { createRoot } from "react-dom/client";
import { Header, Home, Footer } from "./home";
import "./styles.css";
import { Workspace } from "./workspace";
createRoot(document.getElementById("root")!).render(
  <>
    <Header />
    {location.pathname === "/" ? <Home /> : <Workspace />}
    <Footer />
  </>,
);
