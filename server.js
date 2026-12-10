const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const { DatabaseSync } = require('node:sqlite');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'agendamentos.db');
const PUBLIC_DIR = path.join(__dirname, 'public');

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS agendamentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente TEXT NOT NULL,
    telefone TEXT NOT NULL,
    servico TEXT NOT NULL,
    data TEXT NOT NULL,
    hora TEXT NOT NULL,
    observacoes TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Agendado',
    criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

const allowedStatuses = new Set(['Agendado', 'Confirmado', 'Em atendimento', 'Concluído', 'Cancelado']);

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('Corpo da requisição muito grande.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch { reject(new Error('JSON inválido.')); }
    });
    req.on('error', reject);
  });
}

function normalize(input) {
  return {
    cliente: String(input.cliente ?? '').trim(),
    telefone: String(input.telefone ?? '').trim(),
    servico: String(input.servico ?? '').trim(),
    data: String(input.data ?? '').trim(),
    hora: String(input.hora ?? '').trim(),
    observacoes: String(input.observacoes ?? '').trim(),
    status: String(input.status ?? 'Agendado').trim()
  };
}

function validate(a) {
  const errors = [];
  if (a.cliente.length < 3) errors.push('Informe o nome do cliente com pelo menos 3 caracteres.');
  if (a.telefone.length < 8) errors.push('Informe um telefone válido.');
  if (a.servico.length < 2) errors.push('Informe o serviço.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.data)) errors.push('Informe uma data válida.');
  if (!/^\d{2}:\d{2}$/.test(a.hora)) errors.push('Informe um horário válido.');
  if (!allowedStatuses.has(a.status)) errors.push('Status inválido.');
  return errors;
}

function hasConflict(data, hora, ignoreId = null) {
  let row;
  if (ignoreId == null) {
    row = db.prepare(`SELECT id FROM agendamentos WHERE data = ? AND hora = ? AND status <> 'Cancelado' LIMIT 1`).get(data, hora);
  } else {
    row = db.prepare(`SELECT id FROM agendamentos WHERE data = ? AND hora = ? AND id <> ? AND status <> 'Cancelado' LIMIT 1`).get(data, hora, ignoreId);
  }
  return Boolean(row);
}

function listAppointments(url) {
  const q = (url.searchParams.get('q') || '').trim();
  const data = (url.searchParams.get('data') || '').trim();
  let sql = 'SELECT * FROM agendamentos WHERE 1=1';
  const params = [];
  if (q) {
    sql += ' AND (cliente LIKE ? OR servico LIKE ? OR telefone LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (data) {
    sql += ' AND data = ?';
    params.push(data);
  }
  sql += ' ORDER BY data ASC, hora ASC, id ASC';
  return db.prepare(sql).all(...params);
}

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  const id = parts.length === 3 ? Number(parts[2]) : null;

  if (req.method === 'GET' && url.pathname === '/api/agendamentos') {
    return sendJson(res, 200, { data: listAppointments(url) });
  }

  if (req.method === 'GET' && parts[0] === 'api' && parts[1] === 'agendamentos' && Number.isInteger(id)) {
    const row = db.prepare('SELECT * FROM agendamentos WHERE id = ?').get(id);
    if (!row) return sendJson(res, 404, { error: 'Agendamento não encontrado.' });
    return sendJson(res, 200, { data: row });
  }

  if (req.method === 'POST' && url.pathname === '/api/agendamentos') {
    try {
      const data = normalize(await readBody(req));
      const errors = validate(data);
      if (errors.length) return sendJson(res, 400, { error: 'Dados inválidos.', details: errors });
      if (hasConflict(data.data, data.hora)) return sendJson(res, 409, { error: 'Já existe um agendamento ativo para esta data e horário.' });
      const stmt = db.prepare(`
        INSERT INTO agendamentos (cliente, telefone, servico, data, hora, observacoes, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      const result = stmt.run(data.cliente, data.telefone, data.servico, data.data, data.hora, data.observacoes, data.status);
      const row = db.prepare('SELECT * FROM agendamentos WHERE id = ?').get(result.lastInsertRowid);
      return sendJson(res, 201, { message: 'Agendamento criado com sucesso.', data: row });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'PUT' && parts[0] === 'api' && parts[1] === 'agendamentos' && Number.isInteger(id)) {
    const current = db.prepare('SELECT * FROM agendamentos WHERE id = ?').get(id);
    if (!current) return sendJson(res, 404, { error: 'Agendamento não encontrado.' });
    try {
      const data = normalize(await readBody(req));
      const errors = validate(data);
      if (errors.length) return sendJson(res, 400, { error: 'Dados inválidos.', details: errors });
      if (hasConflict(data.data, data.hora, id)) return sendJson(res, 409, { error: 'Já existe outro agendamento ativo para esta data e horário.' });
      db.prepare(`
        UPDATE agendamentos
        SET cliente = ?, telefone = ?, servico = ?, data = ?, hora = ?, observacoes = ?, status = ?, atualizado_em = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(data.cliente, data.telefone, data.servico, data.data, data.hora, data.observacoes, data.status, id);
      const row = db.prepare('SELECT * FROM agendamentos WHERE id = ?').get(id);
      return sendJson(res, 200, { message: 'Agendamento atualizado com sucesso.', data: row });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'DELETE' && parts[0] === 'api' && parts[1] === 'agendamentos' && Number.isInteger(id)) {
    const current = db.prepare('SELECT id FROM agendamentos WHERE id = ?').get(id);
    if (!current) return sendJson(res, 404, { error: 'Agendamento não encontrado.' });
    db.prepare('DELETE FROM agendamentos WHERE id = ?').run(id);
    return sendJson(res, 200, { message: 'Agendamento excluído com sucesso.' });
  }

  return sendJson(res, 404, { error: 'Rota não encontrada.' });
}

function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  const filePath = path.normalize(path.join(PUBLIC_DIR, pathname));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403); res.end('Acesso negado'); return;
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Arquivo não encontrado.');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const types = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8',
      '.svg': 'image/svg+xml',
      '.png': 'image/png'
    };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  return serveStatic(req, res, url);
});

server.listen(PORT, () => {
  console.log(`MVP em execução: http://localhost:${PORT}`);
  console.log(`Banco de dados: ${DB_PATH}`);
});
