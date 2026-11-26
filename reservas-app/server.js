import { createServer } from 'http'

import app from './app.js'
import config from './src/config/env.config.js'
import mongoConnect from './src/tools/mongo.connection.js'
import { initSocket } from './src/services/socket.services.js'


async function bootstrap() {
    await mongoConnect()

    const httpServer = createServer(app)
    const io = initSocket(httpServer)

    httpServer.listen(
        config.port,
        () => console.log(`Server listening at http://127.0.0.1:${config.port}`)
    )

    const gracefulShutdown = (signal) => {
        console.log(`Received ${signal}, shutting down gracefully...`)
        io.close(() => {
            console.log('Socket closed')
            process.exit(0)
        })
        httpServer.close(() => {
            console.log('HTTP server closed')
            process.exit(0)
        })
    }

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
    process.on('SIGINT', () => gracefulShutdown('SIGINT'))
}


bootstrap()
    .catch((error) => {
        console.error('Error during server bootstrap:', error)
        process.exit(1)
    })