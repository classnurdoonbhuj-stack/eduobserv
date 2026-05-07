const { createClient } = require('@insforge/sdk');

const INSFORGE_URL = 'https://t64djc8m.ap-southeast.insforge.app';
const INSFORGE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

const client = createClient({
    baseUrl: INSFORGE_URL,
    anonKey: INSFORGE_ANON_KEY
});

async function main() {
    console.log('Registering Super Admin...');
    const { data, error } = await client.auth.signUp({
        email: 'admin@eduobserve.com',
        password: 'EduObservPowerUser2026!',
    });

    if (error) {
        console.error('Registration failed:', error);
        return;
    }

    console.log('Registration response:', JSON.stringify(data, null, 2));

    if (data && data.user) {
        console.log('User ID:', data.user.id);
    } else if (data && data.requireEmailVerification) {
        console.log('User created, but email verification is required.');
        // We can't see the ID here if the SDK doesn't return it when verification is required
    }
}

main();
