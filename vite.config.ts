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
      chunkSizeWarningLimit: 400,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.match(/react|react-dom|react-router/)) return 'vendor-react';
              if (id.match(/supabase|@supabase/)) return 'vendor-supabase';
              if (id.match(/i18next|react-i18next/)) return 'vendor-i18n';
              if (id.match(/lucide-react/)) return 'vendor-icons';
              if (id.match(/gsap/)) return 'vendor-gsap';
              if (id.match(/papaparse|jspdf|file-saver/)) return 'vendor-export';
              if (id.match(/@tanstack/)) return 'vendor-query';
              if (id.match(/@radix-ui/)) return 'vendor-radix';
              if (id.match(/lodash/)) return 'vendor-lodash';
              if (id.match(/date-fns/)) return 'vendor-datefns';
              if (id.match(/shadcn|@headlessui/)) return 'vendor-shadcn';
              if (id.match(/@emotion|emotion/)) return 'vendor-emotion';
              if (id.match(/@mui|mui/)) return 'vendor-mui';
              if (id.match(/zod/)) return 'vendor-zod';
              if (id.match(/axios/)) return 'vendor-axios';
              // Catch-all: split any remaining large modules by first folder after node_modules
              const match = id.match(/node_modules\/([^/]+)\//);
              if (match) return `vendor-${match[1]}`;
              return 'vendor';
            }
          },
        },
      },
    },
}));
