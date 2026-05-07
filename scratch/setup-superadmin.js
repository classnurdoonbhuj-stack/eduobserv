/**
 * Super Admin Setup Script
 * Creates a fresh super admin account with a known password and inserts their profile.
 * Uses the authenticated JWT to bypass RLS (user can write their own row if policy allows).
 *
 * Credentials created:
 *   Email:    superadmin@eduobserv.com
 *   Password: SuperAdmin@EduObserv2026!
 */

const { createClient } = require('@insforge/sdk');

const INSFORGE_URL = 'https://t64djc8m.ap-southeast.insforge.app';
const INSFORGE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

const SUPER_ADMIN_EMAIL    = 'superadmin@eduobserv.com';
const SUPER_ADMIN_PASSWORD = 'SuperAdmin@EduObserv2026!';
const SUPER_ADMIN_NAME_F   = 'Super';
const SUPER_ADMIN_NAME_L   = 'Admin';

const client = createClient({ baseUrl: INSFORGE_URL, anonKey: INSFORGE_ANON_KEY });

async function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
    let userId = null;

    // ── 1. Try to register ──────────────────────────────────────────────────
    console.log(`\n[1] Attempting to register ${SUPER_ADMIN_EMAIL}...`);
    const { data: signUpData, error: signUpError } = await client.auth.signUp({
        email: SUPER_ADMIN_EMAIL,
        password: SUPER_ADMIN_PASSWORD,
    });

    if (signUpError) {
        if (signUpError.error === 'ALREADY_EXISTS' || (signUpError.message || '').toLowerCase().includes('already exists')) {
            console.log('    User already exists — will try to sign in.');
        } else {
            console.error('    Registration failed:', signUpError.message);
            return;
        }
    } else {
        userId = signUpData?.user?.id;
        console.log('    Registered! User ID:', userId);
    }

    // ── 2. Sign in to get authenticated JWT ─────────────────────────────────
    console.log(`\n[2] Signing in as ${SUPER_ADMIN_EMAIL}...`);
    const { data: loginData, error: loginError } = await client.auth.signInWithPassword({
        email: SUPER_ADMIN_EMAIL,
        password: SUPER_ADMIN_PASSWORD,
    });

    if (loginError) {
        console.error('    Login failed:', loginError.message);
        console.log('\n>>> ACTION REQUIRED <<<');
        console.log('    The user account exists but the password may be wrong.');
        console.log('    Please reset the password via the InsForge dashboard');
        console.log('    or try a different email.');
        return;
    }

    userId = loginData.user?.id;
    const token = loginData.accessToken || loginData.session?.accessToken;
    console.log('    Login succeeded! User ID:', userId);
    console.log('    Access token obtained:', !!token);

    if (!userId) {
        console.error('    No user ID returned — aborting.');
        return;
    }

    // ── 3. Insert profile using authenticated client ─────────────────────────
    console.log('\n[3] Inserting profile row...');

    // Create a second client that carries the real user JWT
    const authedClient = createClient({ baseUrl: INSFORGE_URL, anonKey: INSFORGE_ANON_KEY });
    // Manually set the auth header via the SDK session
    if (token) {
        await authedClient.auth._setSession({ accessToken: token });
    }

    const profilePayload = {
        id:         userId,
        first_name: SUPER_ADMIN_NAME_F,
        last_name:  SUPER_ADMIN_NAME_L,
        email:      SUPER_ADMIN_EMAIL,
        role:       'Super Admin',
        status:     'Active',
        school_id:  null,
    };

    // Try upsert first
    const { data: upsertData, error: upsertError } = await authedClient.database
        .from('profiles')
        .upsert([profilePayload]);

    if (upsertError) {
        console.warn('    SDK upsert failed:', JSON.stringify(upsertError));
        console.log('    Trying plain insert...');
        const { data: insertData, error: insertError } = await authedClient.database
            .from('profiles')
            .insert([profilePayload]);
        if (insertError) {
            console.error('    Insert also failed:', JSON.stringify(insertError));
        } else {
            console.log('    Insert succeeded:', insertData);
        }
    } else {
        console.log('    Upsert succeeded:', upsertData);
    }

    // ── 4. Verify by reading back ────────────────────────────────────────────
    console.log('\n[4] Verifying profile exists...');
    const { data: rows, error: fetchError } = await authedClient.database
        .from('profiles')
        .select('*')
        .eq('id', userId);

    if (fetchError) {
        console.error('    Fetch failed:', fetchError.message);
    } else if (rows && rows.length > 0) {
        console.log('    ✅ Profile found:', JSON.stringify(rows[0], null, 2));
    } else {
        console.log('    ⚠ Profile not found — manual DB insertion may be needed.');
    }

    // ── 5. Summary ────────────────────────────────────────────────────────────
    console.log('\n════════════════════════════════════════');
    console.log('  SUPER ADMIN CREDENTIALS');
    console.log('════════════════════════════════════════');
    console.log(`  Email   : ${SUPER_ADMIN_EMAIL}`);
    console.log(`  Password: ${SUPER_ADMIN_PASSWORD}`);
    console.log(`  User ID : ${userId}`);
    console.log('  Role    : Super Admin');
    console.log('════════════════════════════════════════\n');
}

main().catch(console.error);
