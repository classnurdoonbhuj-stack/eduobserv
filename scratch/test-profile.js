const { createClient } = require('@insforge/sdk');

const INSFORGE_URL = 'https://t64djc8m.ap-southeast.insforge.app';
const INSFORGE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

const client = createClient({
    baseUrl: INSFORGE_URL,
    anonKey: INSFORGE_ANON_KEY
});

async function main() {
    console.log('Logging in...');
    const { data: authData, error: authError } = await client.auth.signInWithPassword({
        email: 'admin@eduobserve.com',
        password: 'EduObservPowerUser2026!',
    });

    if (authError) {
        console.error('Login failed:', authError);
        return;
    }

    const userId = authData.user.id;
    console.log('User ID:', userId);

    console.log('Checking profile...');
    const { data: profileData, error: profileError } = await client.database
        .from('profiles')
        .select('*')
        .eq('id', userId);

    if (profileError) {
        console.error('Failed to get profile:', profileError);
    } else {
        console.log('Profile Data:', profileData);
    }

    console.log('Attempting to upsert profile as super_admin...');
    const { data: upsertData, error: upsertError } = await client.database
        .from('profiles')
        .upsert([
            {
                id: userId,
                first_name: 'Super',
                last_name: 'Admin',
                role: 'super_admin',
                status: 'Active'
            }
        ]);

    if (upsertError) {
        console.error('Failed to upsert profile:', upsertError);
    } else {
        console.log('Successfully upserted profile:', upsertData);
    }
}

main();
