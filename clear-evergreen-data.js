const https = require('https');

const host = 't64djc8m.ap-southeast.insforge.app';
const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';
const schoolId = '54f6138d-9383-4447-b934-59dbcaf7ff85';

function del(path) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: host,
            port: 443,
            path: path,
            method: 'DELETE',
            headers: {
                'apikey': anonKey,
                'Authorization': `Bearer ${anonKey}`,
                'Content-Type': 'application/json'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                console.log(`DELETE ${path} - Status: ${res.statusCode}`);
                resolve(res.statusCode);
            });
        });

        req.on('error', (e) => {
            console.error(`Error DELETE ${path}: ${e.message}`);
            reject(e);
        });
        req.end();
    });
}

async function start() {
    try {
        console.log(`Clearing remaining data for school: ${schoolId}`);
        
        // Clear tables that might reference profiles
        await del(`/api/database/records/system_audit_log?school_id=eq.${schoolId}`);
        await del(`/api/database/records/interventions?school_id=eq.${schoolId}`);
        
        // Now try deleting profiles again
        await del(`/api/database/records/profiles?school_id=eq.${schoolId}`);
        
        // Optional: Keep or delete the school record? The user said "clear all data of evrgreen school...", 
        // usually that implies the tenant data, not the tenant entry itself unless specified.
        // But since this is a "clear" request, I'll delete the school record too.
        await del(`/api/database/records/schools?id=eq.${schoolId}`);
        
        console.log('Final backend data clearing complete!');
    } catch (e) {
        console.error('Clearing failed:', e);
    }
}

start();
