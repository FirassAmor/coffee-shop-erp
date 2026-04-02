import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    // Path aliases
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
            '@/components': path.resolve(__dirname, './src/components'),
            '@/features': path.resolve(__dirname, './src/features'),
            '@/hooks': path.resolve(__dirname, './src/hooks'),
            '@/lib': path.resolve(__dirname, './src/lib'),
            '@/services': path.resolve(__dirname, './src/services'),
            '@/store': path.resolve(__dirname, './src/store'),
            '@/types': path.resolve(__dirname, './src/types'),
            '@/utils': path.resolve(__dirname, './src/utils'),
        },
    },
    // Development server
    server: {
        port: 5173,
        host: true, // Listen on all addresses (needed for Docker)
        proxy: {
            // Proxy API requests to backend during development (when using relative URLs)
            '/api': {
                target: 'http://localhost:8083',
                changeOrigin: true,
                secure: false,
            },
            '/admin/api': {
                target: 'http://localhost:8083',
                changeOrigin: true,
                secure: false,
            },
            // Proxy WebSocket connections
            '/ws': {
                target: 'ws://localhost:8083',
                ws: true,
                changeOrigin: true,
            },
        },
    },
    // Build configuration
    build: {
        outDir: 'dist',
        sourcemap: true,
        // Rollup options for code splitting
        rollupOptions: {
            output: {
                manualChunks: {
                    vendor: ['react', 'react-dom', 'react-router-dom'],
                    query: ['@tanstack/react-query'],
                    forms: ['react-hook-form', 'zod', '@hookform/resolvers'],
                    ui: ['lucide-react', 'clsx', 'tailwind-merge'],
                },
            },
        },
        // Chunk size warning limit
        chunkSizeWarningLimit: 1000,
    },
    // Preview server (for production builds)
    preview: {
        port: 3003,
        host: true,
    },
    // Optimize dependencies
    optimizeDeps: {
        include: [
            'react',
            'react-dom',
            'react-router-dom',
            '@tanstack/react-query',
            'zustand',
            'axios',
            'zod',
        ],
    },
    // Environment variable prefix
    envPrefix: 'VITE_',
    // CSS configuration
    css: {
        devSourcemap: true,
    },
});
