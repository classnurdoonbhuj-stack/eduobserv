const https = require('https');

const host = 't64djc8m.ap-southeast.insforge.app';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

function check(path) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: host,
            port: 443,
            path: path,
            method: 'GET',
            headers: {
                'apikey': anonKey,
                'Authorization': `Bearer ${anonKey}`
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                console.log(`Path: ${path}`);
                console.log(`Status: ${res.statusCode}`);
                if (res.statusCode === 200) {
                    try {
                        const json = JSON.parse(data);
                        console.log(`Count: ${Array.isArray(json) ? json.length : 'N/A'}`);
                        if (Array.isArray(json) && json.length > 0) {
                            console.log('Records:', JSON.stringify(json, null, 2));
                        }
                    } catch (e) {
                        console.log(`Response: ${data.substring(0, 100)}...`);
                    }
                } else {
                    console.log(`Response: ${data.substring(0, 100)}...`);
                }
                console.log('---');
                resolve({ status: res.statusCode, data });
            });
        });

        req.on('error', (e) => {
            console.error(`Error checking ${path}: ${e.message}`);
            reject(e);
        });
        req.end();
    });
}

async function start() {
    try {
        console.log('--- INSPECTING PROFILES ---');
        await check('/api/database/records/profiles?limit=2');
        console.log('--- INSPECTING STUDENTS ---');
        await check('/api/database/records/students?limit=2');
    } catch (e) {
        console.error('Test failed');
    }
}

start();
