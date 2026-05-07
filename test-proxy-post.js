const http = require('http');

const host = 'localhost';
const port = 3000;

function check(method, path, body) {
    return new Promise((resolve, reject) => {
        const payload = body ? JSON.stringify(body) : null;
        const options = {
            hostname: host,
            port: port,
            path: path,
            method: method,
            headers: {
                'Content-Type': 'application/json'
            }
        };

        const req = http.request(options, (res) => {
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
        console.log('--- TEST: POST schools via Local Proxy ---');
        await check('POST', '/api/database/records/schools', [{
            name: 'Local Proxy Test School',
            email: 'proxy-test@school.edu'
        }]);
    } catch (e) {
        console.error('Test failed');
    }
}

start();
