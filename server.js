const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { initDb, readDb, writeDb, hashPassword } = require('./db');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const sessions = {};

function safeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

function createSession(user) {
  const sid = crypto.randomBytes(24).toString('hex');
  sessions[sid] = { user, createdAt: Date.now() };
  return sid;
}

function parseCookies(header = '') {
  return header.split(';').reduce((acc, pair) => {
    const [key, ...val] = pair.trim().split('=');
    if (key) acc[key] = decodeURIComponent(val.join('='));
    return acc;
  }, {});
}

function getSession(req) {
  const sid = parseCookies(req.headers.cookie || '').sessionId;
  return { sid, user: sid && sessions[sid] ? sessions[sid].user : null };
}

function sendJson(res, statusCode, data, headers = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...headers
  });
  res.end(JSON.stringify(data));
}

function sendFile(res, filePath) {
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg'
  };

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(filePath)] || 'application/octet-stream' });
    res.end(content);
  });
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', chunk => data += chunk);
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function requireRole(res, session, role) {
  if (!session.user) {
    sendJson(res, 401, { message: 'Unauthorized' });
    return false;
  }
  if (session.user.role !== role) {
    sendJson(res, 403, { message: 'Forbidden' });
    return false;
  }
  return true;
}

function sortByDateTime(items) {
  return items.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

async function handleApi(req, res, pathname, session) {
  if (req.method === 'GET' && pathname === '/api/clinic') {
    return sendJson(res, 200, {
      siteName: 'Abo-Neil Clinic',
      clinicName: 'Abo-Neil Clinic',
      clinicNameAr: 'عيادة أبو النيل',
      doctorName: 'Dr. Ahmed Abo-Neil',
      doctorNameAr: 'د. أحمد أبو النيل',
      specialty: 'Dentist',
      specialtyAr: 'دكتور أسنان',
      phone: '01061645738',
      hours: 'Sat - Thu | 6:30 PM - 11:00 PM'
    });
  }

  if (req.method === 'GET' && pathname === '/api/me') {
    return sendJson(res, 200, { user: session.user || null });
  }

  if (req.method === 'POST' && pathname === '/api/logout') {
    if (session.sid) delete sessions[session.sid];
    return sendJson(res, 200, { message: 'Logged out' }, {
      'Set-Cookie': 'sessionId=; Path=/; Max-Age=0; HttpOnly'
    });
  }

  if (req.method === 'POST' && pathname === '/api/register') {
    const body = await readBody(req);
    const { name, email, phone, password } = body;

    if (!name || !email || !phone || !password) {
      return sendJson(res, 400, { message: 'Please fill in all fields.' });
    }

    const db = await readDb();
    const exists = db.users.find(u =>
      u.role === 'patient' && u.email.toLowerCase() === String(email).toLowerCase()
    );

    if (exists) {
      return sendJson(res, 400, { message: 'This email is already registered.' });
    }

    const user = {
      id: db.counters.userId++,
      role: 'patient',
      name,
      email,
      phone,
      passwordHash: hashPassword(password)
    };

    db.users.push(user);
    await writeDb(db);

    const safe = safeUser(user);
    const sid = createSession(safe);
    return sendJson(res, 200, { message: 'Account created successfully.', user: safe }, {
      'Set-Cookie': `sessionId=${sid}; Path=/; Max-Age=28800; HttpOnly`
    });
  }

  if (req.method === 'POST' && pathname === '/api/login') {
    const body = await readBody(req);
    const db = await readDb();
    const user = db.users.find(u =>
      u.role === 'patient' && u.email.toLowerCase() === String(body.email || '').toLowerCase()
    );

    if (!user || user.passwordHash !== hashPassword(body.password || '')) {
      return sendJson(res, 400, { message: 'Invalid email or password.' });
    }

    const safe = safeUser(user);
    const sid = createSession(safe);
    return sendJson(res, 200, { message: 'Login successful.', user: safe }, {
      'Set-Cookie': `sessionId=${sid}; Path=/; Max-Age=28800; HttpOnly`
    });
  }

  if (req.method === 'POST' && pathname === '/api/doctor-login') {
    const body = await readBody(req);
    const db = await readDb();
    const user = db.users.find(u =>
      u.role === 'doctor' && u.username.toLowerCase() === String(body.username || '').toLowerCase()
    );

    if (!user || user.passwordHash !== hashPassword(body.password || '')) {
      return sendJson(res, 400, { message: 'Invalid doctor credentials.' });
    }

    const safe = safeUser(user);
    const sid = createSession(safe);
    return sendJson(res, 200, { message: 'Doctor login successful.', user: safe }, {
      'Set-Cookie': `sessionId=${sid}; Path=/; Max-Age=28800; HttpOnly`
    });
  }

  if (req.method === 'GET' && pathname === '/api/services') {
    return sendJson(res, 200, {
      services: [
        { id: 'cleaning', name: 'Dental Cleaning', nameAr: 'تنظيف الأسنان', duration: '30 min' },
        { id: 'pain', name: 'Tooth Pain Check', nameAr: 'كشف ألم الأسنان', duration: '20 min' },
        { id: 'filling', name: 'Dental Filling', nameAr: 'حشو الأسنان', duration: '45 min' },
        { id: 'braces', name: 'Braces Follow-up', nameAr: 'متابعة تقويم', duration: '30 min' },
        { id: 'whitening', name: 'Teeth Whitening', nameAr: 'تبييض الأسنان', duration: '60 min' },
        { id: 'consultation', name: 'Consultation', nameAr: 'استشارة', duration: '15 min' }
      ]
    });
  }

  if (req.method === 'GET' && pathname === '/api/patient/appointments') {
    if (!requireRole(res, session, 'patient')) return;
    const db = await readDb();
    const appointments = sortByDateTime(db.appointments.filter(a => a.patientId === session.user.id));
    return sendJson(res, 200, { appointments });
  }

  if (req.method === 'POST' && pathname === '/api/appointments') {
    if (!requireRole(res, session, 'patient')) return;
    const body = await readBody(req);
    const { date, time, service, reason } = body;

    if (!date || !time || !service || !reason) {
      return sendJson(res, 400, { message: 'Date, time, service, and reason are required.' });
    }

    const db = await readDb();
    const conflict = db.appointments.find(a =>
      a.date === date && a.time === time && a.status !== 'cancelled'
    );

    if (conflict) {
      return sendJson(res, 400, { message: 'This appointment slot is already booked.' });
    }

    const appointment = {
      id: db.counters.appointmentId++,
      patientId: session.user.id,
      patientName: session.user.name,
      patientPhone: session.user.phone,
      patientEmail: session.user.email,
      date,
      time,
      service,
      reason,
      status: 'pending',
      notes: '',
      createdAt: new Date().toISOString()
    };

    db.appointments.push(appointment);
    await writeDb(db);
    return sendJson(res, 200, { message: 'Appointment booked successfully.', appointment });
  }

  if (req.method === 'DELETE' && pathname.startsWith('/api/appointments/')) {
    if (!requireRole(res, session, 'patient')) return;
    const id = Number(pathname.split('/').pop());
    const db = await readDb();
    const appointment = db.appointments.find(a => a.id === id && a.patientId === session.user.id);

    if (!appointment) {
      return sendJson(res, 404, { message: 'Appointment not found.' });
    }

    appointment.status = 'cancelled';
    await writeDb(db);
    return sendJson(res, 200, { message: 'Appointment cancelled successfully.' });
  }

  if (req.method === 'GET' && pathname === '/api/doctor/appointments') {
    if (!requireRole(res, session, 'doctor')) return;
    const db = await readDb();
    return sendJson(res, 200, { appointments: sortByDateTime(db.appointments) });
  }

  if (req.method === 'GET' && pathname === '/api/doctor/stats') {
    if (!requireRole(res, session, 'doctor')) return;
    const db = await readDb();
    const all = db.appointments;
    return sendJson(res, 200, {
      stats: {
        total: all.length,
        pending: all.filter(a => a.status === 'pending').length,
        approved: all.filter(a => a.status === 'approved').length,
        completed: all.filter(a => a.status === 'completed').length,
        cancelled: all.filter(a => a.status === 'cancelled').length
      }
    });
  }

  if (req.method === 'PATCH' && /\/api\/doctor\/appointments\/\d+\/status$/.test(pathname)) {
    if (!requireRole(res, session, 'doctor')) return;
    const id = Number(pathname.split('/')[4]);
    const body = await readBody(req);
    const allowed = ['pending', 'approved', 'completed', 'cancelled'];

    if (!allowed.includes(body.status)) {
      return sendJson(res, 400, { message: 'Invalid status.' });
    }

    const db = await readDb();
    const appointment = db.appointments.find(a => a.id === id);

    if (!appointment) {
      return sendJson(res, 404, { message: 'Appointment not found.' });
    }

    appointment.status = body.status;
    await writeDb(db);
    return sendJson(res, 200, { message: 'Appointment status updated successfully.', appointment });
  }

  if (req.method === 'PATCH' && /\/api\/doctor\/appointments\/\d+\/notes$/.test(pathname)) {
    if (!requireRole(res, session, 'doctor')) return;
    const id = Number(pathname.split('/')[4]);
    const body = await readBody(req);
    const db = await readDb();
    const appointment = db.appointments.find(a => a.id === id);

    if (!appointment) {
      return sendJson(res, 404, { message: 'Appointment not found.' });
    }

    appointment.notes = body.notes || '';
    await writeDb(db);
    return sendJson(res, 200, { message: 'Notes saved successfully.', appointment });
  }

  return sendJson(res, 404, { message: 'API endpoint not found.' });
}

const appServer = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = decodeURIComponent(url.pathname);
  const session = getSession(req);

  if (pathname.startsWith('/api/')) {
    return handleApi(req, res, pathname, session);
  }

  if (pathname === '/dashboard') {
    return sendFile(res, path.join(PUBLIC_DIR, 'dashboard.html'));
  }

  if (pathname === '/doctor') {
    return sendFile(res, path.join(PUBLIC_DIR, 'doctor.html'));
  }

  let filePath = pathname === '/' ? path.join(PUBLIC_DIR, 'index.html') : path.join(PUBLIC_DIR, pathname);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  return sendFile(res, filePath);
});

initDb()
  .then(() => {
    appServer.listen(PORT, () => {
      console.log(`Abo-Neil Clinic is running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Database initialization failed:', error);
    process.exit(1);
  });
