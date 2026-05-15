import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const frontendDir = path.dirname(fileURLToPath(import.meta.url))
const runtimeFile = path.resolve(frontendDir, '..', '.runtime', 'backend.json')
const defaultTarget = { host: '127.0.0.1', port: 5001 }

function readBackendTarget() {
  try {
    const raw = fs.readFileSync(runtimeFile, 'utf-8')
    const parsed = JSON.parse(raw)
    const port = Number(parsed.port)
    if (!Number.isFinite(port) || port < 1024) {
      return defaultTarget
    }
    return {
      host: parsed.host || defaultTarget.host,
      port,
    }
  } catch {
    return defaultTarget
  }
}

function dynamicApiProxy() {
  return {
    name: 'dynamic-api-proxy',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || !req.url.startsWith('/api')) {
          next()
          return
        }

        const target = readBackendTarget()
        const proxyRequest = http.request(
          {
            hostname: target.host,
            port: target.port,
            method: req.method,
            path: req.url,
            headers: {
              ...req.headers,
              host: `${target.host}:${target.port}`,
            },
          },
          (proxyResponse) => {
            res.writeHead(proxyResponse.statusCode || 502, proxyResponse.headers)
            proxyResponse.pipe(res)
          },
        )

        proxyRequest.on('error', () => {
          if (!res.headersSent) {
            res.statusCode = 502
            res.setHeader('Content-Type', 'application/json')
          }
          res.end(JSON.stringify({ message: 'MediFirst backend is unavailable.' }))
        })

        req.pipe(proxyRequest)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), dynamicApiProxy()],
})
