const slides = document.querySelectorAll('.slide');
const puntos = document.querySelectorAll('.punto');
const INTERVALO = 4000;

let actual = 0;
let timer;

function mostrar(indice) {
    slides[actual].classList.remove('activo');
    puntos[actual].classList.remove('activo');
    actual = indice;
    slides[actual].classList.add('activo');
    puntos[actual].classList.add('activo');
}

function siguiente() {
    mostrar((actual + 1) % slides.length);
}

function iniciar() {
    timer = setInterval(siguiente, INTERVALO);
}

puntos.forEach((punto) => {
    punto.addEventListener('click', () => {
        clearInterval(timer);
        mostrar(Number(punto.dataset.indice));
        iniciar();
    });
});

if (slides.length > 1) iniciar();