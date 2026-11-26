import app from './app.js'
import { createServer } from 'http'
import { Server } from 'socket.io'
import { storeMessage } from './src/data/index.js'

const PORT = 8080

// incorporar socket io instancia de conexion &  enviamos los mensajes y guardamos los mensajes. le informamos a anuestra app que estamos usando socket io
// mensajes
const httpServer = createServer(app)
const io = new Server(httpServer) // estamos incorporando esta forma de comunicacion 


// que se encargue de hacer las comunicaciones

io.on('connection', socket => {
    console.log(`Cliente conectado con el id: ${socket.id}`)
    // escuchemos mensajes que llegan
    socket.on('mensaje', async ({ usuario, texto }) => {
        
        console.log(`[LOG CHAT] ${usuario} ->  ${texto}`)
        
        if (!usuario?.trim() || !texto?.trim()) return

        socket.data.usuario = usuario.trim()

        const mensaje = await storeMessage({ usuario, texto })

        // enviemos un mensaje
        io.emit('mensaje', mensaje)
    })
    // cuando el usuario se ha desconecado del chat


    socket.on('disconnect', ()=>{
        console.log(`El cliente se ha desconectado: ${socket.id}`);
        
    })

})


httpServer.listen(
    PORT,
    () => console.log(`Serving at http://127.0.0.1:${PORT}`)
)

