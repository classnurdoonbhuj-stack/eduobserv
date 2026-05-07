const https = require('https');

const host = 't64djc8m.ap-southeast.insforge.app';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

function getProfiles() {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: host,
            port: 443,
            path: '/api/database/records/profiles?limit=100',
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${anonKey}`,
                'Content-Type': 'application/json'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                resolve(data);
            });
        });

        req.on('error', (e) => reject(e));
        req.end();
    });
}

async function start() {
    try {
        const data = await getProfiles();
        const profiles = JSON.parse(data);
        console.log(JSON.stringify(profiles, null, 2));
    } catch (e) {
        console.error(e);
    }
}

start();
