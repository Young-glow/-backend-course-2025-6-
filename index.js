const { program } = require('commander');
const http = require('http');
const fs = require('fs');
const path = require('path');

program
  .requiredOption('-h, --host <host>', 'server address')
  .requiredOption('-p, --port <port>', 'server port')
  .requiredOption('-c, --cache <cache>', 'cache directory');

program.parse(process.argv);

const options = program.opts();

if (!fs.existsSync(options.cache)) fs.mkdirSync(options.cache, { recursive: true });

const inventory = new Map();

const server = http.createServer((req, res) => {
  const urlParts = req.url.split('/');
  const id = urlParts[2];

  if (req.url === '/register' && req.method === 'POST') {
    let body = [];
    req.on('data', chunk => body.push(chunk));
    req.on('end', () => {
      const buf = Buffer.concat(body);
      const str = buf.toString();
      if (!str.includes('name="inventory_name"')) {
        res.writeHead(400);
        return res.end();
      }
      const newId = Date.now().toString();
      inventory.set(newId, { id: newId, name: "Item", description: "Desc", photo: `${newId}.jpg` });
      fs.writeFileSync(path.join(options.cache, `${newId}.jpg`), buf);
      res.writeHead(201);
      res.end(JSON.stringify({ id: newId }));
    });
    return;
  }

  if (req.url === '/search' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      const searchId = new URLSearchParams(body).get('id');
      const item = inventory.get(searchId);
      if (!item) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(item));
    });
    return;
  }

  if (urlParts[1] === 'inventory' && id) {
    if (!inventory.has(id)) {
      res.writeHead(404);
      return res.end();
    }
    if (urlParts[3] === 'photo') {
      const p = path.join(options.cache, `${id}.jpg`);
      if (!fs.existsSync(p)) {
        res.writeHead(404);
        return res.end();
      }
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      fs.createReadStream(p).pipe(res);
      return;
    }
    if (req.method === 'DELETE') {
      inventory.delete(id);
      res.writeHead(200);
      res.end();
      return;
    }
  }

  if (req.url === '/RegisterForm.html' || req.url === '/SearchForm.html') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(fs.readFileSync(`.${req.url}`));
    return;
  }

  res.writeHead(405);
  res.end();
});

server.listen(options.port, options.host);