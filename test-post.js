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
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                console.log(`${method} ${path} - Status: ${res.statusCode}`);
                console.log(`Response: ${data.substring(0, 100)}...`);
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
        console.log('--- TEST: GET profiles ---');
        await check('GET', '/api/database/records/profiles?limit=1');
        
        console.log('--- TEST: POST system_audit_log (testing POST capability) ---');
        await check('POST', '/api/database/records/system_audit_log', [{
            action: 'Backend Test',
            description: 'Testing POST functionality from node script'
        }]);

        console.log('--- TEST: POST schools ---');
        await check('POST', '/api/database/records/schools', [{
            name: 'Test School',
            email: 'test@school.edu'
        }]);
    } catch (e) {
        console.error('Test failed');
    }
}

start();
