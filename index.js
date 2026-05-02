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

if (!fs.existsSync(options.cache)) {
  fs.mkdirSync(options.cache, { recursive: true });
}

const inventory = new Map();

const server = http.createServer((req, res) => {
  const urlParts = req.url.split('/');

  if (req.url === '/register' && req.method === 'POST') {
    let body = [];
    req.on('data', (chunk) => body.push(chunk));
    req.on('end', () => {
      const data = Buffer.concat(body).toString();
      if (!data.includes('name="inventory_name"')) {
        res.writeHead(400);
        return res.end('Bad Request');
      }
      const id = Date.now().toString();
      inventory.set(id, { id, name: "Item", description: "Desc" });
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id }));
    });
    return;
  }

  if (req.url === '/inventory' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(Array.from(inventory.values())));
    return;
  }

  if (urlParts[1] === 'inventory' && urlParts[2] && req.method === 'GET' && !urlParts[3]) {
    const item = inventory.get(urlParts[2]);
    if (!item) {
      res.writeHead(404);
      return res.end('Not Found');
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(item));
    return;
  }

  if (req.url === '/RegisterForm.html' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(fs.readFileSync('./RegisterForm.html'));
    return;
  }

  res.writeHead(405);
  res.end();
});

server.listen(options.port, options.host);