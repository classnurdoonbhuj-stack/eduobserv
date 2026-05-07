const https = require('https');

const host = 't64djc8m.ap-southeast.insforge.app';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

function post(path, body) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify(body);
        const options = {
            hostname: host,
            port: 443,
            path: path,
            method: 'POST',
            headers: {
                'apikey': anonKey,
                'Authorization': `Bearer ${anonKey}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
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
            console.error(`Error POSTing to ${path}: ${e.message}`);
            reject(e);
        });
        req.write(payload);
        req.end();
    });
}

async function start() {
    try {
        console.log('Restoring Schools...');
        await post('/api/database/records/schools', [
            {
                id: '54f6138d-9383-4447-b934-59dbcaf7ff85',
                name: 'Evergreen High Academy',
                email: 'admin@evergreen.edu',
                status: 'Active',
                plan: 'Enterprise'
            },
            {
                id: '818045ca-59a2-41a6-a8a0-27d3f48f0f45',
                name: 'Verification School',
                email: 'tester@school.edu',
                status: 'Active',
                plan: 'Starter'
            }
        ]);

        console.log('Restoring Classes...');
        await post('/api/database/records/classes', [
            {
                id: 'f06ce33a-e482-4572-97dc-ef6420dcc97d',
                school_id: '54f6138d-9383-4447-b934-59dbcaf7ff85',
                name: 'Class 4 - A',
                grade: '4',
                academic_year: '2026'
            }
        ]);

        console.log('Restoration complete!');
    } catch (e) {
        console.error('Restoration failed:', e);
    }
}

start();
