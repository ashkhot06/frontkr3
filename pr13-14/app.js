const form = document.getElementById('note-form');
const input = document.getElementById('note-input');
const list = document.getElementById('notes-list');
const statsEl = document.getElementById('stats');
const offlineBadge = document.getElementById('offline-badge');

const STORAGE_KEY = 'notes';

function loadNotes() {
  const notes = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  updateStats(notes.length);
  
  if (notes.length === 0) {
    list.innerHTML = '<li class="empty-message">✨ Нет заметок. Добавьте первую!</li>';
    return;
  }
  
  list.innerHTML = notes.map((note, index) => `
    <li>
      <span>${escapeHtml(note)}</span>
      <button class="delete-btn" data-index="${index}">🗑 Удалить</button>
    </li>
  `).join('');
  
  document.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const index = parseInt(btn.dataset.index);
      deleteNote(index);
    });
  });
}

function addNote(text) {
  if (!text.trim()) return;
  
  const notes = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  notes.push(text.trim());
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  loadNotes();
}

function deleteNote(index) {
  const notes = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  notes.splice(index, 1);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  loadNotes();
}

function updateStats(count) {
  const word = count === 1 ? 'заметка' : (count >= 2 && count <= 4 ? 'заметки' : 'заметок');
  statsEl.textContent = `📊 Всего ${count} ${word}`;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (text) {
    addNote(text);
    input.value = '';
    input.focus();
  }
});

function updateNetworkStatus() {
  if (!navigator.onLine) {
    offlineBadge.style.display = 'block';
    offlineBadge.textContent = '📡 Офлайн режим';
    offlineBadge.style.background = '#ff9800';
  } else {
    offlineBadge.style.display = 'none';
  }
}

window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);

loadNotes();
updateNetworkStatus();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/pr13-14/sw.js');
      console.log('✅ ServiceWorker зарегистрирован:', registration.scope);
      
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        console.log('🔄 Обнаружено обновление Service Worker');
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            console.log('📦 Доступна новая версия, обновите страницу');
          }
        });
      });
      
    } catch (err) {
      console.error('❌ Ошибка регистрации ServiceWorker: ', err);
    }
  });
  
  navigator.serviceWorker.ready.then(() => {
    console.log('🎯 Service Worker готов к работе');
  });
}