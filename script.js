/* =============================================================
   SCRIPT – Álbum de recuerdos
   El álbum avanza ÚNICAMENTE con el botón "Siguiente":
   no hay avance automático, ni con teclado, ni deslizando.
   ============================================================= */

/* ---------- Configuración ---------- */
const CONFIG = {
  // Cantidad de pétalos cayendo a la vez (bájalo si un celular va lento)
  maxPetalos: 16,
  // Volumen de la música de fondo (0 a 1)
  volumenMusica: 0.5,
};

/* ---------- Utilidades ---------- */
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const azar = (min, max) => Math.random() * (max - min) + min;
const pocoMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* =============================================================
   1. FONDO: partículas doradas y rosadas que titilan (canvas)
   ============================================================= */
const Fondo = (() => {
  const lienzo = $("#fondo");
  const ctx = lienzo.getContext("2d");
  let ancho, alto, particulas = [];

  function ajustar() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ancho = window.innerWidth;
    alto = window.innerHeight;
    lienzo.width = ancho * dpr;
    lienzo.height = alto * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cantidad = Math.round(Math.min(100, (ancho * alto) / 13000));
    particulas = Array.from({ length: cantidad }, () => ({
      x: azar(0, ancho),
      y: azar(0, alto),
      r: azar(0.6, 2.2),
      vy: azar(-0.3, -0.06),
      vx: azar(-0.12, 0.12),
      fase: azar(0, Math.PI * 2),
      velFase: azar(0.01, 0.035),
      color: Math.random() < 0.6 ? "255, 231, 163" : "255, 190, 205",
    }));
  }

  function dibujar() {
    ctx.clearRect(0, 0, ancho, alto);
    for (const p of particulas) {
      p.fase += p.velFase;
      p.x += p.vx + Math.sin(p.fase) * 0.18;
      p.y += p.vy;
      if (p.y < -10) {
        p.y = alto + 10;
        p.x = azar(0, ancho);
      }
      const brillo = 0.3 + (Math.sin(p.fase) + 1) * 0.3;
      ctx.fillStyle = `rgba(${p.color}, ${brillo})`;
      ctx.shadowBlur = 8;
      ctx.shadowColor = `rgba(${p.color}, 0.9)`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    requestAnimationFrame(dibujar);
  }

  function iniciar() {
    ajustar();
    window.addEventListener("resize", ajustar);
    if (!pocoMovimiento) requestAnimationFrame(dibujar);
  }

  return { iniciar };
})();

/* =============================================================
   2. PÉTALOS AMARILLOS Y CORAZONCITOS CAYENDO
   ============================================================= */
const Petalos = (() => {
  const contenedor = $("#petalos");
  const simbolos = ["🌼", "🌼", "💛", "✿", "🌼", "💛"];

  function crear() {
    if (document.hidden || contenedor.childElementCount >= CONFIG.maxPetalos) return;

    const p = document.createElement("span");
    p.className = "petalo";
    p.textContent = simbolos[Math.floor(Math.random() * simbolos.length)];
    if (p.textContent === "✿") p.style.color = "#f7c948";
    p.style.left = `${azar(0, 100)}vw`;
    p.style.fontSize = `${azar(12, 26)}px`;
    p.style.animationDuration = `${azar(12, 22)}s`;
    p.style.setProperty("--vaiven", `${azar(-70, 70)}px`);
    p.style.setProperty("--opacidad", azar(0.3, 0.75).toFixed(2));
    p.addEventListener("animationend", () => p.remove());
    contenedor.appendChild(p);
  }

  function iniciar() {
    if (pocoMovimiento) return;
    for (let i = 0; i < 5; i++) setTimeout(crear, i * 400);
    setInterval(crear, 1100);
  }

  return { iniciar };
})();

/* =============================================================
   3. MÚSICA DE FONDO (opcional: archivo musica.mp3)
   ============================================================= */
