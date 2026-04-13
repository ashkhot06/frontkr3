const express = require('express');
const https = require('https');
const fs = require('fs');
const socketIo = require('socket.io');
const webpush = require('web-push');
const bodyParser = require('body-parser');
const cors = require('cors');

const vapidKeys = {
  publicKey: 'BBAL-pxAJgeeXdLb7fbef8gIvvQUes-Lm6CWVY1aOkuacVXD6Gs1H6rZG51P-oQTxDoyUGbyIbFJsTf0FId7P34',
  privateKey: 'jEFu97887F9khvpv1KU75_tnrWc-mWIRzT0IiVAPgLs'
};

webpush.setVapidDetails(
  'mailto:student@example.com',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(__dirname));

let subscriptions = new Set();

const options = {
  key: fs.readFileSync('localhost+2-key.pem'),
  cert: fs.readFileSync('localhost+2.pem')
};

const server = https.createServer(options, app);
const io = socketIo(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

io.on('connection', (socket) => {
  console.log('Клиент подключён:', socket.id);

  socket.on('newTask', (task) => {
    console.log('Новая задача:', task);
    io.emit('taskAdded', task);

    const payload = JSON.stringify({
      title: 'Новая заметка',
      body: task.text
    });

    // Отправляем push только один раз
    if (subscriptions.size > 0) {
      const firstSubscription = Array.from(subscriptions)[0];
      webpush.sendNotification(firstSubscription, payload).catch(err => console.error('Push error:', err));
    }
  });

  socket.on('disconnect', () => {
    console.log('Клиент отключён:', socket.id);
  });
});

app.post('/subscribe', (req, res) => {
  const subscription = req.body;
  subscriptions.add(subscription);
  console.log('Подписка сохранена, всего:', subscriptions.size);
  res.status(201).json({ message: 'Подписка сохранена' });
});

app.post('/unsubscribe', (req, res) => {
  const { endpoint } = req.body;
  for (let sub of subscriptions) {
    if (sub.endpoint === endpoint) {
      subscriptions.delete(sub);
      break;
    }
  }
  console.log('Подписка удалена, осталось:', subscriptions.size);
  res.status(200).json({ message: 'Подписка удалена' });
});

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`HTTPS сервер: https://localhost:${PORT}`);
});