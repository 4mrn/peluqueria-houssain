document.addEventListener('DOMContentLoaded', () => {
  const loginSection = document.getElementById('loginSection');
  const dashboard = document.getElementById('adminDashboard');
  const tokenInput = document.getElementById('tokenInput');
  const loginBtn = document.getElementById('loginBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const adminDate = document.getElementById('adminDate');
  const adminStatus = document.getElementById('adminStatus');
  const refreshBtn = document.getElementById('refreshBtn');
  const citasContainer = document.getElementById('citasContainer');

  const TOKEN_KEY = 'admin_token_houssain';

  function getToken() { return sessionStorage.getItem(TOKEN_KEY); }

  function showDashboard() {
    loginSection.style.display = 'none';
    dashboard.style.display = 'block';
    loadStats();
    loadCitas();
  }

  function showLogin() {
    loginSection.style.display = 'block';
    dashboard.style.display = 'none';
  }

  loginBtn.addEventListener('click', () => {
    const token = tokenInput.value.trim();
    if (!token) { showToast('Introduce el token', true); return; }
    sessionStorage.setItem(TOKEN_KEY, token);
    showDashboard();
  });

  logoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem(TOKEN_KEY);
    showLogin();
  });

  if (getToken()) {
    showDashboard();
  }

  adminDate.addEventListener('change', () => loadCitas());
  adminStatus.addEventListener('change', () => loadCitas());
  refreshBtn.addEventListener('click', () => { loadStats(); loadCitas(); });

  function api(path, options = {}) {
    const token = getToken();
    if (!token) { showLogin(); return Promise.reject('No token'); }
    const headers = { ...options.headers, 'Authorization': `Bearer ${token}` };
    if (options.body) headers['Content-Type'] = 'application/json';
    return fetch(path, { ...options, headers })
      .then(r => {
        if (r.status === 401) { sessionStorage.removeItem(TOKEN_KEY); showLogin(); throw new Error('No autorizado'); }
        return r.json();
      });
  }

  function loadStats() {
    api('/api/stats').then(d => {
      document.getElementById('adminTotal').textContent = d.total;
      document.getElementById('adminHoy').textContent = d.hoy;
      document.getElementById('adminClientes').textContent = d.clientes;
      document.getElementById('adminPendientes').textContent = d.pendientes;
    }).catch(() => {});
  }

  function loadCitas() {
    citasContainer.innerHTML = '<div style="text-align:center;color:var(--text-dim);padding:40px;"><i class="fas fa-spinner fa-spin" style="font-size:2rem;color:var(--gold);"></i><p style="margin-top:12px;">Cargando citas...</p></div>';
    const date = adminDate.value || '';
    const status = adminStatus.value || '';
    let url = '/api/citas?';
    if (date) url += `date=${date}&`;
    if (status) url += `status=${status}&`;

    api(url).then(data => {
      if (!data.citas || data.citas.length === 0) {
        citasContainer.innerHTML = '<div class="admin__empty" style="text-align:center;color:var(--text-dim);padding:60px;font-style:italic;">No hay citas para esta fecha</div>';
        return;
      }
      let html = '<table class="admin__tabla" style="width:100%;border-collapse:collapse;"><thead><tr>' +
        '<th style="text-align:left;padding:14px 16px;border-bottom:1px solid var(--gold);color:var(--gold);font-family:var(--font-serif);">Cliente</th>' +
        '<th style="text-align:left;padding:14px 16px;border-bottom:1px solid var(--gold);color:var(--gold);font-family:var(--font-serif);">Contacto</th>' +
        '<th style="text-align:left;padding:14px 16px;border-bottom:1px solid var(--gold);color:var(--gold);font-family:var(--font-serif);">Fecha</th>' +
        '<th style="text-align:left;padding:14px 16px;border-bottom:1px solid var(--gold);color:var(--gold);font-family:var(--font-serif);">Servicio</th>' +
        '<th style="text-align:left;padding:14px 16px;border-bottom:1px solid var(--gold);color:var(--gold);font-family:var(--font-serif);">Estado</th>' +
        '<th style="text-align:left;padding:14px 16px;border-bottom:1px solid var(--gold);color:var(--gold);font-family:var(--font-serif);">Accion</th></tr></thead><tbody>';

      data.citas.forEach(c => {
        const statusClass = `status-${c.status}`;
        html += `<tr style="transition:background 0.3s;">
          <td style="padding:14px 16px;border-bottom:1px solid rgba(232,228,223,0.06);color:#ccc;"><strong>${c.name}</strong></td>
          <td style="padding:14px 16px;border-bottom:1px solid rgba(232,228,223,0.06);color:#ccc;">
            ${c.phone}${c.email ? `<br><span style="color:var(--text-dim);font-size:0.85rem;">${c.email}</span>` : ''}
          </td>
          <td style="padding:14px 16px;border-bottom:1px solid rgba(232,228,223,0.06);color:#ccc;">${c.date}<br><span style="color:var(--gold);">${c.time}</span></td>
          <td style="padding:14px 16px;border-bottom:1px solid rgba(232,228,223,0.06);color:#ccc;">${c.service}</td>
          <td style="padding:14px 16px;border-bottom:1px solid rgba(232,228,223,0.06);"><span class="${statusClass}" style="text-transform:capitalize;font-size:0.85rem;">${c.status}</span></td>
          <td style="padding:14px 16px;border-bottom:1px solid rgba(232,228,223,0.06);">
            <select class="statusSelect" data-id="${c.id}" style="padding:8px 12px;background:rgba(255,255,255,0.02);border:1px solid rgba(232,228,223,0.08);color:var(--text);font-family:var(--font-sans);font-size:0.85rem;">
              <option value="pendiente" ${c.status === 'pendiente' ? 'selected' : ''}>Pendiente</option>
              <option value="confirmada" ${c.status === 'confirmada' ? 'selected' : ''}>Confirmada</option>
              <option value="cancelada" ${c.status === 'cancelada' ? 'selected' : ''}>Cancelada</option>
            </select>
          </td>
        </tr>`;
      });
      html += '</tbody></table>';
      citasContainer.innerHTML = html;

      document.querySelectorAll('.statusSelect').forEach(sel => {
        sel.addEventListener('change', function() {
          const id = this.dataset.id;
          const status = this.value;
          api(`/api/citas/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
            .then(r => { if (r.success) { showToast('Estado actualizado'); loadCitas(); loadStats(); } })
            .catch(() => showToast('Error al actualizar', true));
        });
      });
    }).catch(() => {
      citasContainer.innerHTML = '<div style="text-align:center;color:#e74c3c;padding:40px;">Error al cargar citas</div>';
    });
  }

  // Set default date to today
  const today = new Date().toISOString().split('T')[0];
  if (adminDate) adminDate.value = today;
});
