const express = require('express');
const https = require('https');
const fs = require('fs');
const socketIo = require('socket.io');
const webpush = require('web-push');
const bodyParser = require('body-parser');
const cors = require('cors');

const vapidKeys = {
  publicKey: 'BJJ5kIZKEDpNwzBVu3-rTucMRdXrg5HlZtBUDyL2vRd4gCioio5tQGS5Qn2v6xzX7emEHozid4bqXyv43VuhMXo',
  privateKey: 'H8piIA_Lseal2Lb6D8xEosHP_6LcUELpShSgCcDTfVk'
};

webpush.setVapidDetails('mailto:test@example.com', vapidKeys.publicKey, vapidKeys.privateKey);

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(__dirname));

let subscriptions = [];
const reminders = new Map();

let options;
try {
  options = {
    key: fs.readFileSync('localhost+2-key.pem'),
    cert: fs.readFileSync('localhost+2.pem')
  };
} catch (e) {
  options = {
    key: fs.readFileSync('key.pem'),
    cert: fs.readFileSync('cert.pem')
  };
}

const server = https.createServer(options, app);
const io = socketIo(server, { cors: { origin: '*' } });

io.on('connection', (socket) => {
  console.log('✅ Client connected:', socket.id);

  socket.on('newReminder', (reminder) => {
    const id = reminder.id;
    const text = reminder.text;
    const time = reminder.time;
    const delay = time - Date.now();
    
    console.log(`📥 New reminder: id=${id}, text=${text}, delay=${Math.round(delay/1000)}s`);
    
    if (delay <= 0) return;

    const timer = setTimeout(() => {
      console.log(`🔔 Sending push for reminder: ${id}`);
      const payload = JSON.stringify({ title: 'Напоминание', body: text, id: id });
      subscriptions.forEach(sub => {
        webpush.sendNotification(sub, payload).catch(err => console.error('Push error:', err));
      });
      // НЕ УДАЛЯЕМ СРАЗУ! Помечаем как отправленное, но оставляем для snooze
      const reminderData = reminders.get(id);
      if (reminderData) {
        reminderData.sent = true;
        reminders.set(id, reminderData);
      }
    }, delay);

    reminders.set(id, { timer, text, reminderTime: time, sent: false });
    console.log('💾 Reminder saved. Active:', Array.from(reminders.keys()));
  });

  socket.on('disconnect', () => console.log('❌ Client disconnected:', socket.id));
});

app.post('/subscribe', (req, res) => {
  const sub = req.body;
  const exists = subscriptions.some(s => s.endpoint === sub.endpoint);
  if (!exists) subscriptions.push(sub);
  console.log('📋 Subscription added, total:', subscriptions.length);
  res.json({ ok: true });
});

app.post('/unsubscribe', (req, res) => {
  subscriptions = subscriptions.filter(s => s.endpoint !== req.body.endpoint);
  console.log('📋 Subscription removed, total:', subscriptions.length);
  res.json({ ok: true });
});

app.post('/snooze', (req, res) => {
  const id = parseInt(req.query.id);
  console.log(`⏰ Snooze request for ID: ${id}`);
  console.log('Active reminders:', Array.from(reminders.keys()));
  
  const reminder = reminders.get(id);
  if (!reminder) {
    console.log('❌ Reminder not found!');
    return res.status(400).json({ error: 'Reminder not found' });
  }

  console.log(`✅ Reminder found. Sent: ${reminder.sent}, Text: ${reminder.text}`);
  
  // Отменяем старый таймер
  clearTimeout(reminder.timer);
  
  // Новое время через 5 минут
  const newDelay = 5 * 60 * 1000;
  const newTime = Date.now() + newDelay;
  
  const newTimer = setTimeout(() => {
    console.log(`🔔 Sending snoozed push for ID: ${id}`);
    const payload = JSON.stringify({ title: 'Отложено', body: reminder.text, id: id });
    subscriptions.forEach(sub => {
      webpush.sendNotification(sub, payload).catch(console.error);
    });
    reminders.delete(id);
  }, newDelay);

  reminders.set(id, { timer: newTimer, text: reminder.text, reminderTime: newTime, sent: false });
  
  io.emit('reminderSnoozed', { id, newTime });
  
  console.log(`✅ Reminder snoozed until: ${new Date(newTime).toLocaleString()}`);
  res.json({ ok: true, newTime });
});

const PORT = 3001;
server.listen(PORT, () => console.log(`🚀 Server: https://localhost:${PORT}`));