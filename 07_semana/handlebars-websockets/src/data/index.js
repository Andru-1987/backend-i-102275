const mensajes = []

export async function getMessages() {
    return mensajes
}

export async function storeMessage({ usuario, texto }) {
    const mensaje = {
        usuario: usuario.trim(),
        texto: texto.trim(),
        hora: new Date().toLocaleTimeString('es-Ar', { hour: '2-digit', minute: '2-digit' })
    }

    mensajes.push(mensaje)
    return mensaje
}

