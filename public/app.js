let lang = localStorage.getItem('lang') || 'ar';

function setLang(newLang) {
  lang = newLang;
  localStorage.setItem('lang', lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  document.querySelectorAll('[data-ar]').forEach(el => {
    el.textContent = el.dataset[lang];
  });

  const toggle = document.getElementById('langToggle');
  if (toggle) toggle.textContent = lang === 'ar' ? 'English' : 'العربية';
}

function text(ar, en) {
  return lang === 'ar' ? ar : en;
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Error');
  return data;
}

function formToJson(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function showMsg(id, message, type = 'success') {
  const box = document.getElementById(id);
  box.textContent = message;
  box.className = 'message ' + type;
}

const modal = document.getElementById('authModal');
document.getElementById('loginOpen').onclick = () => modal.classList.add('open');
document.getElementById('bookingLoginBtn').onclick = () => modal.classList.add('open');
document.getElementById('closeModal').onclick = () => modal.classList.remove('open');
document.querySelectorAll('.open-auth').forEach(el => el.onclick = () => modal.classList.add('open'));

document.querySelectorAll('.auth-tab').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.auth-tab,.auth-panel').forEach(el => el.classList.remove('active'));
    button.classList.add('active');
    document.getElementById(button.dataset.tab).classList.add('active');
  });
});

document.getElementById('patientLogin').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/api/login', { method: 'POST', body: JSON.stringify(formToJson(e.target)) });
    showMsg('authMsg', text('تم تسجيل دخول المريض، جاري التحويل...', 'Patient login successful, redirecting...'));
    setTimeout(() => location.href = '/dashboard', 500);
  } catch (err) {
    showMsg('authMsg', err.message, 'error');
  }
};

document.getElementById('register').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/api/register', { method: 'POST', body: JSON.stringify(formToJson(e.target)) });
    showMsg('authMsg', text('تم إنشاء الحساب، جاري التحويل...', 'Account created, redirecting...'));
    setTimeout(() => location.href = '/dashboard', 500);
  } catch (err) {
    showMsg('authMsg', err.message, 'error');
  }
};

document.getElementById('doctorLogin').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/api/doctor-login', { method: 'POST', body: JSON.stringify(formToJson(e.target)) });
    showMsg('authMsg', text('تم دخول الدكتور، جاري التحويل...', 'Doctor login successful, redirecting...'));
    setTimeout(() => location.href = '/doctor', 500);
  } catch (err) {
    showMsg('authMsg', err.message, 'error');
  }
};

document.getElementById('contactForm').onsubmit = (e) => {
  e.preventDefault();
  document.getElementById('contactSuccess').style.display = 'block';
  e.target.reset();
};

document.getElementById('langToggle').onclick = () => setLang(lang === 'ar' ? 'en' : 'ar');

api('/api/me').then(({ user }) => {
  if (user?.role === 'patient') location.href = '/dashboard';
  if (user?.role === 'doctor') location.href = '/doctor';
}).catch(() => {});

setLang(lang);
