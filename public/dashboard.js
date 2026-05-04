let lang = localStorage.getItem('lang') || 'ar';
let currentUser = null;
let services = [];

function setLang(newLang) {
  lang = newLang;
  localStorage.setItem('lang', lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-ar]').forEach(el => el.textContent = el.dataset[lang]);
  document.getElementById('langToggle').textContent = lang === 'ar' ? 'English' : 'العربية';
  if (currentUser) document.getElementById('welcomeTitle').textContent = (lang === 'ar' ? 'أهلاً، ' : 'Welcome, ') + currentUser.name;
  renderServices();
  loadAppointments();
}

function text(ar, en) { return lang === 'ar' ? ar : en; }

async function api(url, options = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Error');
  return data;
}

function showMsg(message, type = 'success') {
  const box = document.getElementById('dashMsg');
  box.textContent = message;
  box.className = 'message ' + type;
}

function statusLabel(status) {
  const map = {
    pending: text('قيد الانتظار', 'Pending'),
    approved: text('تمت الموافقة', 'Approved'),
    completed: text('تم الكشف', 'Completed'),
    cancelled: text('ملغي', 'Cancelled')
  };
  return map[status] || status;
}

function statusBadge(status) {
  return `<span class="status ${status}">${statusLabel(status)}</span>`;
}

function serviceName(id) {
  const s = services.find(item => item.id === id || item.name === id);
  if (!s) return id;
  return lang === 'ar' ? s.nameAr : s.name;
}

function renderServices() {
  const select = document.getElementById('serviceSelect');
  if (!select) return;
  select.innerHTML = `<option value="">${text('اختر الخدمة', 'Select service')}</option>` + services.map(s => `<option value="${s.name}">${lang === 'ar' ? s.nameAr : s.name} — ${s.duration}</option>`).join('');
}

function renderAppointments(appointments) {
  const list = document.getElementById('appointmentsList');
  if (!appointments.length) {
    list.innerHTML = `<div class="empty">${text('لا توجد مواعيد حتى الآن.', 'No appointments yet.')}</div>`;
    return;
  }

  list.innerHTML = appointments.map(a => `
    <div class="appointment-card">
      <div class="appointment-top">
        <div>
          <h3>${serviceName(a.service)}</h3>
          <p class="muted">${a.reason}</p>
        </div>
        ${statusBadge(a.status)}
      </div>
      <div class="meta-grid">
        <div><b>${text('التاريخ:', 'Date:')}</b> ${a.date}</div>
        <div><b>${text('الوقت:', 'Time:')}</b> ${a.time}</div>
        <div><b>${text('المريض:', 'Patient:')}</b> ${a.patientName}</div>
        <div><b>${text('رقم الهاتف:', 'Phone:')}</b> ${a.patientPhone}</div>
      </div>
      ${a.notes ? `<p class="muted"><b>${text('ملاحظات الدكتور:', 'Doctor notes:')}</b> ${a.notes}</p>` : ''}
      ${['pending','approved'].includes(a.status) ? `<div class="card-actions"><button class="btn danger-btn" onclick="cancelAppointment(${a.id})">${text('إلغاء الحجز', 'Cancel appointment')}</button></div>` : ''}
    </div>
  `).join('');
}

async function loadAppointments() {
  try {
    const { appointments } = await api('/api/patient/appointments');
    renderAppointments(appointments);
  } catch (err) {
    location.href = '/';
  }
}

async function cancelAppointment(id) {
  if (!confirm(text('هل تريد إلغاء الحجز؟', 'Cancel this appointment?'))) return;
  try {
    await api('/api/appointments/' + id, { method: 'DELETE' });
    showMsg(text('تم إلغاء الحجز.', 'Appointment cancelled.'));
    loadAppointments();
  } catch (err) {
    showMsg(err.message, 'error');
  }
}
window.cancelAppointment = cancelAppointment;

document.getElementById('bookingForm').onsubmit = async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target).entries());
  try {
    await api('/api/appointments', { method: 'POST', body: JSON.stringify(data) });
    showMsg(text('تم تسجيل الحجز. في انتظار موافقة الدكتور.', 'Appointment saved. Waiting for doctor approval.'));
    e.target.reset();
    loadAppointments();
  } catch (err) {
    showMsg(err.message, 'error');
  }
};

document.getElementById('refreshBtn').onclick = loadAppointments;
document.getElementById('logoutBtn').onclick = async () => {
  await api('/api/logout', { method: 'POST' });
  location.href = '/';
};
document.getElementById('langToggle').onclick = () => setLang(lang === 'ar' ? 'en' : 'ar');

async function init() {
  const me = await api('/api/me');
  if (!me.user || me.user.role !== 'patient') return location.href = '/';
  currentUser = me.user;
  document.getElementById('welcomeTitle').textContent = (lang === 'ar' ? 'أهلاً، ' : 'Welcome, ') + currentUser.name;
  document.getElementById('userInfo').textContent = currentUser.email + ' • ' + currentUser.phone;

  const servicesRes = await api('/api/services');
  services = servicesRes.services;
  setLang(lang);
}
init();
