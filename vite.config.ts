import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('react')) return 'vendor-react';
              if (id.includes('supabase')) return 'vendor-supabase';
              if (id.includes('i18next')) return 'vendor-i18n';
              if (id.includes('lucide-react')) return 'vendor-icons';
              if (id.includes('papaparse') || id.includes('jspdf') || id.includes('file-saver')) return 'vendor-export';
              return 'vendor';
            }
          },
        },
      },
    },
}));
