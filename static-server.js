const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const ROOT = __dirname;

const mimeTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.webmanifest': 'application/manifest+json',
    '.webp': 'image/webp',
};

const server = http.createServer((req, res) => {
    let urlPath = req.url.split('?')[0];
    if (urlPath === '/') urlPath = '/index.html';
    const filePath = path.join(ROOT, urlPath);
    const ext = path.extname(filePath);
    const contentType = mimeTypes[ext] || 'text/plain';

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(404, { 'Content-Type': 'text/html' });
            res.end('<h2>404 - File Not Found</h2>');
        } else {
            const headers = { 'Content-Type': contentType };
            if (urlPath === '/sw.js' || urlPath === '/manifest.json') {
                headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
            }
            res.writeHead(200, headers);
            res.end(data);
        }
    });
});

server.listen(PORT, () => {
    console.log(`\n🚀 Static server running!`);
    console.log(`   App:       http://localhost:${PORT}/index.html`);
    console.log(`   Login:     http://localhost:${PORT}/login.html`);
    console.log(`   Help page: http://localhost:${PORT}/help.html\n`);
});
