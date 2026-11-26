const socket = io()

const form = document.querySelector('#service-form')
const formMessage = document.querySelector('#form-message')
const statusSocket = document.querySelector('#socket-status')

const container = document.querySelector('#services-container')
const cardTemplate = document.querySelector('#service-card-template')


// Renderizado de servicios
const renderServiceCard = service => {
    const fragment = cardTemplate.content.cloneNode(true)

    fragment.querySelector('.service-card').dataset.id = service.id ?? service._id

    for (const field of ['name', 'description', 'category', 'duration', 'price']) {
        fragment.querySelector(`[data-field="${field}"]`).textContent = service[field]
    }

    const status = fragment.querySelector('[data-field="status"]')
    status.textContent = service.available ? 'Disponible' : 'No disponible'
    status.classList.add(service.available ? 'status-available' : 'status-unavailable')

    return fragment
}


const renderServices = services => {
    if (!services.length) {
        const empty = document.createElement('p')
        empty.id = 'empty-services'
        empty.textContent = 'Todavía no hay servicios registrados.'
        container.replaceChildren(empty)
        return
    }

    container.replaceChildren(...services.map(renderServiceCard))
}




socket.on('connect', () => {
    statusSocket.textContent = 'Conectado con Socket IO'
    statusSocket.className = 'status status-available'
})


socket.on('disconnect', () => {
    statusSocket.textContent = 'Desconectado con Socket IO'
    statusSocket.className = 'status status-unavailable'
})


const cleanFormData = formPayload => {

    const form = new FormData(formPayload)

    return {
        name: form.get('name').trim(),
        description: form.get('description').trim(),
        category: form.get('category').toLowerCase(),
        duration: Number(form.get('duration')),
        price: Number(form.get('price')),
        available: form.get('available') === 'true'
    }
}


// Eventos del servidor
// -> con esto actualizamos los servicios que se encuentran en la base de datos
socket.on('service-updated', renderServices)

// -> nos da el error si es que falla algo 
socket.on('service-error', ({ message }) => {
    formMessage.textContent = message
})

// Creacion del servicio usando el formulario
form?.addEventListener('submit', e => {
    e.preventDefault()

    const data = cleanFormData(form)
    console.log('---> enviando',  data )
    socket.emit('service-created', data)

    formMessage.textContent = ''
    // form.reset()
})

