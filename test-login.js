const https = require('https');

const host = 't64djc8m.ap-southeast.insforge.app';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

async function login(path, email, password) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify({ email, password });
        const options = {
            hostname: host,
            port: 443,
            path: path,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': anonKey
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                console.log(`POST ${path} - Status: ${res.statusCode}`);
                try {
                    const json = JSON.parse(data);
                    resolve(json);
                } catch (e) {
                    resolve(data);
                }
            });
        });

        req.on('error', (e) => {
            console.error(`Error POST ${path}: ${e.message}`);
            resolve(null);
        });
        req.write(payload);
        req.end();
    });
}

async function start() {
    const endpoints = [
        '/api/auth/token',
        '/auth/v1/token?grant_type=password',
        '/rest/v1/auth/token',
        '/api/auth/signin'
    ];
    
    for (const ep of endpoints) {
        console.log(`Trying ${ep}...`);
        const res = await login(ep, 'admin@eduobserve.com', 'EduTest2026!');
        if (res) {
            console.log('Result:', JSON.stringify(res).substring(0, 200));
            if (res.access_token || res.accessToken) {
                console.log('SUCCESS!');
                break;
            }
        }
        console.log('---');
    }
}

start();
