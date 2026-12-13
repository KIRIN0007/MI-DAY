(() => {
  const calendar = document.querySelector('#calendario [data-calendar]');
  if (!calendar) return;

  const days = [
    ['Lun', 'Lunes'], ['Mar', 'Martes'], ['Mié', 'Miércoles'], ['Jue', 'Jueves'],
    ['Vie', 'Viernes'], ['Sáb', 'Sábado'], ['Dom', 'Domingo'],
  ];
  const notes = [
    'Que este trece nos encuentre inventando otro motivo para abrazarnos.',
    'Si me dejas elegir una cita, elijo cualquier plan en el que estés tú.',
    'Tu cuycito ya reservó dos puestos para sentarse a mirar las nubes contigo.',
    'Si el día trae lluvia, yo llevo los abrazos. Tú solo ven cerquita.',
    'Te guardé estas flores de calendario. Son poquitas, pero brotan todos los meses.',
    'Que hoy nos dé tiempo de contarnos hasta las partes tontas del día.',
    'Este trece tengo ganas de escucharte reír y quedarme un ratito más.',
    'Tu cuycito pensó en darte una estrella. Al final te dejó todo el cielo.',
    'Hoy voto por caminar juntitos y que el gatito nos espere en casa.',
    'Si perdemos la noción de la hora hablando, para mí salió bien la cita.',
    'Tengo una deuda pendiente contigo. Son todos los besitos que me guardé.',
    'Gracias por hacer del trece una fecha que me da ganas de sonreír.',
  ];
  const locale = 'es-PE';
  const formatMonth = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
  const formatDate = new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
  const formatLima = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'America/Lima',
  });

  calendar.classList.add('anniversary-calendar');
  calendar.innerHTML = `
    <div class="calendar-sheet">
      <div class="calendar-toolbar">
        <h3 class="calendar-month" id="anniversary-month" aria-live="polite" aria-atomic="true"></h3>
        <div class="calendar-controls" role="group" aria-label="Cambiar mes">
          <button type="button" data-month-shift="-1" aria-label="Mes anterior">‹</button>
          <button type="button" data-calendar-today aria-label="Ir al mes actual">Hoy</button>
          <button type="button" data-month-shift="1" aria-label="Mes siguiente">›</button>
        </div>
      </div>
      <table class="calendar-grid" aria-labelledby="anniversary-month">
        <thead><tr>${days.map(([short, long]) => `<th scope="col"><span aria-hidden="true">${short}</span><span class="sr-only">${long}</span></th>`).join('')}</tr></thead>
        <tbody></tbody>
      </table>
      <p class="calendar-key"><span aria-hidden="true">♥</span> Toca el día 13 para abrir una dedicatoria.</p>
    </div>
    <aside class="calendar-card" aria-label="Nuestro aniversario mensual">
      <div class="calendar-card-copy">
        <p class="calendar-card-label" data-card-label></p>
        <time class="calendar-card-date"><b>13</b><span></span></time>
        <p class="calendar-card-message"></p>
        <p class="calendar-secret" id="anniversary-note" hidden></p>
        <p class="sr-only" data-calendar-announcement aria-live="polite" aria-atomic="true"></p>
      </div>
      <span class="calendar-card-heart" aria-hidden="true">♥</span>
    </aside>`;

  const monthHeading = calendar.querySelector('.calendar-month');
  const table = calendar.querySelector('tbody');
  const card = calendar.querySelector('.calendar-card');
  const cardLabel = card.querySelector('[data-card-label]');
  const cardDate = card.querySelector('time');
  const cardMonth = cardDate.querySelector('span');
  const cardMessage = card.querySelector('.calendar-card-message');
  const cardNote = card.querySelector('.calendar-secret');
  const announcement = card.querySelector('[data-calendar-announcement]');

  function utcDate(year, month, day = 1) {
    const date = new Date(0);
    date.setUTCFullYear(year, month, day);
    return date;
  }

  function currentDate() {
    const { year, month, day } = Object.fromEntries(
      formatLima.formatToParts(new Date()).map(({ type, value }) => [type, Number(value)]),
    );
    return utcDate(year, month - 1, day);
  }

  function dateInMonth(date, offset = 0, day = 1) {
    return utcDate(date.getUTCFullYear(), date.getUTCMonth() + offset, day);
  }

  function dateString(date) {
    return date.toISOString().split('T')[0];
  }

  let displayed = dateInMonth(currentDate());

  function showAnniversary(selectedDate) {
    const today = currentDate();
    const nextDate = dateInMonth(today, today.getUTCDate() > 13 ? 1 : 0, 13);
    const date = selectedDate || nextDate;
    const daysUntil = (nextDate - today) / 86400000;

    cardLabel.textContent = selectedDate ? 'Para ti, Dayana' : 'Nuestro próximo trece';
    cardDate.dateTime = dateString(date);
    cardDate.setAttribute('aria-label', formatDate.format(date));
    cardMonth.textContent = `de ${formatMonth.format(date).toLocaleLowerCase(locale)}`;
    cardMessage.hidden = Boolean(selectedDate);

    if (!selectedDate) {
      if (daysUntil === 0) {
        cardLabel.textContent = 'Hoy es nuestro trece';
        cardMessage.textContent = 'Feliz aniversario, mi amor.';
      } else {
        cardMessage.textContent = daysUntil === 1 ? 'Mañana nos toca celebrar.' : `Faltan ${daysUntil} días para celebrarlo juntos.`;
      }
    }
    cardNote.hidden = !selectedDate;
    cardNote.textContent = selectedDate ? notes[date.getUTCMonth()] : '';
    announcement.textContent = cardNote.textContent;
    card.classList.toggle('calendar-card-open', Boolean(selectedDate));
  }

  function makeDay(date, today) {
    const cell = document.createElement('td');
    const day = date.getUTCDate();
    const dateValue = dateString(date);

    if (day === 13) {
      const heart = document.createElement('button');
      heart.type = 'button';
      heart.className = 'calendar-anniversary';
      heart.textContent = day;
      heart.setAttribute('aria-label', `${formatDate.format(date)}, aniversario. Abrir dedicatoria`);
      heart.setAttribute('aria-controls', cardNote.id);
      heart.setAttribute('aria-expanded', 'false');
      const icon = document.createElement('span');
      icon.textContent = '♥';
      icon.setAttribute('aria-hidden', 'true');
      heart.append(icon);
      heart.addEventListener('click', () => {
        const open = heart.getAttribute('aria-expanded') !== 'true';
        heart.setAttribute('aria-expanded', String(open));
        heart.setAttribute('aria-label', `${formatDate.format(date)}, aniversario. ${open ? 'Cerrar' : 'Abrir'} dedicatoria`);
        showAnniversary(open ? date : null);
      });
      if (dateValue === today) heart.setAttribute('aria-current', 'date');
      cell.append(heart);
    } else {
      const number = document.createElement('time');
      number.textContent = day;
      number.dateTime = dateValue;
      if (dateValue === today) number.setAttribute('aria-current', 'date');
      cell.append(number);
    }

    return cell;
  }

  function renderMonth() {
    const today = dateString(currentDate());
    const blanks = (displayed.getUTCDay() + 6) % 7;
    const lastDay = dateInMonth(displayed, 1, 0).getUTCDate();
    const rows = document.createDocumentFragment();
    const month = formatMonth.format(displayed);
    monthHeading.textContent = `${month[0].toLocaleUpperCase(locale)}${month.slice(1)} ${displayed.getUTCFullYear()}`;

    for (let offset = 0; offset < blanks + lastDay; offset += 7) {
      const row = document.createElement('tr');
      for (let weekday = 0; weekday < 7; weekday++) {
        const day = offset + weekday - blanks + 1;
        const cell = day < 1 || day > lastDay
          ? document.createElement('td')
          : makeDay(dateInMonth(displayed, 0, day), today);
        row.append(cell);
      }
      rows.append(row);
    }
    table.replaceChildren(rows);
    showAnniversary(null);
  }

  calendar.querySelectorAll('[data-month-shift]').forEach(button => {
    button.addEventListener('click', () => {
      displayed = dateInMonth(displayed, Number(button.dataset.monthShift));
      renderMonth();
    });
  });

  calendar.querySelector('[data-calendar-today]').addEventListener('click', () => {
    displayed = dateInMonth(currentDate());
    renderMonth();
  });

  renderMonth();
})();
