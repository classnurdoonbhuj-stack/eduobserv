const https = require('https');

const host = 't64djc8m.ap-southeast.insforge.app';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

function check(method, path, body) {
    return new Promise((resolve, reject) => {
        const payload = body ? JSON.stringify(body) : null;
        const options = {
            hostname: host,
            port: 443,
            path: path,
            method: method,
            headers: {
                'Authorization': `Bearer ${anonKey}`,
                'apikey': anonKey,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                console.log(`${method} ${path} - Status: ${res.statusCode}`);
                console.log(`Response: ${data}`);
                resolve({ status: res.statusCode, data });
            });
        });

        req.on('error', (e) => {
            console.error(`Error ${method} ${path}: ${e.message}`);
            reject(e);
        });
        if (payload) req.write(payload);
        req.end();
    });
}

async function start() {
    try {
        console.log('--- TEST: POST to /rest/v1/profiles ---');
        await check('POST', '/rest/v1/profiles', {
            id: '7aaef286-5b76-4c0d-932e-28d4198ebdd2',
            first_name: 'EduObserve',
            last_name: 'PowerUser',
            email: 'admin@eduobserve.com',
            role: 'super_admin',
            status: 'Active'
        });
    } catch (e) {
        console.error('Test failed');
    }
}

start();
