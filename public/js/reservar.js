document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('bookingForm');
  const successDiv = document.getElementById('bookingSuccess');
  const dateInput = document.getElementById('date');
  const barberSelect = document.getElementById('barber');
  const container = document.getElementById('horariosContainer');
  const help = document.getElementById('horariosHelp');
  let selectedTime = null;

  if (!form) return;

  if (dateInput) {
    const today = new Date().toISOString().split('T')[0];
    dateInput.setAttribute('min', today);
    dateInput.value = today;
  }

  function loadTimes() {
    const date = dateInput.value;
    const barber = barberSelect ? barberSelect.value : '';
    if (!date || !barber) {
      container.innerHTML = '';
      help.innerHTML = barber ? 'Selecciona una fecha' : 'Selecciona un barbero primero';
      return;
    }
    selectedTime = null;
    container.innerHTML = '<div class="loader"><span></span><span></span><span></span></div>';
    help.textContent = 'Consultando disponibilidad...';

    fetch(`/api/horarios?date=${date}&barber=${encodeURIComponent(barber)}`)
      .then(r => r.json())
      .then(data => {
        container.innerHTML = '';
        if (!data.available || data.available.length === 0) {
          help.innerHTML = '<span style="color:#e74c3c;">No hay horarios disponibles para este barbero en esta fecha. Elige otro dia o barbero.</span>';
          return;
        }
        const days = ['Domingo','Lunes','Martes','Miercoles','Jueves','Viernes','Sabado'];
        help.textContent = `Horarios disponibles — ${days[new Date(date + 'T12:00:00').getDay()]} — ${barber}`;
        data.available.forEach(time => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'horario-btn';
          btn.textContent = time;
          btn.addEventListener('click', () => {
            document.querySelectorAll('.horario-btn').forEach(b => b.classList.remove('horario-btn--selected'));
            btn.classList.add('horario-btn--selected');
            selectedTime = time;
            document.querySelectorAll('.form-group.error').forEach(g => g.classList.remove('error'));
          });
          container.appendChild(btn);
        });
      })
      .catch(() => {
        container.innerHTML = '';
        help.innerHTML = '<span style="color:#e74c3c;">Error al cargar horarios.</span>';
      });
  }

  dateInput.addEventListener('change', loadTimes);
  if (barberSelect) barberSelect.addEventListener('change', loadTimes);

  // Trigger initial load if both fields have values
  if (dateInput.value && barberSelect && barberSelect.value) loadTimes();

  form.addEventListener('submit', e => {
    e.preventDefault();
    let valid = true;
    ['name','phone','date','barber','service'].forEach(id => {
      const el = document.getElementById(id);
      if (!el || !el.value.trim()) { if (el) el.closest('.form-group').classList.add('error'); valid = false; }
      else el.closest('.form-group').classList.remove('error');
    });
    if (!selectedTime) { valid = false; showToast('Selecciona un horario.', true); }
    if (!valid) return;
    const phone = document.getElementById('phone').value.trim();
    if (!/^[+\d\s()-]{6,20}$/.test(phone)) {
      document.getElementById('phone').closest('.form-group').classList.add('error');
      showToast('Telefono invalido.', true); return;
    }

    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Reservando...';

    fetch('/api/reservar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: document.getElementById('name').value.trim(),
        email: document.getElementById('email').value.trim(),
        phone,
        date: document.getElementById('date').value,
        time: selectedTime,
        barber: document.getElementById('barber').value,
        service: document.getElementById('service').value,
        notes: document.getElementById('notes').value.trim()
      })
    })
    .then(r => r.json())
    .then(result => {
      if (result.success) {
        form.classList.add('reservar__form--hidden');
        successDiv.classList.add('reservar__success--visible');
        const c = result.cita;
        successDiv.querySelector('.reservar__success-details').innerHTML = `
          <p style="font-size:1.2rem;margin-bottom:4px;"><strong>${c.name}</strong></p>
          <p>${c.date} a las ${c.time}</p>
          <p>Barbero: ${c.barber}</p>
          <p>${c.service}</p>
          ${c.email ? `<p style="margin-top:8px;color:var(--text-muted);font-size:0.9rem;">Te enviamos la confirmacion a ${c.email}</p>` : ''}
        `;
        window.scrollTo({ top: successDiv.offsetTop - 100, behavior: 'smooth' });
      } else {
        showToast(result.error || 'Error al reservar.', true);
        btn.disabled = false; btn.innerHTML = '<i class="fas fa-calendar-check"></i> Reservar Cita';
        loadTimes();
      }
    })
    .catch(() => {
      showToast('Error de conexion.', true);
      btn.disabled = false; btn.innerHTML = '<i class="fas fa-calendar-check"></i> Reservar Cita';
    });
  });
});
