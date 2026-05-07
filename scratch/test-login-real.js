const { createClient } = require('@insforge/sdk');

const INSFORGE_URL = 'https://t64djc8m.ap-southeast.insforge.app';
const INSFORGE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

const client = createClient({
    baseUrl: INSFORGE_URL,
    anonKey: INSFORGE_ANON_KEY
});

async function main() {
    console.log('Logging in as admin@eduobserv.com...');
    const passwords = ['EduObservPowerUser2026!', 'EduTest2026!', 'password123'];
    
    for (const p of passwords) {
        console.log(`Trying password: ${p}`);
        const { data: authData, error: authError } = await client.auth.signInWithPassword({
            email: 'admin@eduobserv.com',
            password: p,
        });

        if (!authError) {
            console.log('Login succeeded with password:', p);
            console.log('User:', authData.user.id);
            return;
        } else {
            console.log('Failed:', authError.message);
        }
    }
}

main();
