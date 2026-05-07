const https = require('https');

const host = 't64djc8m.ap-southeast.insforge.app';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

function postProfile() {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify([{
            id: '7aaef286-5b76-4c0d-932e-28d4198ebdd2', // The user ID of admin@eduobserve.com
            first_name: 'Super',
            last_name: 'Admin',
            email: 'admin@eduobserve.com',
            role: 'super_admin',
            status: 'Active'
        }]);
        const options = {
            hostname: host,
            port: 443,
            path: '/api/database/records/profiles',
            method: 'POST',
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
                console.log(`POST /api/database/records/profiles - Status: ${res.statusCode}`);
                console.log(`Response: ${data}`);
                resolve({ status: res.statusCode, data });
            });
        });

        req.on('error', (e) => {
            console.error(`Error POST: ${e.message}`);
            reject(e);
        });
        req.write(payload);
        req.end();
    });
}

async function start() {
    await postProfile();
}

start();
