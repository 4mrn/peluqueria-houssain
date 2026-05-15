const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'citas.db');
let db = null;

async function initDatabase() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    db = new SQL.Database();
  }
  db.run(`CREATE TABLE IF NOT EXISTS citas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT DEFAULT '',
    phone TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    barber TEXT DEFAULT '',
    service TEXT NOT NULL,
    notes TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    status TEXT DEFAULT 'pendiente',
    UNIQUE(date, time, barber)
  )`);
  saveDb();
  return db;
}

function saveDb() {
  fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
}

function generateTimeSlots(dateStr) {
  const date = new Date(dateStr + 'T12:00:00');
  const day = date.getDay();
  if (day === 0) return [];
  const endHour = day === 6 ? 14 : 20;
  const slots = [];
  for (let h = 9; h < endHour; h++) {
    slots.push(`${String(h).padStart(2, '0')}:00`);
    if (day !== 6 || h < 13) slots.push(`${String(h).padStart(2, '0')}:30`);
  }
  return slots;
}

function getAvailableTimes(dateStr, barber) {
  const allSlots = generateTimeSlots(dateStr);
  let sql = `SELECT time FROM citas WHERE date = '${dateStr}' AND status != 'cancelada'`;
  if (barber) sql += ` AND barber = '${barber}'`;
  const rows = db.exec(sql);
  const booked = new Set();
  if (rows.length > 0) {
    for (const row of rows[0].values) booked.add(row[0]);
  }
  return allSlots.filter(s => !booked.has(s));
}

async function createCita({ name, email, phone, date, time, barber, service, notes }) {
  const available = getAvailableTimes(date, barber);
  if (!available.includes(time)) {
    return { success: false, error: `Este horario ya esta reservado con ${barber}. Elige otro.` };
  }
  try {
    db.run('INSERT INTO citas (name, email, phone, date, time, barber, service, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, email || '', phone, date, time, barber || '', service, notes || '']);
    saveDb();
    const id = db.exec('SELECT last_insert_rowid()')[0].values[0][0];
    return { success: true, id };
  } catch (err) {
    if (err.message && err.message.includes('UNIQUE')) {
      return { success: false, error: 'Este horario ya esta reservado.' };
    }
    throw err;
  }
}

function getCitas(fecha, statusFilter) {
  let sql = `SELECT id, name, email, phone, date, time, barber, service, notes, created_at, status FROM citas WHERE date = '${fecha}'`;
  if (statusFilter) sql += ` AND status = '${statusFilter}'`;
  sql += ' ORDER BY time';
  const rows = db.exec(sql);
  if (!rows.length) return [];
  return rows[0].values.map(r => ({
    id: r[0], name: r[1], email: r[2], phone: r[3],
    date: r[4], time: r[5], barber: r[6], service: r[7], notes: r[8],
    created_at: r[9], status: r[10]
  }));
}

function getAllCitas(statusFilter) {
  let sql = `SELECT id, name, email, phone, date, time, barber, service, notes, created_at, status FROM citas`;
  if (statusFilter) sql += ` WHERE status = '${statusFilter}'`;
  sql += ' ORDER BY date DESC, time';
  const rows = db.exec(sql);
  if (!rows.length) return [];
  return rows[0].values.map(r => ({
    id: r[0], name: r[1], email: r[2], phone: r[3],
    date: r[4], time: r[5], barber: r[6], service: r[7], notes: r[8],
    created_at: r[9], status: r[10]
  }));
}

function updateCitaStatus(id, status) {
  db.run('UPDATE citas SET status = ? WHERE id = ?', [status, id]);
  saveDb();
}

function getStats() {
  const total = db.exec('SELECT COUNT(*) FROM citas')[0].values[0][0];
  const hoy = new Date().toISOString().split('T')[0];
  const hoyCount = db.exec(`SELECT COUNT(*) FROM citas WHERE date = '${hoy}' AND status != 'cancelada'`)[0].values[0][0];
  const clientes = db.exec('SELECT COUNT(DISTINCT phone) FROM citas')[0].values[0][0];
  const pendientes = db.exec("SELECT COUNT(*) FROM citas WHERE status = 'pendiente'")[0].values[0][0];
  return { total: total || 0, hoy: hoyCount || 0, clientes: clientes || 0, pendientes: pendientes || 0 };
}

module.exports = { initDatabase, getAvailableTimes, createCita, getCitas, getAllCitas, updateCitaStatus, getStats };
