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

const inventory = new Map();

const server = http.createServer((req, res) => {
  const urlParts = req.url.split('/');
  const id = urlParts[2];

  if (req.url === '/register' && req.method === 'POST') {
    let body = [];
    req.on('data', (chunk) => body.push(chunk));
    req.on('end', () => {
      const data = Buffer.concat(body).toString();
      if (!data.includes('name="inventory_name"')) {
        res.writeHead(400);
        return res.end();
      }
      const newId = Date.now().toString();
      inventory.set(newId, { id: newId, name: "Item", description: "Desc" });
      res.writeHead(201);
      res.end(JSON.stringify({ id: newId }));
    });
    return;
  }

  if (urlParts[1] === 'inventory' && id) {
    if (!inventory.has(id)) {
      res.writeHead(404);
      return res.end();
    }

    if (req.method === 'GET' && !urlParts[3]) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(inventory.get(id)));
    } else if (req.method === 'PUT' && !urlParts[3]) {
      let body = '';
      req.on('data', chunk => body += chunk);
      req.on('end', () => {
        const update = JSON.parse(body);
        const item = inventory.get(id);
        inventory.set(id, { ...item, ...update });
        res.writeHead(200);
        res.end();
      });
    } else if (req.method === 'DELETE') {
      inventory.delete(id);
      res.writeHead(200);
      res.end();
    }
    return;
  }

  if (req.url === '/inventory' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(Array.from(inventory.values())));
    return;
  }

  res.writeHead(405);
  res.end();
});

server.listen(options.port, options.host);