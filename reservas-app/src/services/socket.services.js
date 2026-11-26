import { Server } from 'socket.io'
import { servicesService, bookingsService } from './index.js'

let io = null


export const initSocket = httpServer => {
    io = new Server(httpServer)

    io.on('connection', async socket => {

        console.log(`[SocektLog] -> ID ${socket.id}`)

        socket.on('service-created', async data => {
            try {
                await servicesService.createService(data)
                await broadcastServices()
            } catch (error) {
                socket.emit('service-error', { message: error.message })
            }
        })
        socket.on('disconnect', () => { console.log(`Client Disconnected ${socket.id}`) })
    })


    return io
}


export const getIO = () => io

export const broadcastServices = async () => {
    if (!io) return

    const services = await servicesService.getServices()
    io.emit('service-updated', services)
}