const Musica = (() => {
  const audio = $("#musica");
  const boton = $("#boton-musica");

  function aviso(texto) {
    let caja = $(".aviso");
    if (!caja) {
      caja = document.createElement("div");
      caja.className = "aviso";
      document.body.appendChild(caja);
    }
    caja.textContent = texto;
    caja.classList.add("visible");
    clearTimeout(caja._t);
    caja._t = setTimeout(() => caja.classList.remove("visible"), 3500);
  }

  function pintar(sonando) {
    boton.classList.toggle("sonando", sonando);
    boton.setAttribute("aria-label", sonando ? "Pausar música" : "Reproducir música");
  }

  async function reproducir(silencioso = false) {
    try {
      audio.volume = CONFIG.volumenMusica;
      await audio.play();
      pintar(true);
    } catch {
      pintar(false);
      if (!silencioso) aviso("🎵 Agrega una canción llamada musica.mp3 en la carpeta del álbum.");
    }
  }

  function pausar() {
    audio.pause();
    pintar(false);
  }

  function iniciar() {
    boton.addEventListener("click", () => (audio.paused ? reproducir() : pausar()));
  }

  return { iniciar, reproducir };
})();

/* =============================================================
   4. PORTADA: la frase aparece palabra por palabra
   ============================================================= */
function prepararPortada() {
  const frase = $("#portada-frase");
  const texto = frase.textContent.trim().replace(/\s+/g, " ");
  frase.setAttribute("aria-label", texto);
  frase.innerHTML = "";

  texto.split(" ").forEach((palabra, i, lista) => {
    const span = document.createElement("span");
    span.className = "palabra";
    span.textContent = palabra;
    span.style.setProperty("--i", i);
    span.setAttribute("aria-hidden", "true");
    frase.appendChild(span);
    if (i < lista.length - 1) frase.appendChild(document.createTextNode(" "));
  });
}

/* =============================================================
   5. NAVEGACIÓN DEL ÁLBUM (solo con "Siguiente")
   ============================================================= */
const Album = (() => {
  const pantallas = $$(".pantalla");
  const progreso = $("#progreso");
  let actual = 0;
  let cambiando = false;

  // Un segmento de progreso por cada pantalla después de la portada
  const segmentos = pantallas.slice(1).map(() => {
    const s = document.createElement("span");
    progreso.appendChild(s);
    return s;
  });

  function actualizarProgreso() {
    progreso.classList.toggle("visible", actual > 0);
    segmentos.forEach((s, i) => s.classList.toggle("hecho", i < actual));
  }

  // Detiene cualquier video de la pantalla que se va
  function detenerVideos(pantalla) {
    pantalla.querySelectorAll("video").forEach((v) => v.pause());
  }

  // Al llegar a un video, empieza desde el inicio (sin sonido, en bucle)
  function iniciarVideos(pantalla) {
    const video = pantalla.querySelector("video");
    if (!video) return;
    video.muted = true;
    video.currentTime = 0;
    video.play().catch(() => {
      /* Si el navegador no deja, se puede tocar el video para iniciarlo */
    });
  }

  function ir(destino) {
    if (cambiando || destino === actual || destino < 0 || destino >= pantallas.length) return;
    cambiando = true;

    const saliente = pantallas[actual];
    const entrante = pantallas[destino];

    detenerVideos(saliente);
    saliente.classList.remove("activa");
    saliente.classList.add("saliendo");

    setTimeout(() => {
      saliente.classList.remove("saliendo");
      window.scrollTo({ top: 0, behavior: "instant" });

      entrante.classList.add("activa");
      actual = destino;
      actualizarProgreso();
      iniciarVideos(entrante);

      // Pequeña pausa para que no se salten pantallas con doble clic
      setTimeout(() => (cambiando = false), 700);
    }, 650);
  }

  function iniciar() {
    // Todos los botones "Siguiente" avanzan una pantalla
    $$(".boton-siguiente").forEach((boton) => {
      boton.addEventListener("click", () => {
        // El primer clic (en la portada) enciende la música si existe
        if (actual === 0) Musica.reproducir(true);
        ir(actual + 1);
      });
    });

    // Volver a empezar desde la portada
    $("#ver-de-nuevo").addEventListener("click", () => ir(0));

    // Los videos no tienen sonido: la canción sigue sonando siempre.
    // Tocar un video lo pausa o lo reanuda.
    $$("video").forEach((video) => {
      video.addEventListener("click", () => (video.paused ? video.play() : video.pause()));
    });

    actualizarProgreso();
  }

  return { iniciar };
})();

/* =============================================================
   INICIO
   ============================================================= */
document.addEventListener("DOMContentLoaded", () => {
  Fondo.iniciar();
  Petalos.iniciar();
  Musica.iniciar();
  prepararPortada();
  Album.iniciar();
});
