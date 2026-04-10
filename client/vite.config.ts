import path from "path";
import { defineConfig } from "vite-plus";
import react from "@vitejs/plugin-react";
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  fmt: {},
  lint: { options: { typeAware: true, typeCheck: true } },
  test: {
    include: ["src/**/*.test.ts"],
  },
  plugins: [react(), tailwindcss(),],
  resolve: {
     alias: {
       "@": path.resolve(__dirname, "./src"),
     },
   },
});
