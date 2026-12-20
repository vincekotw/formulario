document.addEventListener("DOMContentLoaded", () => {
  // ==================== Referencias ====================
  const form = document.getElementById("entrevista-form");
  const selectSegmento = document.getElementById("segmento");
  const selectConsentimiento = form.querySelector('[name="consentimiento"]');
  const consentMessage = document.getElementById("consent-message");
  const btnPrev = document.getElementById("btn-prev");
  const btnNext = document.getElementById("btn-next");
  const btnEnviar = document.getElementById("btn-enviar");
  const pageIndicator = document.getElementById("page-indicator");
  const mensajeEstado = document.getElementById("mensaje-estado");

  // ==================== Estado de paginación ====================
  let currentPageIndex = 0;

  // ==================== Utilidades ====================
  function getActiveSegment() {
    return selectSegmento.value;
  }

  /**
   * Devuelve las secciones que forman parte del flujo actual:
   * - Las secciones no específicas siempre.
   * - Las específicas, solo si su data-segmento coincide con el segmento elegido.
   */
  function getPagesInFlow() {
    return Array.from(document.querySelectorAll(".form-section")).filter((section) => {
      if (!section.classList.contains("segmento-especifico")) return true;
      return section.dataset.segmento === getActiveSegment();
    });
  }

  // ==================== Renderizado de página ====================
  function renderPage() {
    const pages = getPagesInFlow();
    if (pages.length === 0) return;

    // Ajustar índice si quedó fuera de rango (ej. tras cambiar segmento)
    if (currentPageIndex < 0) currentPageIndex = 0;
    if (currentPageIndex >= pages.length) currentPageIndex = pages.length - 1;

    // Ocultar todas las secciones
    document.querySelectorAll(".form-section").forEach((sec) => {
      sec.style.display = "none";
    });

    // Mostrar solo la actual
    pages[currentPageIndex].style.display = "block";

    // Actualizar UI de navegación
    pageIndicator.textContent = `${currentPageIndex + 1} / ${pages.length}`;

    btnPrev.style.display = currentPageIndex === 0 ? "none" : "inline-block";

    const isLast = currentPageIndex === pages.length - 1;
    btnNext.style.display = isLast ? "none" : "inline-block";
    btnEnviar.style.display = isLast ? "inline-block" : "none";

    // Scroll al inicio
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ==================== Validación ====================
  function validateSection(section) {
    const requiredFields = section.querySelectorAll("[required]");
    for (const field of requiredFields) {
      // Los hidden no participan en validación nativa; los ignoramos.
      if (field.type === "hidden") continue;
      if (!field.checkValidity()) {
        field.reportValidity();
        return false;
      }
    }
    return true;
  }

  function validateAllInFlow() {
    const pages = getPagesInFlow();
    for (let i = 0; i < pages.length; i++) {
      if (!validateSection(pages[i])) {
        currentPageIndex = i;
        renderPage();
        return false;
      }
    }
    return true;
  }

  // ==================== Navegación ====================
  btnPrev.addEventListener("click", () => {
    currentPageIndex--;
    renderPage();
  });

  btnNext.addEventListener("click", () => {
    const pages = getPagesInFlow();
    if (!validateSection(pages[currentPageIndex])) return;
    currentPageIndex++;
    renderPage();
  });

  // ==================== Consentimiento ====================
  selectConsentimiento.addEventListener("change", () => {
    if (selectConsentimiento.value === "No") {
      consentMessage.style.display = "block";
      btnNext.disabled = true;
    } else {
      consentMessage.style.display = "none";
      btnNext.disabled = false;
    }
  });

  // ==================== Cambio de segmento ====================
  selectSegmento.addEventListener("change", () => {
    // Al cambiar de segmento, el flujo de páginas cambia.
    // Mantenemos currentPageIndex y dejamos que renderPage lo ajuste.
    renderPage();
  });

  // ==================== SortableJS (7.2 y 7.3) ====================
  function updateHiddenInput(list) {
    const items = Array.from(list.querySelectorAll("li"));
    const order = items
      .map((li, i) => `${i + 1}. ${li.dataset.value}`)
      .join(" | ");
    const hiddenInput = document.getElementById(list.dataset.hiddenInput);
    if (hiddenInput) hiddenInput.value = order;
  }

  function renumberList(list) {
    list.querySelectorAll("li").forEach((li, i) => {
      const numEl = li.querySelector(".item-number");
      if (numEl) numEl.textContent = i + 1;
    });
  }

  function initSortableLists() {
    const lists = document.querySelectorAll(".sortable-list");
    const sortableAvailable = typeof Sortable !== "undefined";

    lists.forEach((list) => {
      // Poblar el hidden input con el orden inicial (por si Sortable falla)
      updateHiddenInput(list);

      if (sortableAvailable) {
        new Sortable(list, {
          animation: 150,
          ghostClass: "sortable-ghost",
          chosenClass: "sortable-chosen",
          onEnd: () => {
            renumberList(list);
            updateHiddenInput(list);
          }
        });
      } else {
        // Fallback si el CDN de Sortable no cargó: convertimos cada ítem
        // en un select para que el usuario pueda elegir la posición.
        console.warn("SortableJS no cargó. Usando selects de respaldo.");
        list.querySelectorAll("li").forEach((li) => {
          const sel = document.createElement("select");
          sel.className = "fallback-order-select";
          for (let i = 1; i <= list.children.length; i++) {
            const opt = document.createElement("option");
            opt.value = i;
            opt.textContent = i;
            if (i === Array.from(list.children).indexOf(li) + 1) opt.selected = true;
            sel.appendChild(opt);
          }
          sel.addEventListener("change", () => {
            // Reordenar moviendo el li a la posición elegida
            const targetIndex = parseInt(sel.value, 10) - 1;
            const currentIndex = Array.from(list.children).indexOf(li);
            if (targetIndex !== currentIndex) {
              const refNode = list.children[targetIndex];
              if (currentIndex < targetIndex) {
                list.insertBefore(li, refNode.nextSibling);
              } else {
                list.insertBefore(li, refNode);
              }
              renumberList(list);
              updateHiddenInput(list);
            }
          });
          li.querySelector(".drag-handle").replaceWith(sel);
        });
      }
    });
  }

  initSortableLists();

  // ==================== Envío a Apps Script ====================
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    // Validar consentimiento
    if (selectConsentimiento.value === "No") {
      mensajeEstado.textContent =
        "Si no acepta participar, no es necesario enviar el formulario.";
      mensajeEstado.className = "error";
      return;
    }

    // Validar todas las páginas del flujo
    if (!validateAllInFlow()) {
      mensajeEstado.textContent =
        "Por favor complete todos los campos obligatorios (*).";
      mensajeEstado.className = "error";
      return;
    }

    btnEnviar.disabled = true;
    btnEnviar.textContent = "Enviando…";
    mensajeEstado.textContent = "";
    mensajeEstado.className = "";

    const formData = new FormData(form);
    const urlEncodedData = new URLSearchParams(formData);

    try {
      await fetch(form.action, {
        method: "POST",
        mode: "no-cors",
        body: urlEncodedData
      });

      mensajeEstado.textContent =
        "✅ Entrevista enviada correctamente. ¡Gracias por participar!";
      mensajeEstado.className = "exito";

      // Resetear y volver a la primera página
      form.reset();
      currentPageIndex = 0;
      // Re-poblar los hidden inputs de las listas arrastrables
      document.querySelectorAll(".sortable-list").forEach(updateHiddenInput);
      document.querySelectorAll(".sortable-list").forEach(renumberList);
      consentMessage.style.display = "none";
      btnNext.disabled = false;
      renderPage();

    } catch (error) {
      mensajeEstado.textContent =
        "❌ Error de conexión. Revisa tu internet e inténtalo de nuevo.";
      mensajeEstado.className = "error";
    } finally {
      btnEnviar.disabled = false;
      btnEnviar.textContent = "Enviar entrevista";
    }
  });

  // ==================== Arranque ====================
  renderPage();
});
