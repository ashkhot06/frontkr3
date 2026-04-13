const socket = io('https://localhost:3001');
const STORAGE_KEY = 'notes';

const homeBtn = document.getElementById('home-btn');
const aboutBtn = document.getElementById('about-btn');
const appContent = document.getElementById('app-content');
const offlineBadge = document.getElementById('offline-badge');

let notes = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');

function saveNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.textContent = message;
  toast.style.cssText = 'position:fixed; bottom:80px; right:20px; background:#4285f4; color:white; padding:10px 20px; border-radius:8px; z-index:1000; animation:fadeIn 0.3s ease;';
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function renderNotes() {
  const container = document.getElementById('notes-list');
  if (!container) return;
  
  if (notes.length === 0) {
    container.innerHTML = '<li style="text-align:center;color:#999">✨ Нет заметок</li>';
    return;
  }
  
  container.innerHTML = notes.map((note, index) => {
    let reminderHtml = '';
    if (note.reminder) {
      const date = new Date(note.reminder);
      reminderHtml = `<div class="reminder-info">⏰ Напоминание: ${date.toLocaleString()}</div>`;
    }
    return `
      <li class="note-item">
        <div class="note-content">
          <div>${escapeHtml(note.text)}</div>
          ${reminderHtml}
        </div>
        <button class="delete-btn" data-index="${index}">🗑 Удалить</button>
      </li>
    `;
  }).join('');
  
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.onclick = () => {
      notes.splice(btn.dataset.index, 1);
      saveNotes();
      renderNotes();
    };
  });
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function loadHome() {
  homeBtn.classList.add('active');
  aboutBtn.classList.remove('active');
  appContent.innerHTML = `
    <div>
      <h2 style="text-align:center;">📝 Быстрая заметка</h2>
      <form id="note-form" style="display: flex; gap: 10px; margin-bottom: 30px;">
        <input type="text" id="note-input" class="input" style="flex:1;" placeholder="Текст заметки..." required>
        <button type="submit" class="button primary">➕ Добавить</button>
      </form>
      
      <h2 style="text-align:center;">⏰ Заметка с напоминанием</h2>
      <form id="reminder-form" style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 30px;">
        <input type="text" id="reminder-text" class="input" placeholder="Текст напоминания..." required>
        <input type="datetime-local" id="reminder-time" class="input" required>
        <button type="submit" class="button success">🔔 Добавить с напоминанием</button>
      </form>
      
      <h2 style="text-align:center;">📋 Список заметок</h2>
      <ul id="notes-list" style="list-style: none; padding: 0;"></ul>
    </div>
  `;
  
  initForms();
  renderNotes();
}

function loadAbout() {
  aboutBtn.classList.add('active');
  homeBtn.classList.remove('active');
  appContent.innerHTML = `
    <div>
      <h2 style="text-align:center;">ℹ️ О приложении</h2>
      <p style="text-align:center;"><strong>Версия 2.0.0</strong></p>
      <p>Возможности:</p>
      <ul>
        <li>✅ HTTPS</li>
        <li>✅ App Shell</li>
        <li>✅ WebSocket</li>
        <li>✅ Push-уведомления</li>
        <li>✅ Напоминания с откладыванием</li>
      </ul>
    </div>
  `;
}

function initForms() {
  const noteForm = document.getElementById('note-form');
  const noteInput = document.getElementById('note-input');
  
  if (noteForm) {
    noteForm.onsubmit = (e) => {
      e.preventDefault();
      const text = noteInput.value.trim();
      if (text) {
        notes.push({ id: Date.now(), text });
        saveNotes();
        renderNotes();
        noteInput.value = '';
        showToast('✅ Заметка добавлена');
      }
    };
  }
  
  const reminderForm = document.getElementById('reminder-form');
  const reminderText = document.getElementById('reminder-text');
  const reminderTime = document.getElementById('reminder-time');
  
if (reminderForm) {
  reminderForm.onsubmit = (e) => {
    e.preventDefault();
    const text = reminderText.value.trim();
    const time = reminderTime.value;
    if (text && time) {
      const timestamp = new Date(time).getTime();
      if (timestamp > Date.now()) {
        const id = Date.now();
        console.log('📤 Sending newReminder:', { id, text, time: timestamp });
        notes.push({ id, text, reminder: timestamp });
        saveNotes();
        renderNotes();
        socket.emit('newReminder', { id, text, time: timestamp });
        reminderText.value = '';
        reminderTime.value = '';
        showToast(`⏰ Напоминание установлено на ${new Date(timestamp).toLocaleString()}`);
      } else {
        alert('❌ Выберите будущее время!');
      }
    }
  };
}
}

socket.on('reminderSnoozed', (data) => {
  const { id, newTime } = data;
  const noteIndex = notes.findIndex(n => n.id === id);
  if (noteIndex !== -1) {
    notes[noteIndex].reminder = newTime;
    saveNotes();
    renderNotes();
    showToast(`⏰ Напоминание отложено на 5 минут (${new Date(newTime).toLocaleTimeString()})`);
  }
});

function updateNetworkStatus() {
  offlineBadge.style.display = navigator.onLine ? 'none' : 'block';
}

window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);

const VAPID_PUBLIC_KEY = 'BJJ5kIZKEDpNwzBVu3-rTucMRdXrg5HlZtBUDyL2vRd4gCioio5tQGS5Qn2v6xzX7emEHozid4bqXyv43VuhMXo';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function subscribeToPush() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
    await fetch('/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription)
    });
    console.log('✅ Подписка отправлена');
  } catch (err) {
    console.error('❌ Ошибка подписки:', err);
  }
}

async function unsubscribeFromPush() {
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await fetch('/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint })
      });
      await subscription.unsubscribe();
      console.log('❌ Отписка выполнена');
    }
  } catch (err) {
    console.error(err);
  }
}

const enablePushBtn = document.getElementById('enable-push');
const disablePushBtn = document.getElementById('disable-push');

if (enablePushBtn) {
  enablePushBtn.onclick = async () => {
    if (Notification.permission === 'denied') {
      alert('❌ Разрешите уведомления в настройках браузера');
      return;
    }
    if (Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        alert('❌ Необходимо разрешить уведомления');
        return;
      }
    }
    await subscribeToPush();
    enablePushBtn.style.display = 'none';
    disablePushBtn.style.display = 'inline-block';
  };
}

if (disablePushBtn) {
  disablePushBtn.onclick = async () => {
    await unsubscribeFromPush();
    disablePushBtn.style.display = 'none';
    enablePushBtn.style.display = 'inline-block';
  };
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(reg => console.log('✅ SW зарегистрирован'))
      .catch(err => console.log('❌ SW ошибка:', err));
  });
  
  navigator.serviceWorker.ready.then(async (registration) => {
    const subscription = await registration.pushManager.getSubscription();
    if (subscription && enablePushBtn && disablePushBtn) {
      enablePushBtn.style.display = 'none';
      disablePushBtn.style.display = 'inline-block';
    }
  });
}

homeBtn.onclick = loadHome;
aboutBtn.onclick = loadAbout;

loadHome();
updateNetworkStatus();