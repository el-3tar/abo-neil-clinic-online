const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_FILE = path.join(__dirname, 'data', 'database.json');
const hasPostgres = Boolean(process.env.DATABASE_URL);

let pool = null;

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function localReadDb() {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
}

function localWriteDb(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

async function getPool() {
  if (!hasPostgres) return null;
  if (!pool) {
    const { Pool } = require('pg');
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false }
    });
  }
  return pool;
}

async function initDb() {
  if (!hasPostgres) return;

  const db = await getPool();

  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      role TEXT NOT NULL,
      name TEXT NOT NULL,
      name_ar TEXT,
      specialty TEXT,
      specialty_ar TEXT,
      username TEXT,
      password_hash TEXT NOT NULL,
      email TEXT,
      phone TEXT
    );
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY,
      patient_id INTEGER,
      patient_name TEXT,
      patient_phone TEXT,
      patient_email TEXT,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      service TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );
  `);

  const doctorCount = await db.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'doctor'");
  if (doctorCount.rows[0].count === 0) {
    await db.query(
      `INSERT INTO users
       (id, role, name, name_ar, specialty, specialty_ar, username, password_hash, email, phone)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        1,
        'doctor',
        'Dr. Ahmed Abo-Neil',
        'د. أحمد أبو النيل',
        'Dentist',
        'دكتور أسنان',
        'elsayed',
        hashPassword('123456'),
        'doctor@aboneilclinic.com',
        '01061645738'
      ]
    );
  }
}

async function readDb() {
  if (!hasPostgres) return localReadDb();

  const db = await getPool();
  const usersResult = await db.query('SELECT * FROM users ORDER BY id ASC');
  const appointmentsResult = await db.query('SELECT * FROM appointments ORDER BY id ASC');

  const users = usersResult.rows.map(row => ({
    id: row.id,
    role: row.role,
    name: row.name,
    nameAr: row.name_ar,
    specialty: row.specialty,
    specialtyAr: row.specialty_ar,
    username: row.username,
    passwordHash: row.password_hash,
    email: row.email,
    phone: row.phone
  }));

  const appointments = appointmentsResult.rows.map(row => ({
    id: row.id,
    patientId: row.patient_id,
    patientName: row.patient_name,
    patientPhone: row.patient_phone,
    patientEmail: row.patient_email,
    date: row.date,
    time: row.time,
    service: row.service,
    reason: row.reason,
    status: row.status,
    notes: row.notes || '',
    createdAt: row.created_at
  }));

  const maxUserId = users.reduce((max, user) => Math.max(max, user.id || 0), 0);
  const maxAppointmentId = appointments.reduce((max, appointment) => Math.max(max, appointment.id || 0), 0);

  return {
    users,
    appointments,
    counters: {
      userId: maxUserId + 1,
      appointmentId: maxAppointmentId + 1
    }
  };
}

async function writeDb(data) {
  if (!hasPostgres) {
    localWriteDb(data);
    return;
  }

  const db = await getPool();
  const client = await db.connect();

  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM appointments');
    await client.query('DELETE FROM users');

    for (const user of data.users) {
      await client.query(
        `INSERT INTO users
         (id, role, name, name_ar, specialty, specialty_ar, username, password_hash, email, phone)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          user.id,
          user.role,
          user.name,
          user.nameAr || null,
          user.specialty || null,
          user.specialtyAr || null,
          user.username || null,
          user.passwordHash,
          user.email || null,
          user.phone || null
        ]
      );
    }

    for (const appointment of data.appointments) {
      await client.query(
        `INSERT INTO appointments
         (id, patient_id, patient_name, patient_phone, patient_email, date, time, service, reason, status, notes, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          appointment.id,
          appointment.patientId || null,
          appointment.patientName || null,
          appointment.patientPhone || null,
          appointment.patientEmail || null,
          appointment.date,
          appointment.time,
          appointment.service,
          appointment.reason,
          appointment.status,
          appointment.notes || '',
          appointment.createdAt || new Date().toISOString()
        ]
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { initDb, readDb, writeDb, hashPassword };
