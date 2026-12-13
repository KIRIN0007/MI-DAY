(() => {
  const album = document.querySelector('[data-memories]');
  if (!album) return;

  album.innerHTML = `
    <form class="memory-form">
      <h3>Guarda un recuerdo</h3>
      <label for="memory-files">Elige una o varias fotos</label>
      <input id="memory-files" type="file" accept="image/*" multiple required disabled>
      <label for="memory-caption">Unas palabras <small>(opcional)</small></label>
      <input id="memory-caption" type="text" maxlength="140" placeholder="Ese día que nos reímos tanto…">
      <button class="button button-primary" type="submit" disabled><span aria-hidden="true">＋</span> Guardar fotos</button>
      <p class="memory-note">Las fotos se guardan en este navegador.</p>
      <p class="memory-status" role="status"></p>
    </form>
    <div class="memory-content">
      <p class="memory-empty" hidden><span aria-hidden="true">♡</span><strong>Tu álbum todavía está vacío</strong>Sube la primera foto para empezar a llenarlo.</p>
      <ul class="memory-gallery" aria-label="Fotos del álbum"></ul>
    </div>
    <dialog class="memory-dialog" aria-labelledby="memory-preview-title">
      <div class="memory-dialog-header">
        <h3 id="memory-preview-title">Recuerdo</h3>
        <form method="dialog"><button type="submit" aria-label="Cerrar foto">×</button></form>
      </div>
      <img class="memory-preview" alt="">
      <a class="memory-download" download="recuerdo-dayana.jpg">Descargar foto ↓</a>
    </dialog>
    <dialog class="memory-confirm" aria-labelledby="memory-confirm-title">
      <form method="dialog">
        <h3 id="memory-confirm-title">¿Quitar esta foto?</h3>
        <p>Se borrará de este álbum en el navegador.</p>
        <div>
          <button class="button" type="submit" value="cancel" autofocus>Cancelar</button>
          <button class="button" type="submit" value="delete">Quitar foto</button>
        </div>
      </form>
    </dialog>
  `;

  const form = album.querySelector('.memory-form');
  const files = form.querySelector('#memory-files');
  const caption = form.querySelector('#memory-caption');
  const submit = form.querySelector('button[type="submit"]');
  const status = album.querySelector('.memory-status');
  const empty = album.querySelector('.memory-empty');
  const list = album.querySelector('.memory-gallery');
  const preview = album.querySelector('.memory-dialog');
  const previewTitle = preview.querySelector('h3');
  const previewImage = preview.querySelector('img');
  const previewDownload = preview.querySelector('.memory-download');
  const confirmation = album.querySelector('.memory-confirm');
  const calendarDate = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'America/Lima' });
  const imageUrls = new Set();
  let database;
  let queuedDeletion;
  let previewUrl;
  let previewTrigger;

  function openAlbum() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('dayana-recuerdos', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Album blocked'));
    });
  }

  function transaction(mode, operation) {
    return new Promise((resolve, reject) => {
      const job = database.transaction('photos', mode);
      const request = operation(job.objectStore('photos'));
      job.oncomplete = () => resolve(request.result);
      job.onabort = () => reject(job.error || request.error);
      job.onerror = () => reject(job.error || request.error);
    });
  }

  async function preparePhoto(file) {
    if (file.size > 40 * 1024 * 1024) throw new Error('oversize');
    const source = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = source;
      await image.decode();
      const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const pixels = canvas.getContext('2d', { alpha: false });
      pixels.fillStyle = '#fff7ec';
      pixels.fillRect(0, 0, canvas.width, canvas.height);
      pixels.drawImage(image, 0, 0, canvas.width, canvas.height);
      const photo = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', .84));
      if (!photo) throw new Error('encoding');
      return photo;
    } finally {
      URL.revokeObjectURL(source);
    }
  }

  function deletePhoto(photo, control) {
    if (typeof confirmation.showModal === 'function') {
      queuedDeletion = { photo, control };
      confirmation.returnValue = '';
      confirmation.showModal();
      return;
    }
    if (window.confirm('¿Quitar esta foto del álbum?')) removePhoto(photo, control);
  }

  async function removePhoto(photo, control) {
    try {
      await transaction('readwrite', (store) => store.delete(photo.id));
      await updateGallery();
      status.textContent = 'Se quitó la foto del álbum.';
      (list.querySelector('button') || files).focus();
    } catch {
      status.textContent = 'No se pudo quitar la foto. Inténtalo de nuevo.';
      control.focus();
    }
  }

  function openPreview(event, photo, link) {
    if (typeof preview.showModal !== 'function' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    previewTrigger = link;
    previewUrl = URL.createObjectURL(photo.image);
    previewImage.src = previewUrl;
    previewImage.alt = photo.caption || 'Foto del álbum';
    previewDownload.href = previewUrl;
    previewTitle.textContent = photo.caption || 'Nuestro recuerdo';
    preview.showModal();
  }

  function photoCard(photo) {
    const item = document.createElement('li');
    const card = document.createElement('figure');
    const link = document.createElement('a');
    const image = document.createElement('img');
    const actions = document.createElement('figcaption');
    const words = document.createElement('p');
    const date = document.createElement('time');
    const remove = document.createElement('button');
    const imageUrl = URL.createObjectURL(photo.image);
    imageUrls.add(imageUrl);
    item.className = 'memory-card';
    link.className = 'memory-photo-link';
    link.href = imageUrl;
    link.target = '_blank';
    link.rel = 'noopener';
    link.setAttribute('aria-label', photo.caption ? `Ampliar foto. ${photo.caption}` : 'Ampliar foto del álbum');
    link.addEventListener('click', (event) => openPreview(event, photo, link));
    image.src = imageUrl;
    image.alt = photo.caption || 'Foto del álbum';
    image.loading = 'lazy';
    image.decoding = 'async';
    words.textContent = photo.caption;
    words.hidden = !photo.caption;
    date.dateTime = new Date(photo.createdAt).toISOString();
    date.textContent = calendarDate.format(photo.createdAt);
    remove.className = 'memory-remove';
    remove.type = 'button';
    remove.textContent = 'Quitar';
    remove.setAttribute('aria-label', photo.caption ? `Quitar foto. ${photo.caption}` : 'Quitar foto del álbum');
    remove.addEventListener('click', () => deletePhoto(photo, remove));
    link.append(image);
    actions.append(words, date, remove);
    card.append(link, actions);
    item.append(card);
    return item;
  }

  async function updateGallery() {
    const photos = await transaction('readonly', (store) => store.getAll());
    imageUrls.forEach((url) => URL.revokeObjectURL(url));
    imageUrls.clear();
    list.replaceChildren(...photos.reverse().map(photoCard));
    empty.hidden = photos.length > 0;
  }

  preview.addEventListener('close', () => {
    previewImage.removeAttribute('src');
    previewDownload.removeAttribute('href');
    URL.revokeObjectURL(previewUrl);
    if (previewTrigger?.isConnected) previewTrigger.focus();
  });

  confirmation.addEventListener('close', () => {
    if (!queuedDeletion) return;
    const { photo, control } = queuedDeletion;
    queuedDeletion = null;
    if (confirmation.returnValue === 'delete') removePhoto(photo, control);
    else control.focus();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const selected = [...files.files];
    if (!selected.length || !database || submit.disabled) return;
    const words = caption.value.trim();
    submit.disabled = true;
    files.disabled = true;
    status.textContent = 'Guardando fotos…';
    let saved = 0;
    let storageFailed = false;
    let oversized = false;
    try {
      for (const file of selected) {
        let image;
        try {
          image = await preparePhoto(file);
        } catch (error) {
          oversized ||= error.message === 'oversize';
          continue;
        }
        try {
          await transaction('readwrite', (store) => store.add({ image, caption: words, createdAt: Date.now() }));
          saved++;
        } catch {
          storageFailed = true;
          break;
        }
      }
      if (saved) await updateGallery();
      if (saved === selected.length) {
        status.textContent = saved === 1 ? 'La foto ya está en tu álbum.' : `${saved} fotos guardadas en tu álbum.`;
      } else {
        const reason = storageFailed
          ? 'El navegador no pudo guardar las demás fotos.'
          : `Revisa que las imágenes se puedan abrir${oversized ? ' y pesen menos de 40 MB' : ''}.`;
        status.textContent = `Se guardaron ${saved} de ${selected.length} fotos. ${reason}`;
      }
    } catch {
      status.textContent = 'No se pudo actualizar el álbum. Recarga la página y revisa tus fotos.';
    } finally {
      form.reset();
      submit.disabled = false;
      files.disabled = false;
    }
  });

  openAlbum().then(async (store) => {
    database = store;
    await updateGallery();
    submit.disabled = false;
    files.disabled = false;
  }).catch(() => {
    status.textContent = 'Este navegador no está permitiendo guardar fotos aquí.';
  });
})();
