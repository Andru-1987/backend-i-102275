const socket = io();

const lista = document.getElementById('mensajes');
const form = document.getElementById('form');
const inputUsuario = document.getElementById('usuario');
const inputTexto = document.getElementById('texto');

function agregarMensaje({ usuario, texto, hora }) {
    const li = document.createElement('li');

    const nombre = document.createElement('strong');
    nombre.textContent = usuario;

    const horaEl = document.createElement('small');
    horaEl.textContent = hora;

    // append con strings crea nodos de texto: no interpreta HTML
    li.append(nombre, ' ', horaEl, `: ${texto}`);
    lista.appendChild(li);
    lista.scrollTop = lista.scrollHeight;
}

form.addEventListener('submit', (e) => {
    e.preventDefault();

    socket.emit('mensaje', {
        usuario: inputUsuario.value,
        texto: inputTexto.value,
    });

    inputTexto.value = '';
    inputTexto.focus();
});

socket.on('mensaje', agregarMensaje);

// Al cargar, mostrar el final del historial
lista.scrollTop = lista.scrollHeight;