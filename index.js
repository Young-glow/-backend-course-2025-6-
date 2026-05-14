const express = require('express');
const multer = require('multer');
const { Command } = require('commander');
const fs = require('fs');
const path = require('path');

const program = new Command();
program
  .requiredOption('-h, --host <host>', 'host')
  .requiredOption('-p, --port <port>', 'port')
  .requiredOption('-c, --cache <path>', 'cache');

program.parse(process.argv);
const options = program.opts();

const app = express();
const upload = multer({ dest: options.cache });

if (!fs.existsSync(options.cache)) {
  fs.mkdirSync(options.cache, { recursive: true });
}

const inventory = new Map();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 1. Реєстрація (POST)
app.post('/register', upload.single('photo'), (req, res) => {
  const { inventory_name, description } = req.body || {};
  const newId = Date.now().toString();
  
  if (req.file) {
    const targetPath = path.join(options.cache, `${newId}.jpg`);
    fs.renameSync(req.file.path, targetPath);
  }

  const newItem = {
    id: newId,
    inventory_name: inventory_name || "Unknown",
    description: description || "No description",
    photo: `/inventory/${newId}/photo`
  };

  inventory.set(newId, newItem);
  res.status(201).json(newItem);
});

// 2. Отримання всього списку (ВИПРАВЛЕНО: додано req)
app.get('/inventory', (req, res) => {
  res.json(Array.from(inventory.values()));
});

// 3. Отримання конкретної речі
app.get('/inventory/:id', (req, res) => {
  const item = inventory.get(req.params.id);
  if (!item) return res.status(404).json({ error: "Not found" });
  res.json(item);
});

// 4. Отримання фото
app.get('/inventory/:id/photo', (req, res) => {
  const photoPath = path.resolve(options.cache, `${req.params.id}.jpg`);
  if (!fs.existsSync(photoPath)) return res.status(404).end();
  res.sendFile(photoPath);
});

app.put('/inventory/:id/photo', upload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No photo uploaded" });
  
  const photoPath = path.resolve(options.cache, `${req.params.id}.jpg`);
  
  // Перейменовуємо новий файл на місце старого
  fs.renameSync(req.file.path, photoPath);
  
  res.json({ message: "Photo updated successfully" });
});

// 5. Оновлення даних (PUT)
app.put('/inventory/:id', (req, res) => {
  const item = inventory.get(req.params.id);
  if (!item) return res.status(404).json({ error: "Not found" });
  
  const { inventory_name, description } = req.body;
  if (inventory_name) item.inventory_name = inventory_name;
  if (description) item.description = description;
  
  res.json(item);
});

// 6. Видалення (DELETE)
app.delete('/inventory/:id', (req, res) => {
  const photoPath = path.join(options.cache, `${req.params.id}.jpg`);
  if (fs.existsSync(photoPath)) fs.unlinkSync(photoPath);
  inventory.delete(req.params.id);
  res.json({ message: "Deleted" });
});

// 7. Пошук (POST)
app.get('/search', (req, res) => {
  const { id, includePhoto } = req.query; // Браузер кладе дані в query
  const item = inventory.get(id);

  if (!item) return res.status(404).json({ error: "Item not found" });

  let result = { ...item };
  if (includePhoto === 'on') {
    result.description += ` (Фото: ${item.photo})`;
  }
  res.json(result);
});

app.post('/search', (req, res) => {
  const { id, has_photo } = req.body;
  const item = inventory.get(id);

  if (!item) {
    return res.status(404).json({ error: "Not found" });
  }

  let result = { ...item };
  if (has_photo === 'true' || has_photo === true) {
    result.description += ` (Фото: ${item.photo})`;
  }

  res.json(result);
});

// 8 та 9. Форми (GET)
// 8. Форма реєстрації
app.get('/RegisterForm.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'RegisterForm.html'));
});

// 9. Форма пошуку
app.get('/SearchForm.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'SearchForm.html'));
});

// 10. Обробка неіснуючих методів
app.use((req, res) => {
  res.status(405).json({ error: "Method not allowed" });
});

app.listen(options.port, options.host, () => {
  console.log(`Express server running at http://${options.host}:${options.port}/`);
});