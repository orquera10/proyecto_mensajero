import express from 'express'
import http from 'node:http'
import { Server as SocketIOServer } from 'socket.io'
import cors from 'cors'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { config } from './config.js'
import { initDb } from './db.js'
import { initSocketIO } from './socket.js'
import { authRouter } from './routes/authRoutes.js'
import { sectorRouter } from './routes/sectorRoutes.js'
import { userRouter } from './routes/userRoutes.js'
import { messageRouter } from './routes/messageRoutes.js'
import { adminRouter } from './routes/adminRoutes.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.join(__dirname, '..', 'public')
const clientDistDir = fs.existsSync(path.join(__dirname, '..', '..', 'dist'))
  ? path.join(__dirname, '..', '..', 'dist')
  : path.join(__dirname, '..', 'dist')

const app = express()
const server = http.createServer(app)

// Initialize Socket.IO
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
  maxHttpBufferSize: 1e8, // 100 MB buffer
  pingTimeout: 20000,
  pingInterval: 10000,
})

app.set('io', io)

// Middlewares
app.use(cors())
app.use(express.json())

// Middleware para descargas desde /uploads con soporte de nombre original (?name=... y ?download=1)
app.get('/uploads/:filename', (req, res, next) => {
  const customName = req.query.name ? String(req.query.name).trim() : null
  const forceDownload = req.query.download === '1' || req.query.download === 'true'

  if (customName || forceDownload) {
    const safeFilename = path.basename(req.params.filename)
    const filePath = path.join(config.uploadDir, safeFilename)

    if (!fs.existsSync(filePath)) {
      return res.status(404).send('Archivo no encontrado')
    }

    const downloadName = customName || safeFilename
    const asciiFallback = downloadName.replace(/[^\w.-]/g, '_')
    const encodedName = encodeURIComponent(downloadName)

    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`
    )
    return res.sendFile(filePath)
  }

  next()
})

// Serve Static Uploaded Files
app.use('/uploads', express.static(config.uploadDir))

// Serve Admin Panel Static Files
app.use('/admin', express.static(publicDir))

// API Routes
app.use('/api/auth', authRouter)
app.use('/api/sectors', sectorRouter)
app.use('/api/users', userRouter)
app.use('/api/messages', messageRouter)
app.use('/api/admin', adminRouter)

// Health Check Endpoint (useful for Coolify health checks)
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Serve Compiled Web Client (SPA) or redirect to Admin
if (fs.existsSync(clientDistDir)) {
  app.use(
    express.static(clientDistDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
          res.setHeader('Pragma', 'no-cache')
          res.setHeader('Expires', '0')
        }
      },
    })
  )
  app.use((req, res, next) => {
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/admin') ||
      req.path.startsWith('/uploads') ||
      req.path.startsWith('/health')
    ) {
      return next()
    }
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate')
      res.setHeader('Pragma', 'no-cache')
      res.setHeader('Expires', '0')
      return res.sendFile(path.join(clientDistDir, 'index.html'))
    }
    next()
  })
} else {
  // Root redirect to Admin Panel if dist is not built
  app.get('/', (_req, res) => {
    res.redirect('/admin')
  })
}

// Global Error Handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled server error:', err)
  res.status(500).json({ error: 'Error interno en el servidor', details: err.message })
})

// Start Server
async function bootstrap() {
  try {
    await initDb()
    initSocketIO(io)

    server.listen(config.port, '0.0.0.0', () => {
      console.log('========================================================')
      console.log(`🚀 Servidor de Mensajería corriendo en puerto ${config.port}`)
      console.log(`📊 Panel de Administración: http://localhost:${config.port}/admin`)
      console.log(`📁 Directorio de Archivos: ${config.uploadDir}`)
      console.log('========================================================')
    })
  } catch (err) {
    console.error('❌ Error al iniciar el servidor:', err)
    process.exit(1)
  }
}

bootstrap()
