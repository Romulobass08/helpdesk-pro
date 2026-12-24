import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { existsSync, readFileSync } from 'node:fs'

export default defineConfig(({ mode }) => {
  const socketOrigin = mode === 'vercel' ? process.env.VITE_SOCKET_ORIGIN : 'http://localhost:3002'
  if (mode === 'vercel' && (!socketOrigin || !/^https:\/\/[a-z0-9.-]+$/i.test(socketOrigin))) {
    throw new Error('Configure VITE_SOCKET_ORIGIN com a origem HTTPS do Render, sem barra final.')
  }
  const configuration = new URL('../vercel.json', import.meta.url)
  if (mode === 'vercel' && existsSync(configuration)) {
    const { rewrites } = JSON.parse(readFileSync(configuration, 'utf8'))
    if (rewrites?.[0]?.source !== '/api/:path*' || rewrites[0].destination !== `${socketOrigin}/api/:path*`) {
      throw new Error('O rewrite /api e VITE_SOCKET_ORIGIN precisam apontar para o mesmo backend.')
    }
  }
  return {
    plugins: [react()],
    envDir: false,
    envPrefix: [],
    build: { license: true },
    define: { 'import.meta.env.VITE_SOCKET_ORIGIN': JSON.stringify(socketOrigin) },
    server: { port: 5175, strictPort: true },
  }
})
