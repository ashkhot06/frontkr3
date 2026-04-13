const socket = io('https://localhost:3001');
const STORAGE_KEY = 'notes';

const homeBtn = document.getElementById('home-btn');
const aboutBtn = document.getElementById('about-btn');
const appContent = document.getElementById('app-content');

function loadHome() {
  homeBtn.classList.add('active');
  aboutBtn.classList.remove('active');
  appContent.innerHTML = `
    <div class="home-page">
      <h2>Добавить заметку</h2>
      <form id="note-form" class="row">
        <input type="text" id="note-input" class="col-9" placeholder="Введите заметку..." required>
        <button type="submit" class="col-3 button primary">Добавить</button>
      </form>
      <h2>Список заметок</h2>
      <ul id="notes-list"></ul>
    </div>
  `;
  initNotes();
}

function loadAbout() {
  aboutBtn.classList.add('active');
  homeBtn.classList.remove('active');
  appContent.innerHTML = `
    <div class="about-page">
      <h2>О приложении</h2>
      <p>Версия 1.0.0</p>
      <p>Приложение для заметок с поддержкой:</p>
      <ul>
        <li>HTTPS</li>
        <li>App Shell</li>
        <li>WebSocket</li>
        <li>Push-уведомления</li>
        <li>Офлайн-режим</li>
      </ul>
    </div>
  `;
}

homeBtn.addEventListener('click', loadHome);
aboutBtn.addEventListener('click', loadAbout);

function initNotes() {
  const form = document.getElementById('note-form');
  const input = document.getElementById('note-input');
  
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (text) {
        addNote(text);
        input.value = '';
      }
    });
  }
  loadNotes();
}

function loadNotes() {
  const notes = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  const list = document.getElementById('notes-list');
  
  if (!list) return;
  
  if (notes.length === 0) {
    list.innerHTML = '<li style="text-align:center;color:#999">✨ Нет заметок</li>';
    return;
  }
  
  list.innerHTML = notes.map((note, index) => `
    <li style="background:#f5f5f5; margin:10px 0; padding:10px; display:flex; justify-content:space-between">
      <span>${escapeHtml(note.text)}</span>
      <button class="delete-btn" data-index="${index}" style="background:#ff5252; color:white; border:none; padding:5px 10px; border-radius:5px">Удалить</button>
    </li>
  `).join('');
  
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.onclick = () => {
      const index = parseInt(btn.dataset.index);
      const notes = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      notes.splice(index, 1);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
      loadNotes();
    };
  });
}

function addNote(text) {
  const notes = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  notes.push({ id: Date.now(), text: text.trim() });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  loadNotes();
  socket.emit('newTask', { text: text.trim() });
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

socket.on('taskAdded', (task) => {
  loadNotes();
});

const VAPID_PUBLIC_KEY = 'BBAL-pxAJgeeXdLb7fbef8gIvvQUes-Lm6CWVY1aOkuacVXD6Gs1H6rZG51P-oQTxDoyUGbyIbFJsTf0FId7P34';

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
    console.error('Ошибка:', err);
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
      alert('Разрешите уведомления в настройках');
      return;
    }
    if (Notification.permission === 'default') {
      await Notification.requestPermission();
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
      .then(reg => console.log('SW зарегистрирован'))
      .catch(err => console.log('SW ошибка:', err));
  });
  
  navigator.serviceWorker.ready.then(async (registration) => {
    const subscription = await registration.pushManager.getSubscription();
    if (subscription && enablePushBtn && disablePushBtn) {
      enablePushBtn.style.display = 'none';
      disablePushBtn.style.display = 'inline-block';
    }
  });
}

loadHome();