let lang = localStorage.getItem('lang') || 'ar';

function setLang(newLang) {
  lang = newLang;
  localStorage.setItem('lang', lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-ar]').forEach(el => el.textContent = el.dataset[lang]);
  document.getElementById('langToggle').textContent = lang === 'ar' ? 'English' : 'العربية';
  loadAll();
}

function text(ar, en) { return lang === 'ar' ? ar : en; }

async function api(url, options = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Error');
  return data;
}

function msg(message, type = 'success') {
  const box = document.getElementById('doctorMsg');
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

function badge(status) {
  return `<span class="status ${status}">${statusLabel(status)}</span>`;
}

function renderAppointments(appointments) {
  const list = document.getElementById('appointmentsList');
  if (!appointments.length) {
    list.innerHTML = `<div class="empty">${text('لا توجد مواعيد.', 'No appointments found.')}</div>`;
    return;
  }

  list.innerHTML = appointments.map(a => `
    <div class="appointment-card">
      <div class="appointment-top">
        <div>
          <h3>#${a.id} — ${a.service}</h3>
          <p class="muted">${a.reason}</p>
        </div>
        ${badge(a.status)}
      </div>
      <div class="meta-grid">
        <div><b>${text('المريض:', 'Patient:')}</b> ${a.patientName || '-'}</div>
        <div><b>${text('الهاتف:', 'Phone:')}</b> ${a.patientPhone || '-'}</div>
        <div><b>${text('البريد:', 'Email:')}</b> ${a.patientEmail || '-'}</div>
        <div><b>${text('الموعد:', 'Appointment:')}</b> ${a.date} - ${a.time}</div>
      </div>
      <div class="card-actions">
        <button class="btn secondary" onclick="setStatus(${a.id}, 'approved')">${text('موافقة', 'Approve')}</button>
        <button class="btn secondary" onclick="setStatus(${a.id}, 'completed')">${text('تم الكشف', 'Completed')}</button>
        <button class="btn danger-btn" onclick="setStatus(${a.id}, 'cancelled')">${text('إلغاء', 'Cancel')}</button>
      </div>
      <div class="notes-area">
        <textarea id="notes-${a.id}" placeholder="${text('اكتب ملاحظات للمريض...', 'Write notes for patient...')}">${a.notes || ''}</textarea>
        <button class="btn primary" onclick="saveNotes(${a.id})">${text('حفظ الملاحظات', 'Save notes')}</button>
      </div>
    </div>
  `).join('');
}

async function loadStats() {
  const { stats } = await api('/api/doctor/stats');
  document.getElementById('statTotal').textContent = stats.total;
  document.getElementById('statPending').textContent = stats.pending;
  document.getElementById('statApproved').textContent = stats.approved;
  document.getElementById('statCompleted').textContent = stats.completed;
}

async function loadAppointments() {
  const { appointments } = await api('/api/doctor/appointments');
  renderAppointments(appointments);
}

async function loadAll() {
  try {
    await loadStats();
    await loadAppointments();
  } catch (err) {
    location.href = '/';
  }
}

async function setStatus(id, status) {
  try {
    await api(`/api/doctor/appointments/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    msg(text('تم تحديث حالة الحجز.', 'Appointment status updated.'));
    loadAll();
  } catch (err) {
    msg(err.message, 'error');
  }
}

async function saveNotes(id) {
  try {
    const notes = document.getElementById('notes-' + id).value;
    await api(`/api/doctor/appointments/${id}/notes`, { method: 'PATCH', body: JSON.stringify({ notes }) });
    msg(text('تم حفظ الملاحظات.', 'Notes saved.'));
    loadAll();
  } catch (err) {
    msg(err.message, 'error');
  }
}

window.setStatus = setStatus;
window.saveNotes = saveNotes;

document.getElementById('refreshBtn').onclick = loadAll;
document.getElementById('logoutBtn').onclick = async () => {
  await api('/api/logout', { method: 'POST' });
  location.href = '/';
};
document.getElementById('langToggle').onclick = () => setLang(lang === 'ar' ? 'en' : 'ar');

setLang(lang);
