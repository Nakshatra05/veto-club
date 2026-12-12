import { useEffect, useState } from "react";
import { Moon, Sun, Download } from "lucide-react";
export function Mode() {
  const [dark, set] = useState(localStorage.getItem("club.theme") === "dark");
  useEffect(() => {
    document.documentElement.dataset.mode = dark ? "dark" : "light";
    localStorage.setItem("club.theme", dark ? "dark" : "light");
  }, [dark]);
  return (
    <button
      className="mode"
      aria-label={dark ? "Light mode" : "Dark mode"}
      onClick={() => set(!dark)}
    >
      {dark ? <Sun size={21} /> : <Moon size={21} />}
    </button>
  );
}
export function Install() {
  const [prompt, save] = useState<any>();
  useEffect(() => {
    function ready(e: Event) {
      e.preventDefault();
      save(e);
    }
    window.addEventListener("beforeinstallprompt", ready);
    return () => window.removeEventListener("beforeinstallprompt", ready);
  }, []);
  return prompt ? (
    <button
      className="icon"
      onClick={async () => {
        await prompt.prompt();
        save(undefined);
      }}
    >
      <Download size={16} />
      Install
    </button>
  ) : null;
}
