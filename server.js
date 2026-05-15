require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const nodemailer = require('nodemailer');
const { initDatabase, getAvailableTimes, createCita, getCitas, getAllCitas, updateCitaStatus, getStats } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || 'admin123';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.MAIL_PORT || '587'),
  secure: false,
  auth: { user: process.env.MAIL_USER || '', pass: process.env.MAIL_PASS || '' }
});

function sendEmail({ to, subject, html }) {
  if (!process.env.MAIL_USER) return console.log('Email no configurado');
  transporter.sendMail({ from: `"Peluqueria Houssain" <${process.env.MAIL_USER}>`, to, subject, html })
    .then(i => console.log('Email enviado:', i.messageId))
    .catch(e => console.error('Error email:', e.message));
}

function notifyBarber(cita) {
  const to = process.env.MAIL_TO || process.env.MAIL_USER;
  if (!to) return console.log('Cita sin notificacion:', cita.name, cita.date, cita.time);
  const nombreBarber = cita.barber ? ` (con ${cita.barber})` : '';
  sendEmail({
    to,
    subject: `Nueva reserva - ${cita.name}${nombreBarber} - ${cita.date} ${cita.time}`,
    html: `<div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;background:#1a1a1a;padding:40px;border:1px solid #c9a84c;">
      <h1 style="color:#c9a84c;text-align:center;">Nueva Reserva</h1>
      <table style="width:100%;color:#e8e4df;font-size:15px;">
        <tr><td style="padding:8px;color:#888;">Cliente</td><td>${cita.name}</td></tr>
        <tr><td style="padding:8px;color:#888;">Email</td><td>${cita.email || '-'}</td></tr>
        <tr><td style="padding:8px;color:#888;">Telefono</td><td>${cita.phone}</td></tr>
        <tr><td style="padding:8px;color:#888;">Fecha</td><td>${cita.date}</td></tr>
        <tr><td style="padding:8px;color:#888;">Hora</td><td>${cita.time}</td></tr>
        <tr><td style="padding:8px;color:#888;">Barbero</td><td>${cita.barber || 'Cualquier'}</td></tr>
        <tr><td style="padding:8px;color:#888;">Servicio</td><td>${cita.service}</td></tr>
        ${cita.notes ? `<tr><td style="padding:8px;color:#888;">Notas</td><td>${cita.notes}</td></tr>` : ''}
      </table></div>`
  });
}

function confirmClient(cita) {
  if (!cita.email) return;
  const nombreBarber = cita.barber ? ` con ${cita.barber}` : '';
  sendEmail({
    to: cita.email,
    subject: `Confirmacion de cita - Peluqueria Houssain`,
    html: `<div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;background:#1a1a1a;padding:40px;border:1px solid #c9a84c;">
      <h1 style="color:#c9a84c;text-align:center;">Cita Confirmada</h1>
      <p style="color:#e8e4df;text-align:center;">Gracias por reservar en Peluqueria Houssain</p>
      <table style="width:100%;color:#e8e4df;font-size:15px;margin:20px 0;">
        <tr><td style="padding:8px;color:#888;">Nombre</td><td>${cita.name}</td></tr>
        <tr><td style="padding:8px;color:#888;">Fecha</td><td>${cita.date}</td></tr>
        <tr><td style="padding:8px;color:#888;">Hora</td><td>${cita.time}</td></tr>
        <tr><td style="padding:8px;color:#888;">Barbero</td><td>${cita.barber || 'Cualquier disponible'}</td></tr>
        <tr><td style="padding:8px;color:#888;">Servicio</td><td>${cita.service}</td></tr>
      </table>
      <p style="color:#888;text-align:center;font-size:13px;">Peluqueria Houssain - Roses, Girona</p>
      <p style="color:#666;text-align:center;font-size:12px;">Si necesitas cancelar o cambiar, llamanos.</p>
    </div>`
  });
}

function adminAuth(req, res, next) {
  const token = req.headers['authorization'];
  if (token !== `Bearer ${ADMIN_TOKEN}`) return res.status(401).json({ error: 'No autorizado' });
  next();
}

app.get('/api/horarios', (req, res) => {
  const { date, barber } = req.query;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Fecha invalida' });
  res.json({ date, barber: barber || '', available: getAvailableTimes(date, barber) });
});

app.get('/api/stats', (req, res) => {
  res.json(getStats());
});

app.get('/api/citas', adminAuth, (req, res) => {
  const { date, status } = req.query;
  if (date) return res.json({ citas: getCitas(date, status) });
  res.json({ citas: getAllCitas(status) });
});

app.patch('/api/citas/:id/status', adminAuth, (req, res) => {
  const { status } = req.body;
  if (!['pendiente', 'confirmada', 'cancelada'].includes(status)) return res.status(400).json({ error: 'Estado invalido' });
  updateCitaStatus(req.params.id, status);
  res.json({ success: true });
});

app.post('/api/reservar', async (req, res) => {
  const { name, email, phone, date, time, barber, service, notes } = req.body;
  if (!name || !phone || !date || !time || !service) {
    return res.status(400).json({ error: 'Faltan campos obligatorios' });
  }
  if (!barber) {
    return res.status(400).json({ error: 'Selecciona un barbero' });
  }
  try {
    const result = await createCita({
      name: name.trim(), email: (email || '').trim(), phone: phone.trim(),
      date, time, barber: barber.trim(), service, notes
    });
    if (!result.success) return res.status(409).json({ error: result.error });
    const cita = { id: result.id, name: name.trim(), email: (email || '').trim(), phone: phone.trim(), date, time, barber: barber.trim(), service, notes };
    notifyBarber(cita);
    confirmClient(cita);
    res.json({ success: true, message: 'Cita reservada con exito', cita });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
});

const pages = ['/servicios', '/galeria', '/reservar', '/contacto'];
pages.forEach(p => {
  app.get(p, (req, res) => res.sendFile(path.join(__dirname, 'public', `${p.slice(1)}.html`)));
});

app.get('/admin*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Ruta no encontrada' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

initDatabase().then(() => {
  app.listen(PORT, () => console.log(`
  Peluqueria Houssain - Servidor iniciado
  --------------------------------------
  http://localhost:${PORT}
  Admin: http://localhost:${PORT}/admin
  API:   http://localhost:${PORT}/api/horarios?date=2026-05-20
  Email: ${process.env.MAIL_USER ? 'configurado' : 'NO configurado'}
  `));
}).catch(err => { console.error(err); process.exit(1); });
