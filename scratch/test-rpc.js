const { createClient } = require('@insforge/sdk');

const INSFORGE_URL = 'https://t64djc8m.ap-southeast.insforge.app';
const INSFORGE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

const client = createClient({
    baseUrl: INSFORGE_URL,
    anonKey: INSFORGE_ANON_KEY
});

async function main() {
    console.log('Trying to run RPC...');
    const sql = `
        INSERT INTO profiles (id, first_name, last_name, email, role, status)
        VALUES ('7aaef286-5b76-4c0d-932e-28d4198ebdd2', 'Edu', 'Observe', 'admin@eduobserve.com', 'super_admin', 'Active')
        ON CONFLICT (id) DO UPDATE SET role = 'super_admin';
    `;
    
    const rpcs = ['run_sql', 'run_raw_sql', 'exec_sql', 'execute_sql'];
    
    for (const rpc of rpcs) {
        console.log(`Trying ${rpc}...`);
        const { data, error } = await client.database.rpc(rpc, { query: sql });
        if (error) {
            console.log(`Failed ${rpc}:`, error.message);
            const { data: d2, error: e2 } = await client.database.rpc(rpc, { sql: sql });
            if (e2) {
                console.log(`Failed ${rpc} with sql param:`, e2.message);
            } else {
                console.log(`Success ${rpc} with sql param:`, d2);
            }
        } else {
            console.log(`Success ${rpc}:`, data);
            break;
        }
    }
}

main();
