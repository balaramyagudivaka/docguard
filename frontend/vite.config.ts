import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite runs the React app during development (http://localhost:5173) and builds it for deployment.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
});
