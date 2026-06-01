import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // 单文件构建：所有动态 import 合并进主包，配合 scripts/inline.mjs
    // 把 JS/CSS 内联进 index.html，使桌面版可用 html= 字符串加载（无需本地服务）。
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
  server: {
    port: 3000,
  },
});
