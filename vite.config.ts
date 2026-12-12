import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [
    react(),
    {
      name: "club-local",
      configureServer(server) {
        server.middlewares.use("/api/club", async (req, res) => {
          const { default: handler } = await import("./api/club.ts");
          await handler(req, res);
        });
      },
    },
  ],
  server: {
    fs: { deny: ["**/.env*", "**/.git/**", "**/.club/**", "**/*.key"] },
  },
});
