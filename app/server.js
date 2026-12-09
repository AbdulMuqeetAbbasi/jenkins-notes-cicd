const express = require('express');
const mongoose = require('mongoose');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URL = process.env.MONGO_URL || 'mongodb://localhost:27017/notesdb';

const Note = mongoose.model('Note', new mongoose.Schema({
  title: { type: String, required: true },
  body: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
}));

app.use(express.urlencoded({ extended: false }));

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;'
}[c]));

app.get('/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'db-down' });
});

app.get('/', async (req, res) => {
  const notes = await Note.find().sort({ createdAt: -1 });
  const items = notes.map((n) =>
    `<li class="note"><strong>${escapeHtml(n.title)}</strong>: ${escapeHtml(n.body)}</li>`
  ).join('');
  res.send(`<!DOCTYPE html>
<html><head><title>Student Notes</title></head>
<body>
  <h1 id="heading">Student Notes</h1>
  <p>Abdul Muqeet - FA23-BCT-001</p>
  <form id="note-form" method="POST" action="/notes">
    <input id="title" name="title" placeholder="Title" required>
    <input id="body" name="body" placeholder="Body">
    <button id="submit" type="submit">Add Note</button>
  </form>
  <ul id="notes">${items}</ul>
</body></html>`);
});

app.post('/notes', async (req, res) => {
  const title = (req.body.title || '').trim();
  if (!title) return res.status(400).send('Title required');
  await Note.create({ title, body: req.body.body || '' });
  return res.redirect('/');
});

async function start() {
  await mongoose.connect(MONGO_URL);
  app.listen(PORT, () => console.log(`Notes app listening on ${PORT}`));
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Startup failed', err);
    process.exit(1);
  });
}

module.exports = { app, escapeHtml };
