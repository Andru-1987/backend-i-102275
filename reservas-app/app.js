import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import { engine } from 'express-handlebars'

// Routers
import healthRouter from './src/routes/status.router.js'
import serviceRouter from './src/routes/service.router.js'
import bookingRouter from './src/routes/booking.router.js'
import viewsRouter from './src/routes/views.router.js'

// Middleware
import globalErrorHandler from './src/middleware/errorHandler.js'
import loggerHandler from './src/middleware/loggerHandler.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()


app.use(express.json())
app.use(loggerHandler)

app.engine('handlebars', engine({ defaultLayout: 'main' }))
app.set('view engine', 'handlebars')
app.set('views', path.join(__dirname, 'src/views'))

app.use(express.static(path.join(__dirname, 'src/public')))
app.use('/vendor/handlebars', express.static(path.join(__dirname, 'node_modules/handlebars/dist')))

app.use(healthRouter)

app.use(viewsRouter)
app.use('/api/v1/services', serviceRouter)
app.use('/api/v1/bookings', bookingRouter)

//middleware de salida de tracking de error
app.use(globalErrorHandler)

export default app
