#!/usr/bin/env node
'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..');
var types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

var ALLOWED = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/site.css': 'site.css',
  '/site.js': 'site.js',
  '/catalog.json': 'catalog.json'
};

function resolveSitePath(urlPath) {
  var pathOnly = String(urlPath || '/').split('?')[0];
  if (pathOnly.length > 1 && pathOnly.charAt(pathOnly.length - 1) === '/') {
    pathOnly = pathOnly.slice(0, -1);
  }
  try {
    pathOnly = decodeURIComponent(pathOnly);
  } catch (error) {
    return null;
  }
  if (pathOnly.indexOf('\\') !== -1 || pathOnly.indexOf('\0') !== -1) return null;
  return ALLOWED[pathOnly] || null;
}

function listen(port, host) {
  var server = http.createServer(function (req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end('Method not allowed');
      return;
    }
    var file = resolveSitePath(req.url);
    if (!file) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    fs.readFile(path.join(root, file), function (error, data) {
      if (error) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': types[path.extname(file)] || 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      });
      if (req.method === 'HEAD') res.end();
      else res.end(data);
    });
  });
  server.listen(port, host);
  return server;
}

if (require.main === module) {
  var port = Number(process.env.PORT) || 8741;
  var host = process.env.HOST || '0.0.0.0';
  listen(port, host);
  console.log('SPFx setup planner listening on http://' + host + ':' + port);
}

module.exports = {
  resolveSitePath: resolveSitePath,
  listen: listen
};
