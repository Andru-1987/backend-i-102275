import app from './app.js'
const PORT = 8080

// incorporar socket io instancia de conexion &  enviamos los mensajes y guardamos los mensajes. le informamos a anuestra app que estamos usando socket io
// mensajes

app.listen(
    PORT,
    () => console.log(`Serving at http://127.0.0.1:${PORT}`)
)

