/**
 * EduObserv Local Dev Server with InsForge CORS Proxy
 * 
 * This server:
 * 1. Serves static files from the current directory
 * 2. Proxies /insforge/* requests to the InsForge backend, bypassing browser CORS
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 3000;
const INSFORGE_HOST = 't64djc8m.ap-southeast.insforge.app';
const INSFORGE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

const MIME_TYPES = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
};

function setCorsHeaders(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, apikey, Prefer');
}

function proxyToInsForge(req, res, targetPath) {
    const options = {
        hostname: INSFORGE_HOST,
        port: 443,
        path: targetPath,
        method: req.method,
        headers: {
            ...req.headers,
            host: INSFORGE_HOST,
        }
    };

    // Remove headers that shouldn't be forwarded
    delete options.headers['connection'];

    const proxyReq = https.request(options, (proxyRes) => {
        console.log(`[Proxy] Response from InsForge: ${proxyRes.statusCode} for ${req.method} ${targetPath}`);
        setCorsHeaders(res);
        res.writeHead(proxyRes.statusCode, {
            ...proxyRes.headers,
            'access-control-allow-origin': '*',
            'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
            'access-control-allow-headers': 'Content-Type, Authorization, apikey, Prefer, X-Client-Info',
        });
        proxyRes.pipe(res);
    });

    proxyReq.on('error', (err) => {
        console.error('[Proxy] Error:', err.message);
        res.writeHead(502);
        res.end('Proxy error: ' + err.message);
    });

    req.pipe(proxyReq);
}

const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url);
    let pathname = parsedUrl.pathname;

    // Handle preflight OPTIONS requests
    if (req.method === 'OPTIONS') {
        setCorsHeaders(res);
        res.writeHead(204);
        res.end();
        return;
    }

    // Proxy /insforge/* to the InsForge backend (for explicit calls with prefix)
    if (pathname.startsWith('/insforge/')) {
        const targetPath = pathname.replace('/insforge', '') + (parsedUrl.search || '');
        console.log(`[Proxy] ${req.method} ${pathname} -> https://${INSFORGE_HOST}${targetPath}`);
        proxyToInsForge(req, res, targetPath);
        return;
    }

    // Proxy /api/* directly to the InsForge backend (SDK calls without prefix)
    if (pathname.startsWith('/api/')) {
        const targetPath = pathname + (parsedUrl.search || '');
        console.log(`[Proxy] ${req.method} ${pathname} -> https://${INSFORGE_HOST}${targetPath}`);
        proxyToInsForge(req, res, targetPath);
        return;
    }

    // Serve static files
    // Default to index.html for requests without extension
    let filePath = path.join(__dirname, pathname);
    
    // If the path has no extension or is a directory, try to serve the HTML file
    const ext = path.extname(filePath);
    if (!ext) {
        if (fs.existsSync(filePath + '.html')) {
            filePath += '.html';
        } else if (fs.existsSync(path.join(filePath, 'index.html'))) {
            filePath = path.join(filePath, 'index.html');
        }
    }

    fs.readFile(filePath, (err, data) => {
        if (err) {
            if (err.code === 'ENOENT') {
                res.writeHead(404);
                res.end('Not found: ' + pathname);
            } else {
                res.writeHead(500);
                res.end('Server error');
            }
            return;
        }

        const mimeType = MIME_TYPES[path.extname(filePath)] || 'application/octet-stream';
        setCorsHeaders(res);
        res.writeHead(200, { 'Content-Type': mimeType });
        res.end(data);
        console.log(`[Static] GET ${pathname} -> 200`);
    });
});

server.listen(PORT, () => {
    console.log(`\n🚀 EduObserv Dev Server running at http://localhost:${PORT}`);
    console.log(`   Proxying InsForge API: /insforge/* -> https://${INSFORGE_HOST}/*`);
    console.log(`   Press Ctrl+C to stop\n`);
});
