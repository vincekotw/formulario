document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("entrevista-form");
  const selectSegmento = document.getElementById("segmento");
  const seccionesEspecificas = document.querySelectorAll(".segmento-especifico");
  const btnEnviar = document.getElementById("btn-enviar");
  const mensajeEstado = document.getElementById("mensaje-estado");

  // --- Lógica condicional: mostrar solo la sección del segmento elegido ---
  function actualizarSeccionesPorSegmento() {
    const seleccion = selectSegmento.value;

    // Si el consentimiento es "No", no tiene sentido seguir mostrando secciones
    const consentimiento = form.querySelector('[name="consentimiento"]').value;
    if (consentimiento === "No") {
      seccionesEspecificas.forEach(sec => (sec.style.display = "none"));
      return;
    }

    seccionesEspecificas.forEach(sec => {
      if (sec.dataset.segmento === seleccion) {
        sec.style.display = "block";
      } else {
        sec.style.display = "none";
      }
    });
  }

  selectSegmento.addEventListener("change", actualizarSeccionesPorSegmento);
  form.querySelector('[name="consentimiento"]').addEventListener("change", actualizarSeccionesPorSegmento);

  // Ejecutar al cargar para asegurar estado inicial
  actualizarSeccionesPorSegmento();

  // --- Envío con Formspree usando fetch (sin recargar la página) ---
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    // Validación manual mínima: si consentimiento = "No", no enviar
    const consentimiento = form.querySelector('[name="consentimiento"]').value;
    if (consentimiento === "No") {
      mensajeEstado.textContent = "Si no acepta participar, no es necesario enviar el formulario.";
      mensajeEstado.className = "error";
      return;
    }

    btnEnviar.disabled = true;
    btnEnviar.textContent = "Enviando…";
    mensajeEstado.textContent = "";

    const formData = new FormData(form);

    try {
      const respuesta = await fetch(form.action, {
        method: "POST",
        body: formData,
        headers: { Accept: "application/json" }
      });

      if (respuesta.ok) {
        mensajeEstado.textContent = "✅ Entrevista enviada correctamente. ¡Gracias por participar!";
        mensajeEstado.className = "exito";
        form.reset();
        actualizarSeccionesPorSegmento(); // ocultar secciones tras reset
      } else {
        const data = await respuesta.json();
        mensajeEstado.textContent = "❌ Error: " + (data.error || "No se pudo enviar. Inténtalo de nuevo.");
        mensajeEstado.className = "error";
      }
    } catch (error) {
      mensajeEstado.textContent = "❌ Error de conexión. Revisa tu internet e inténtalo de nuevo.";
      mensajeEstado.className = "error";
    } finally {
      btnEnviar.disabled = false;
      btnEnviar.textContent = "Enviar entrevista";
    }
  });
});
