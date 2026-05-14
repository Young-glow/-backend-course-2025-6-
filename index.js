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

const swaggerUi = require('swagger-ui-express');

const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'Inventory Service API',
    version: '1.0.0',
    description: 'API для керування інвентарем'
  },
  paths: {
    '/register': {
      post: {
        summary: 'Реєстрація нового предмета',
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  inventory_name: { type: 'string' },
                  description: { type: 'string' },
                  photo: { type: 'string', format: 'binary' }
                },
                required: ['inventory_name', 'description', 'photo']
              }
            }
          }
        },
        responses: { 201: { description: 'Створено' } }
      }
    },
    '/inventory': {
      get: {
        summary: 'Отримати весь список',
        responses: { 200: { description: 'Успішно' } }
      }
    },
    '/inventory/{id}': {
      get: {
        summary: 'Отримати предмет за ID',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Успішно' }, 404: { description: 'Не знайдено' } }
      },
      put: {
        summary: 'Оновити текстові дані предмета',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  inventory_name: { type: 'string' },
                  description: { type: 'string' }
                }
              }
            }
          }
        },
        responses: { 200: { description: 'Оновлено' } }
      },
      delete: {
        summary: 'Видалити предмет',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Видалено' } }
      }
    },
    '/inventory/{id}/photo': {
      get: {
        summary: 'Отримати фото предмета',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Фото' } }
      },
      put: {
        summary: 'Update photo of inventory item',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                properties: {
                  photo: { type: 'string', format: 'binary' }
                }
              }
            }
          }
        },
        responses: { 200: { description: 'Фото оновлено' } }
      }
    },
    '/search': {
      post: {
        summary: 'Пошук предмета (POST x-www-form-urlencoded)',
        requestBody: {
          content: {
            'application/x-www-form-urlencoded': {
              schema: {
                type: 'object',
                properties: {
                  id: { type: 'string', description: 'ID предмета для пошуку' },
                  has_photo: { type: 'string', description: 'Чи додавати фото (true/false)' }
                },
                required: ['id']
              }
            }
          }
        },
        responses: { 200: { description: 'Знайдено' } }
      }
    }
  }
};

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

if (!fs.existsSync(options.cache)) {
  fs.mkdirSync(options.cache, { recursive: true });
}

const inventory = new Map();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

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

app.get('/inventory', (req, res) => {
  res.json(Array.from(inventory.values()));
});

app.get('/inventory/:id', (req, res) => {
  const item = inventory.get(req.params.id);
  if (!item) return res.status(404).json({ error: "Not found" });
  res.json(item);
});

app.get('/inventory/:id/photo', (req, res) => {
  const photoPath = path.resolve(options.cache, `${req.params.id}.jpg`);
  if (!fs.existsSync(photoPath)) return res.status(404).end();
  res.sendFile(photoPath);
});

app.put('/inventory/:id/photo', upload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No photo uploaded" });
  
  const photoPath = path.resolve(options.cache, `${req.params.id}.jpg`);

  fs.renameSync(req.file.path, photoPath);
  
  res.json({ message: "Photo updated successfully" });
});

app.put('/inventory/:id', (req, res) => {
  const item = inventory.get(req.params.id);
  if (!item) return res.status(404).json({ error: "Not found" });
  
  const { inventory_name, description } = req.body;
  if (inventory_name) item.inventory_name = inventory_name;
  if (description) item.description = description;
  
  res.json(item);
});

app.delete('/inventory/:id', (req, res) => {
  const photoPath = path.join(options.cache, `${req.params.id}.jpg`);
  if (fs.existsSync(photoPath)) fs.unlinkSync(photoPath);
  inventory.delete(req.params.id);
  res.json({ message: "Deleted" });
});

app.get('/search', (req, res) => {
  const { id, includePhoto } = req.query; 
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

app.get('/RegisterForm.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'RegisterForm.html'));
});

app.get('/SearchForm.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'SearchForm.html'));
});

app.use((req, res) => {
  res.status(405).json({ error: "Method not allowed" });
});

app.listen(options.port, options.host, () => {
  console.log(`Express server running at http://${options.host}:${options.port}/`);
});