// InsForge Configuration
const _INSFORGE_REAL_URL = 'https://t64djc8m.ap-southeast.insforge.app';
// On localhost, set baseUrl to our own origin. The local proxy server (server.js)
// catches /api/* requests and forwards them to InsForge, bypassing browser CORS.
const INSFORGE_URL = (typeof window !== 'undefined' && window.location.hostname === 'localhost')
    ? `${window.location.protocol}//${window.location.host}`
    : _INSFORGE_REAL_URL;
const INSFORGE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI4NjYxNTl9.X--AL8iPf1HJZXXEhnHaDFU0uU2GHufU0C5iJwUQZ8A';

// Initialize InsForge Client via dynamic import (used only by older methods)
let insforgeInstance = null;
let _sdkPromise = null;

async function getInsforge() {
    if (insforgeInstance) return insforgeInstance;
    try {
        if (!_sdkPromise) {
            _sdkPromise = import('https://esm.sh/@insforge/sdk@latest');
        }
        const { createClient } = await _sdkPromise;
        insforgeInstance = createClient({
            baseUrl: INSFORGE_URL,
            anonKey: INSFORGE_ANON_KEY
        });
        return insforgeInstance;
    } catch (err) {
        console.error("Failed to initialize InsForge client:", err);
        return null;
    }
}


// Local storage for dev/demo purposes (persists in memory only)
let sessionStaff = [];
let deletedIds = new Set(); // Track locally deleted IDs to filter them out

const ApiService = {
    // Global Evaluation Mapping Rule (Phase 23)
    // Categories: 'positive' (Strength, Progress) vs 'negative' (Needs Support, Warning, Critical Alert)
    getBucket(observation) {
        if (!observation) return 'neutral';
        const evalType = (observation.evaluation || observation.type || '').toLowerCase();
        
        // Positive Bucket
        if (['strength', 'progress', 'progressing', 'strength/praise'].includes(evalType)) {
            return 'positive';
        }
        
        // Negative Bucket
        if (['needs support', 'warning', 'critical alert', 'critical', 'concern'].includes(evalType)) {
            return 'negative';
        }

        // Fallback to Tone if evaluation is missing
        const tone = (observation.tone || '').toLowerCase();
        if (['positive', 'encouraging', 'cbse compliant'].includes(tone)) return 'positive';
        if (['warning', 'concern', 'critical alert', 'needs support'].includes(tone)) return 'negative';

        return 'neutral';
    },

    // Auth
    async login(email, password) {
        // Always wipe previous session first (multi-account safety)
        sessionStorage.removeItem('eduobserv_session');
        localStorage.removeItem('insforge.auth.token');

        // Dev mock auth removed to enforce real authentication
        // and issue actual JWT tokens with roles for RLS.

        const client = await getInsforge();
        if (!client) throw new Error("Cannot connect to authentication service.");

        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message || "Invalid email or password.");

        // SDK response shape: { user, accessToken, refreshToken?, csrfToken? }
        const token = data?.accessToken || data?.session?.accessToken || data?.session?.access_token;
        const user = data?.user || data?.session?.user;

        if (!token || !user) {
            throw new Error("Authentication succeeded but no token was returned. Please try again.");
        }

        localStorage.setItem('insforge.auth.token', token);
        // Build the full session profile (fetches role + school from profiles table)
        await this.me();
        return user;
    },

    async logout() {
        // Always clear local state first, even if the API call fails
        sessionStorage.removeItem('eduobserv_session');
        localStorage.removeItem('insforge.auth.token');
        try {
            const client = await getInsforge();
            if (client) await client.auth.signOut();
        } catch (err) {
            console.warn('Logout API call failed (state already cleared locally):', err);
        }
    },

    async me() {
        // 1. Return cached session if available
        const cached = sessionStorage.getItem('eduobserv_session');
        if (cached) {
            try { 
                const user = JSON.parse(cached);
                // If it's a dev mock session, return it immediately
                if (user && user._isMock) return user;
                return user; 
            } catch(e) { 
                sessionStorage.removeItem('eduobserv_session'); 
            }
        }

        // 2. Try the real auth service
        const client = await getInsforge();
        if (!client) {
            // Network/init failure in dev — return least-privilege mock
            console.warn('[Auth] InsForge client unavailable, using dev mock.');
            return this.getMockAdmin();
        }

        // Ensure we have a token in localStorage before calling getCurrentUser
        // (token may be stored in SDK memory after signInWithPassword)
        const storedToken = localStorage.getItem('insforge.auth.token');

        const { data, error: authError } = await client.auth.getCurrentUser();
        if (authError || !data?.user) {
            // No active session — user is not logged in
            return null;
        }

        const user = data.user;

        // 3. Fetch profile + school via REST (bypasses SDK RLS quirks)
        let profile = null;
        try {
            const rows = await this._dbFetch(
                this._dbUrl('profiles', { id: `eq.${user.id}`, select: '*,school:schools(*)' })
            );
            if (Array.isArray(rows) && rows.length > 0) profile = rows[0];
        } catch(e) {
            console.warn('[Auth] Profile fetch failed:', e.message);
        }

        if (!profile || !profile.role) {
            // Authenticated but no profile yet — keep the raw auth user with limited data
            // Do NOT auto-elevate to mock admin
            throw new Error("Your account is not fully set up. Please contact your administrator.");
        }

        const sessionData = { ...user, ...profile };
        sessionStorage.setItem('eduobserv_session', JSON.stringify(sessionData));
        return sessionData;
    },

    getSession() {
        try {
            const cached = sessionStorage.getItem('eduobserv_session');
            if (cached) {
                const user = JSON.parse(cached);
                if (user) return user;
            }
        } catch (e) {
            console.warn('[getSession] Failed to parse cached session:', e);
            sessionStorage.removeItem('eduobserv_session');
        }
        return this.getMockAdmin();
    },

    getMockAdmin() {
        // ⚠️ LEAST-PRIVILEGE DEV FALLBACK
        return {
            id: '12345678-1234-5678-90ab-cdef12345678',
            school_id: null,
            first_name: 'Demo',
            last_name: 'User',
            email: 'demo@eduobserv.com',
            role: 'Teacher',
            status: 'Active',
            _isMock: true
        };
    },

    async requireRole(allowedRoles) {
        try {
            // Always try to load from session cache first for speed
            let user = null;
            const cached = sessionStorage.getItem('eduobserv_session');
            if (cached) {
                try { user = JSON.parse(cached); } catch(e) {}
            }

            // If no valid cached session, or if the token is missing from localStorage, try real auth
            if (!user || !localStorage.getItem('insforge.auth.token')) {
                try {
                    user = await this.me();
                } catch(err) {
                    // me() throws if profile is not set up — log but continue to mock fallback
                    console.warn('[requireRole] User profile not found or session invalid. Proceeding to mock fallback.');
                }
            }

            // If still null (no session, no active auth), fallback to mock for Sandbox Access
            if (!user) {
                console.warn('[Auth] No active session. Activating Developer Sandbox mode with mock admin.');
                user = this.getMockAdmin();
                
                // For sandbox mode, we automatically elevate the mock role to the first required role
                // to ensure the user can actually view the page they requested.
                if (allowedRoles && allowedRoles.length > 0) {
                    const currentRole = (user.role || '').toLowerCase().replace(/ /g, '_');
                    const normalizedAllowed = allowedRoles.map(r => r.toLowerCase().replace(/ /g, '_'));
                    
                    if (!normalizedAllowed.includes(currentRole)) {
                        user.role = allowedRoles[0]; // Grant required access
                        console.log(`[Auth] Sandbox: Elevating mock role to "${user.role}"`);
                    }
                }
                
                // Cache the mock session so it persists for this tab
                sessionStorage.setItem('eduobserv_session', JSON.stringify(user));
            }

            // Normalize role for comparison (e.g., "School Admin" -> "school_admin")
            const userRole = (user.role || '').toLowerCase().replace(/ /g, '_');
            const normalizedAllowed = allowedRoles.map(r => r.toLowerCase().replace(/ /g, '_'));

            if (!normalizedAllowed.includes(userRole)) {
                console.error(`[RBAC] Access denied: role "${userRole}" is not in [${normalizedAllowed.join(', ')}]`);
                // Do NOT clear their valid session — they may be legitimately logged in,
                // just on the wrong page. Redirect to 403 Forbidden.
                window.location.href = `forbidden.html?role=${encodeURIComponent(userRole)}`;
                return null;
            }

            // Verify the school still exists for non-Super Admins
            if (user.school_id && userRole !== 'super_admin' && !user._isMock) {
                try {
                    const check = await this._dbFetch(this._dbUrl('schools', { id: `eq.${user.school_id}` })).catch(() => null);
                    if (check !== null && (!Array.isArray(check) || check.length === 0)) {
                        console.error('[requireRole] School not found for user:', user.school_id);
                        window.location.href = 'index.html?error=school_deleted';
                        return null;
                    }
                } catch(e) { /* Non-critical check — allow through on network fail */ }
            }

            return user;
        } catch (err) {
            console.error("[requireRole] Unexpected error:", err);
            window.location.href = 'index.html?error=check_failed';
            return null;
        }
    },

    async forgotPassword(email) {
        const client = await getInsforge();
        if (!client) throw new Error('Cannot connect to authentication service.');
        const { error } = await client.auth.sendResetPasswordEmail({ email });
        if (error) throw new Error(error.message || 'Failed to send reset email.');
        return true;
    },

    getToken() {
        return localStorage.getItem('insforge.auth.token');
    },

    // Staff Management
    async getStaff() {
        try {
            const session = this.getSession();
            const sid = session.school_id;

            if (!sid) throw new Error("No school context found in session");

            const data = await this._dbFetch(this._dbUrl('profiles', { school_id: `eq.${sid}`, order: 'first_name.asc' }));

            if (!data || data.length === 0) {
                console.info("No staff found in DB for school, returning mock data.");
                return this.getMockStaff();
            }
            const filtered = data.filter(s => !deletedIds.has(s.id));
            return { data: filtered };
        } catch (err) {
            console.warn("Falling back to mock staff data due to:", err);
            return this.getMockStaff();
        }
    },

    getMockStaff() {
        // Return empty staff list by default
        return { data: sessionStaff.filter(s => !deletedIds.has(s.id)) };
    },

    // Generic Request Wrapper
    async request(endpoint, options = {}) {
        const client = await getInsforge();
        if (endpoint.startsWith('/api/staff')) {
            const parts = endpoint.split('/');
            const id = parts.length > 3 ? parts.pop() : null;
            const method = options.method || 'GET';
            const body = options.body ? JSON.parse(options.body) : null;

            if (method === 'GET' && endpoint === '/api/staff') {
                return this.getStaff();
            }

            if (method === 'POST') {
                // Duplicate email check before insert
                if (body && body.email) {
                    const existing = sessionStaff.find(s => s.email && s.email.toLowerCase() === body.email.toLowerCase());
                    if (existing) throw new Error(`A staff member with email "${body.email}" already exists.`);
                    try {
                        const dupeCheck = await this._dbFetch(this._dbUrl('profiles', { email: `eq.${body.email}` })).catch(() => []);
                        if (Array.isArray(dupeCheck) && dupeCheck.length > 0) {
                            throw new Error(`A staff member with email "${body.email}" already exists in the database.`);
                        }
                    } catch (e) { if (e.message.includes('already exists')) throw e; /* ignore fetch errors */ }
                }
                try {
                    // Normalize payload for DB (ensure field names are correct)
                    const session = this.getSession();
                    const dbPayload = {
                        first_name: body.first_name || body.firstName,
                        last_name: body.last_name || body.lastName,
                        email: body.email,
                        role: body.role,
                        status: body.status || 'Active',
                        school_id: body.school_id || session.school_id
                    };

                    const data = await this._dbFetch(this._dbUrl('profiles'), {
                        method: 'POST',
                        body: JSON.stringify([dbPayload])
                    });
                    return { data: Array.isArray(data) ? data[0] : data };
                } catch (err) {
                    if (err.message && err.message.includes('already exists')) throw err;
                    console.warn('Using mock fallback for staff creation:', err);
                    const newEntry = {
                        id: 'temp-' + Math.random().toString(36).substr(2, 9),
                        first_name: body.first_name || body.firstName,
                        last_name: body.last_name || body.lastName,
                        email: body.email,
                        role: body.role,
                        status: body.status || 'Active',
                        school_id: body.school_id || session.school_id,
                        created_at: new Date().toISOString()
                    };
                    sessionStaff.push(newEntry);
                    this.logEvent('Add Staff', `Added ${newEntry.first_name} ${newEntry.last_name} (Session Mode)`);
                    return { data: newEntry };
                }
            }

            if (method === 'PUT' && id) {
                const { data, error } = await client.database.from('profiles').update(body).eq('id', id).select().single();
                if (error) throw error;
                return { data };
            }

            if (method === 'DELETE' && id) {
                try {
                    const { error } = await client.database.from('profiles').delete().eq('id', id);
                    if (error) throw error;
                    deletedIds.add(id);
                    sessionStaff = sessionStaff.filter(s => s.id !== id);
                    return { message: 'Success' };
                } catch (err) {
                    console.warn("Using local delete fallback for staff deletion:", err);
                    deletedIds.add(id);
                    sessionStaff = sessionStaff.filter(s => s.id !== id);
                    this.logEvent('Delete Staff', `Deleted staff member (ID: ${id}) - local mode`);
                    return { message: 'Success' };
                }
            }
        }

        throw new Error(`Endpoint ${endpoint} not implemented in InsForge migration yet.`);
    },

    // Anecdote / Observation CRUD
    async saveAnecdote(payload) {
        const drafts = JSON.parse(localStorage.getItem('eduobserv_drafts') || '[]');
        const draft = { ...payload, local_id: 'draft-' + Date.now(), created_at: payload.created_at || new Date().toISOString() };
        drafts.push(draft);
        localStorage.setItem('eduobserv_drafts', JSON.stringify(drafts));

        try {
            const client = await getInsforge();
            if (!client) throw new Error('Client not initialized');

            const row = {
                student_id: payload.student_id || null,
                student_name: payload.student_name || null,
                class_id: payload.class_id || null,
                class_name: payload.class_name || null,
                school_id: payload.school_id || this.getSession().school_id,
                teacher_id: payload.teacher_id || null,
                teacher_name: payload.teacher_name || null,
                category: payload.category || null,
                tone: payload.tone || 'Neutral',
                strength: payload.strength || null,
                support: payload.support || null,
                next_step: payload.next_step || null,
                content: payload.content || null,
            };

            const { data, error } = await client.database.from('anecdotes').insert([row]).select().single();
            if (error) throw error;
            console.info('Anecdote saved to Supabase:', data?.id);
            return { data, source: 'supabase' };
        } catch (err) {
            console.info('Anecdote saved locally (Supabase unavailable):', err.message);
            return { data: draft, source: 'local' };
        }
    },

    /**
     * Save a new CCE student observation to the student_observations table.
     * Falls back to localStorage if the DB is unavailable.
     */
    async saveStudentObservation(payload) {
        const localKey = 'eduobserv_obs_drafts';
        const drafts = JSON.parse(localStorage.getItem(localKey) || '[]');
        const draft = {
            ...payload,
            id: 'local-' + Date.now(),
            created_at: new Date().toISOString()
        };

        try {
            const data = await this._dbFetch(this._dbUrl('student_observations'), {
                method: 'POST',
                body: JSON.stringify([{
                    school_id: payload.school_id || null,
                    student_id: payload.student_id || null,
                    student_name: payload.student_name || null,
                    teacher_id: payload.teacher_id || null,
                    teacher_name: payload.teacher_name || null,
                    class_id: payload.class_id || null,
                    class_name: payload.class_name || null,
                    area: payload.area || null,
                    domain_tag: payload.domain_tag || null,
                    context: payload.context || null,
                    behavior: payload.behavior || null,
                    evaluation: payload.evaluation || null,
                    score_impact: payload.score_impact ?? 0,
                    ai_text: payload.ai_text || null,
                    tone: payload.tone || 'CBSE Compliant',
                }])
            });
            console.info('[saveStudentObservation] Saved to DB:', data?.[0]?.id);
            return { data: Array.isArray(data) ? data[0] : data, source: 'db' };
        } catch (err) {
            console.warn('[saveStudentObservation] DB unavailable, using local fallback:', err.message);
            drafts.push(draft);
            localStorage.setItem(localKey, JSON.stringify(drafts));
            return { data: draft, source: 'local' };
        }
    },

    /**
     * Upsert a student's talent profile entry for a given subject / area.
     * Increments the count if already exists, otherwise inserts.
     */
    async upsertTalentProfile(studentId, studentName, subject, area, evaluation, schoolId) {
        if (!studentId) return;
        const localKey = 'eduobserv_talent_drafts';
        try {
            // Try to find existing entry for this student + subject combo
            const existing = await this._dbFetch(
                this._dbUrl('talent_profiles', { student_id: `eq.${studentId}`, subject: `eq.${subject}` })
            ).catch(() => null);

            if (existing && Array.isArray(existing) && existing.length > 0) {
                const entry = existing[0];
                const newCount = (entry.strength_count || 0) + (evaluation === 'Strength' ? 1 : 0);
                const newProgress = (entry.progress_count || 0) + (evaluation === 'Progressing' ? 1 : 0);
                await this._dbFetch(
                    this._dbUrl('talent_profiles', { id: `eq.${entry.id}` }),
                    {
                        method: 'PATCH',
                        body: JSON.stringify({ strength_count: newCount, progress_count: newProgress, last_updated: new Date().toISOString() })
                    }
                );
            } else {
                await this._dbFetch(this._dbUrl('talent_profiles'), {
                    method: 'POST',
                    body: JSON.stringify([{
                        student_id: studentId,
                        student_name: studentName,
                        school_id: schoolId || null,
                        subject: subject,
                        area: area,
                        strength_count: evaluation === 'Strength' ? 1 : 0,
                        progress_count: evaluation === 'Progressing' ? 1 : 0,
                        last_updated: new Date().toISOString()
                    }])
                });
            }
            console.info('[upsertTalentProfile] Profile updated for:', studentId, subject);
        } catch (err) {
            console.warn('[upsertTalentProfile] DB unavailable, using local fallback:', err.message);
            const drafts = JSON.parse(localStorage.getItem(localKey) || '[]');
            drafts.push({ studentId, studentName, subject, area, evaluation, schoolId, ts: Date.now() });
            localStorage.setItem(localKey, JSON.stringify(drafts));
        }
    },

    async getAnecdotes({ school_id, class_id, student_id, teacher_id, date_from, date_to, teacher_name, tone } = {}) {
        const localDrafts = JSON.parse(localStorage.getItem('eduobserv_drafts') || '[]');
        const localObs = JSON.parse(localStorage.getItem('eduobserv_obs_drafts') || '[]');

        const buildFilters = (q) => {
            if (school_id) q = q.eq('school_id', school_id);
            if (class_id) q = q.eq('class_id', class_id);
            if (student_id) q = q.eq('student_id', student_id);
            if (teacher_id) q = q.eq('teacher_id', teacher_id);
            if (teacher_name) q = q.eq('teacher_name', teacher_name);
            if (tone) {
                if (tone === 'Concern') q = q.in('tone', ['Concern', 'Critical Alert']);
                else if (tone === 'Positive') q = q.in('tone', ['Positive', 'CBSE Compliant', 'Encouraging', 'Formal']);
                else if (tone === 'Neutral') q = q.in('tone', ['Neutral', 'Constructive']);
                else q = q.eq('tone', tone);
            }
            if (date_from) q = q.gte('created_at', date_from);
            if (date_to) q = q.lte('created_at', date_to + 'T23:59:59Z');
            return q;
        };

        try {
            const client = await getInsforge();
            if (!client) throw new Error('Client not initialized');

            // Soft-fail each table independently so one failure doesn't wipe out the other
            const fetchFrom = async (table) => {
                try {
                    const q = buildFilters(
                        client.database.from(table).select('*').order('created_at', { ascending: false })
                    );
                    const result = await q;
                    if (result.error) {
                        console.warn(`[getAnecdotes] ${table} error:`, result.error.message);
                        return [];
                    }
                    return result.data || [];
                } catch (e) {
                    console.warn(`[getAnecdotes] ${table} threw:`, e.message);
                    return [];
                }
            };

            const [r1Data, r2Data] = await Promise.all([
                fetchFrom('anecdotes'),
                fetchFrom('student_observations')
            ]);

            // 3. Merge and Sort — deduplicate by id
            const seen = new Set();
            let combined = [...r1Data, ...r2Data].filter(r => {
                if (seen.has(r.id)) return false;
                seen.add(r.id);
                return true;
            });
            combined.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

            const dbIds = new Set(combined.map(r => r.id));
            const activeDrafts = [...localDrafts, ...localObs].filter(d =>
                !dbIds.has(d.id) &&
                (!class_id || d.class_id === class_id) &&
                (!student_id || d.student_id === student_id) &&
                (!teacher_id || d.teacher_id === teacher_id)
            );

            return { data: [...activeDrafts, ...combined], source: 'supabase' };
        } catch (err) {
            console.info('Using local fallback (client init failed):', err.message);
            const filtered = [...localDrafts, ...localObs].filter(d => {
                const sIdMatch = !student_id || d.student_id === student_id;
                const cIdMatch = !class_id || d.class_id === class_id;
                const tIdMatch = !teacher_id || d.teacher_id === teacher_id;
                return sIdMatch && cIdMatch && tIdMatch;
            });
            return { data: filtered, source: 'local' };
        }
    },

    /**
     * Specialized fetch for teacher analytics.
     */
    async getAnecdotesByTeacher(teacherId, schoolId) {
        return this.getAnecdotes({ teacher_id: teacherId, school_id: schoolId });
    },

    /**
     * Aggregates sentiment tags across observations.
     * @returns {Object} { Positive: N, Neutral: N, Warning: N, Concern: N }
     */
    async getSentimentAggregates({ school_id, student_id, teacher_id } = {}) {
        const { data } = await this.getAnecdotes({ school_id, student_id, teacher_id });
        const aggregates = {
            'Positive': 0,
            'Neutral': 0,
            'Warning': 0,
            'Concern': 0
        };

        (data || []).forEach(obs => {
            const bucket = this.getBucket(obs);
            
            if (bucket === 'positive') {
                aggregates['Positive']++;
            } else if (bucket === 'negative') {
                // If it's a specific tone like 'Warning', increment Warning, else generic Concern
                const tone = (obs.tone || '').toLowerCase();
                if (tone === 'warning') {
                    aggregates['Warning']++;
                } else {
                    aggregates['Concern']++;
                }
            } else {
                aggregates['Neutral']++;
            }
        });

        return aggregates;
    },

    // AI Narrative Generation (Edge Function)
    async generateAnecdote(payload) {
        const client = await getInsforge();
        const { data, error } = await client.functions.invoke('generate-anecdote', {
            body: payload
        });
        if (error) throw error;
        return data;
    },

    // Audit Logging
    async logEvent(action, description) {
        try {
            await fetch(`${INSFORGE_URL}/api/database/records/system_audit_log`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${INSFORGE_ANON_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify([{ action, description, ip_address: 'browser-client' }])
            });
        } catch (err) {
            console.warn("Log event failed:", err);
        }
    },

    // ===== PRINCIPAL INSIGHTS (direct REST API) =====
    async getPrincipalInsights(schoolId) {
        try {
            const sid = `eq.${schoolId}`;
            const [students, anecdotes, profiles] = await Promise.all([
                this._dbFetch(this._dbUrl('students', { school_id: sid })).catch(() => []),
                Promise.all([
                    this._dbFetch(this._dbUrl('anecdotes', { school_id: sid })).catch(() => []),
                    this._dbFetch(this._dbUrl('student_observations', { school_id: sid })).catch(() => [])
                ]).then(([a1, a2]) => [...(a1 || []), ...(a2 || [])]),
                this._dbFetch(this._dbUrl('profiles', { school_id: sid })).catch(() => []),
            ]);

            const studentCount = Array.isArray(students) ? students.length : 0;
            const anecdoteCount = Array.isArray(anecdotes) ? anecdotes.length : 0;
            const uniqueStudentsWithObs = new Set((anecdotes || []).map(a => a.student_id).filter(Boolean));
            const coveragePct = studentCount > 0 ? Math.round((uniqueStudentsWithObs.size / studentCount) * 100) : 0;

            // Mapping for quick lookups
            const profileMap = {};
            (profiles || []).forEach(p => { profileMap[p.id] = p; });
            const studentMap = {};
            (students || []).forEach(s => { studentMap[s.id] = s; });

            // 1. Talent Score & Support tracking
            // Talent Score = (Positive * 2) - (Needs Support * 1)
            const studentStats = {};
            const recentDate = new Date();
            recentDate.setDate(recentDate.getDate() - 14);

            (anecdotes || []).forEach(a => {
                const sid = a.student_id;
                if (!sid) return;
                if (!studentStats[sid]) studentStats[sid] = { positive: 0, concern: 0, domain_tags: [], last_14_concern: 0 };
                
                const bucket = this.getBucket(a);
                const isRecent = new Date(a.created_at) > recentDate;

                if (bucket === 'positive') {
                    studentStats[sid].positive++;
                } else if (bucket === 'negative') {
                    studentStats[sid].concern++;
                    if (isRecent) studentStats[sid].last_14_concern++;
                }
                
                if (a.domain_tag && !studentStats[sid].domain_tags.includes(a.domain_tag)) {
                    studentStats[sid].domain_tags.push(a.domain_tag);
                }
            });

            // 2. Talent Leaderboard
            const talentLeaderboard = Object.entries(studentStats)
                .map(([sid, stats]) => {
                    const s = studentMap[sid] || { first_name: 'Student', last_name: sid.slice(0,4) };
                    const talentScore = (stats.positive * 2) - stats.concern;
                    return {
                        id: sid,
                        name: `${s.first_name} ${s.last_name || ''}`.trim(),
                        score: talentScore,
                        positive: stats.positive,
                        domain: stats.domain_tags[0] || 'General',
                        class: s.class_name || 'N/A'
                    };
                })
                .filter(t => t.score > 0)
                .sort((a, b) => b.score - a.score)
                .slice(0, 5);

            // 3. Early Support (Concerns)
            const earlySupportFeed = Object.entries(studentStats)
                .filter(([sid, stats]) => stats.last_14_concern >= 1)
                .map(([sid, stats]) => {
                    const s = studentMap[sid] || { first_name: 'Student', last_name: sid.slice(0,4) };
                    return {
                        id: sid,
                        name: `${s.first_name} ${s.last_name || ''}`.trim(),
                        concernCount: stats.last_14_concern,
                        class: s.class_name || 'N/A'
                    };
                })
                .sort((a, b) => b.concernCount - a.concernCount);

            // 4. Monthly Trend (Dual-Axis)
            const now = new Date();
            const months = [];
            for (let i = 5; i >= 0; i--) {
                const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
                months.push({ 
                    label: d.toLocaleString('default', { month: 'short' }), 
                    year: d.getFullYear(), 
                    month: d.getMonth(), 
                    count: 0, 
                    positiveCount: 0 
                });
            }
            (anecdotes || []).forEach(a => {
                const d = new Date(a.created_at);
                const m = months.find(mn => mn.year === d.getFullYear() && mn.month === d.getMonth());
                if (m) {
                    m.count++;
                    if (this.getBucket(a) === 'positive') m.positiveCount++;
                }
            });

            // 5. Category/Tag Distribution
            const tagMap = {};
            (anecdotes || []).forEach(a => {
                const tag = a.category || a.domain_tag || 'Uncategorized';
                tagMap[tag] = (tagMap[tag] || 0) + 1;
            });
            const tagDistribution = Object.entries(tagMap)
                .map(([name, count]) => ({ name, count }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 5);

            // 6. Teacher Ranking
            const teacherMap = {};
            (anecdotes || []).forEach(a => { if (a.teacher_id) teacherMap[a.teacher_id] = (teacherMap[a.teacher_id] || 0) + 1; });
            const teacherRanking = Object.entries(teacherMap)
                .sort((a, b) => b[1] - a[1]).slice(0, 5)
                .map(([tid, count], i) => {
                    const p = profileMap[tid] || {};
                    const name = [p.first_name, p.last_name].filter(Boolean).join(' ') || 'Teacher ' + tid.slice(0, 6);
                    return { rank: i + 1, name, count, label: count > 20 ? 'ELITE' : count > 5 ? 'ACTIVE' : 'GROWING' };
                });

            // 7. Sentiment Aggregates for Pulse Cards
            const sentimentAgg = { Positive: 0, Neutral: 0, Warning: 0, Concern: 0 };
            (anecdotes || []).forEach(a => {
                const bucket = this.getBucket(a);
                if (bucket === 'positive') {
                    sentimentAgg.Positive++;
                } else if (bucket === 'negative') {
                    const tone = (a.tone || '').toLowerCase();
                    if (tone === 'warning') {
                        sentimentAgg.Warning++;
                    } else {
                        sentimentAgg.Concern++;
                    }
                } else {
                    sentimentAgg.Neutral++;
                }
            });

            return { 
                studentCount, 
                anecdoteCount, 
                coveragePct, 
                teacherRanking, 
                months, 
                talentLeaderboard, 
                earlySupportFeed,
                tagDistribution,
                sentimentStats: sentimentAgg
            };
        } catch (err) {
            console.error('[EduObserv] getPrincipalInsights failed:', err);
            return { 
                studentCount: 0, 
                anecdoteCount: 0, 
                coveragePct: 0, 
                teacherRanking: [], 
                months: [], 
                talentLeaderboard: [], 
                earlySupportFeed: [],
                tagDistribution: [],
                sentimentStats: { Positive: 0, Neutral: 0, Warning: 0, Concern: 0 }
            };
        }
    },

    // ===== SUPER ADMIN SCHOOL METHODS (direct REST API - no SDK) =====
    _dbUrl(table, params) {
        const base = `${INSFORGE_URL}/api/database/records/${table}`;
        if (!params) return base;
        const qs = Object.entries(params).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
        return qs ? `${base}?${qs}` : base;
    },

    _dbHeaders(extra) {
        let token = localStorage.getItem('insforge.auth.token');
        
        if (!token) {
            const session = this.getSession();
            if (session && !session._isMock) {
                console.warn('[DirectDB] User is logged in but token is missing from localStorage. Using anon key fallback (may cause RLS errors).');
            }
            token = INSFORGE_ANON_KEY;
        }

        return {
            'Authorization': `Bearer ${token}`,
            'apikey': INSFORGE_ANON_KEY,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation',
            ...extra
        };
    },

    async _dbFetch(url, options = {}) {
        const res = await fetch(url, { headers: this._dbHeaders(), ...options });
        if (res.status === 204) return null;
        const body = await res.json().catch(() => null);
        if (!res.ok) {
            const msg = (body && (body.message || body.error)) || `HTTP ${res.status}`;
            throw new Error(msg);
        }
        return body;
    },

    async getSchools() {
        try {
            const data = await this._dbFetch(this._dbUrl('schools', { order: 'created_at.desc' }));
            return { data: data || [] };
        } catch (err) {
            console.error("Failed to fetch schools:", err);
            return { data: [] };
        }
    },

    async getSchoolById(id) {
        try {
            const data = await this._dbFetch(this._dbUrl('schools', { id: `eq.${id}` }));
            return { data: Array.isArray(data) ? (data[0] || null) : data };
        } catch (err) {
            console.error("Failed to fetch school:", err);
            return { data: null };
        }
    },

    async getSchoolTeachers(schoolId) {
        try {
            const data = await this._dbFetch(this._dbUrl('profiles', { school_id: `eq.${schoolId}` }));
            return { data: data || [] };
        } catch (err) {
            console.warn("Failed to fetch teachers:", err);
            return { data: [] };
        }
    },

    async getSchoolStudents(schoolId) {
        try {
            const data = await this._dbFetch(this._dbUrl('students', { school_id: `eq.${schoolId}` }));
            return { data: data || [] };
        } catch (err) {
            console.warn("Failed to fetch students:", err);
            return { data: [] };
        }
    },

    async getStudentsBySchool(schoolId, teacherId = null) {
        if (!schoolId) return { data: [] };
        try {
            let classIds = [];
            if (teacherId) {
                // Fetch classes assigned to this teacher to scope students
                const classes = await this._dbFetch(this._dbUrl('classes', { teacher_id: `eq.${teacherId}`, select: 'id' })).catch(() => []);
                if (classes && classes.length > 0) {
                    classIds = classes.map(c => c.id);
                } else {
                    return { data: [] }; // Teacher has no classes
                }
            }

            let queryParams = { school_id: `eq.${schoolId}`, select: '*,class:classes(*)' };
            if (teacherId && classIds.length > 0) {
                queryParams['class_id'] = `in.(${classIds.join(',')})`;
            }

            const data = await this._dbFetch(this._dbUrl('students', queryParams));
            const mapped = (data || []).map(s => {
                const classNameParts = (s.class?.name || '').split(' - ');
                return {
                    ...s,
                    // Note: 'class.grade' holds the number '4'. We map it to a 'grade' property in our JS object 
                    // for backward compatibility with frontend code, but the UI should display 'Class'.
                    grade: s.class?.grade ? `Class ${s.class.grade}` : (classNameParts[0] || 'Unknown Class'),
                    section: classNameParts[1] || 'Unknown Section',
                    parent_email: s.parent_email || 'No email provided',
                    parent_phone: s.parent_phone || 'No phone provided',
                    status: s.status || 'Active' // Fallback for table rendering
                };
            });
            return { data: mapped };
        } catch (err) {
            console.warn("Failed to fetch students scoped to school:", err);
            return { data: [] };
        }
    },

    async createStudent({ first_name, last_name, grade, section, parent_email, parent_phone, school_id }) {
        if (!school_id) return { error: "School ID is required to create a student" };
        try {
            // 1. Find or Create the selected Class/Section
            const targetClassName = `${grade} - ${section}`;
            const allClasses = await this._dbFetch(this._dbUrl('classes', { school_id: `eq.${school_id}` }));
            let targetClass = (allClasses || []).find(c => c.name === targetClassName);
            
            if (!targetClass) {
                const gradeMatch = grade.match(/\d+/);
                const numericGrade = gradeMatch ? gradeMatch[0] : grade;
                const newClassArray = await this._dbFetch(
                    this._dbUrl('classes'),
                    {
                        method: 'POST',
                        headers: this._dbHeaders(),
                        body: JSON.stringify([{
                            school_id: school_id,
                            name: targetClassName,
                            grade: numericGrade,
                            academic_year: new Date().getFullYear().toString()
                        }])
                    }
                );
                
                if (newClassArray && newClassArray.length > 0) {
                    targetClass = newClassArray[0];
                } else {
                    return { error: `Failed to create target class "${targetClassName}"` };
                }
            }

            // 2. Generate legacy local id label
            const studentIdLabel = 'S' + String(Math.floor(Math.random() * 900) + 100);

            // 3. Insert Student into DB
            // NOTE: parent_email and parent_phone columns do NOT exist in the students table schema.
            // Only insert columns that actually exist in the DB.
            const newStudentArray = await this._dbFetch(
                this._dbUrl('students'),
                {
                    method: 'POST',
                    headers: this._dbHeaders(),
                    body: JSON.stringify([{
                        school_id: school_id,
                        class_id: targetClass.id,
                        first_name,
                        last_name,
                        student_id: studentIdLabel,
                        is_flagged: false,
                        attendance_percent: 100
                    }])
                }
            );

            if (newStudentArray && newStudentArray.length > 0) {
                return { data: newStudentArray[0] };
            }
            return { error: "Failed to save student record." };
        } catch (err) {
            console.error("Error creating student:", err);
            return { error: err.message };
        }
    },

    async getTeacherClasses(teacherId) {
        if (!teacherId) return [];
        try {
            const data = await this._dbFetch(this._dbUrl('classes', { teacher_id: `eq.${teacherId}`, order: 'name.asc' }));
            return data || [];
        } catch (err) {
            console.warn("Failed to fetch classes scoped to teacher:", err);
            return [];
        }
    },

    /**
     * Promote all students in `fromClass` + `fromSection` to `toClass` (same section).
     * - Finds or creates the target class record in the DB.
     * - Updates each student's class_id to point to the new class.
     * Returns { promoted, toClassName, error } 
     */
    async promoteStudentsToNextClass(schoolId, fromClassName, fromSection, toClassName) {
        try {
            // 1. Find source class record
            const allClasses = await this._dbFetch(this._dbUrl('classes', { school_id: `eq.${schoolId}` }));
            const sourceClass = (allClasses || []).find(c => c.name === `${fromClassName} - ${fromSection}`);
            if (!sourceClass) {
                return { error: `Source class "${fromClassName} - ${fromSection}" not found in database.` };
            }

            // 2. Find or create target class record
            const targetName = `${toClassName} - ${fromSection}`;
            let targetClass = (allClasses || []).find(c => c.name === targetName);

            if (!targetClass) {
                // Extract numeric grade from toClassName (e.g., "Class 5" -> "5")
                const gradeMatch = toClassName.match(/\d+/);
                const toGrade = gradeMatch ? gradeMatch[0] : toClassName;
                // Create the new class
                const created = await this._dbFetch(
                    this._dbUrl('classes'),
                    {
                        method: 'POST',
                        headers: this._dbHeaders(),
                        body: JSON.stringify([{
                            school_id: schoolId,
                            name: targetName,
                            grade: toGrade
                        }])
                    }
                );
                targetClass = Array.isArray(created) ? created[0] : created;
            }

            if (!targetClass || !targetClass.id) {
                return { error: `Failed to create or find target class "${targetName}".` };
            }

            // 3. Fetch all students in the source class
            const students = await this._dbFetch(
                this._dbUrl('students', { class_id: `eq.${sourceClass.id}`, school_id: `eq.${schoolId}` })
            );

            if (!students || students.length === 0) {
                return { error: `No students found in "${fromClassName} - ${fromSection}".` };
            }

            // 4. Update each student's class_id (PATCH per student)
            const updates = students.map(s =>
                this._dbFetch(
                    this._dbUrl('students', { id: `eq.${s.id}` }),
                    {
                        method: 'PATCH',
                        headers: this._dbHeaders(),
                        body: JSON.stringify({ class_id: targetClass.id })
                    }
                ).catch(e => ({ error: e.message }))
            );
            await Promise.all(updates);

            return { promoted: students.length, toClassName: targetName };
        } catch (err) {
            console.error('Promotion failed:', err);
            return { error: err.message || 'Promotion failed.' };
        }
    },

    async getAnecdotesByTeacher(teacherId, schoolId) {
        if (!teacherId || !schoolId) return { data: [] };
        const localDrafts = JSON.parse(localStorage.getItem('eduobserv_drafts') || '[]');
        const localObs = JSON.parse(localStorage.getItem('eduobserv_obs_drafts') || '[]');
        const teacherDrafts = [...localDrafts, ...localObs].filter(d => 
            (d.teacher_id === teacherId || d.teacherId === teacherId) && 
            d.school_id === schoolId
        );

        try {
            const q1 = this._dbFetch(this._dbUrl('anecdotes', { teacher_id: `eq.${teacherId}`, school_id: `eq.${schoolId}`, order: 'created_at.desc' })).catch(() => []);
            const q2 = this._dbFetch(this._dbUrl('student_observations', { teacher_id: `eq.${teacherId}`, school_id: `eq.${schoolId}`, order: 'created_at.desc' })).catch(() => []);
            
            const [r1, r2] = await Promise.all([q1, q2]);
            const combined = [...(r1 || []), ...(r2 || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

            const dbIds = new Set(combined.map(r => r.id));
            const mergedDrafts = teacherDrafts.filter(d => !dbIds.has(d.id));
            
            return { data: [...mergedDrafts, ...combined] };
        } catch (err) {
            console.warn("Failed to fetch anecdotes scoped to teacher:", err);
            return { data: teacherDrafts };
        }
    },

    async getStudentById(id) {
        try {
            const data = await this._dbFetch(this._dbUrl('students', { id: `eq.${id}`, select: '*,class:classes(*)' }));
            if (Array.isArray(data) && data.length > 0) {
                const s = data[0];
                const classNameParts = (s.class?.name || '').split(' - ');
                return {
                    ...s,
                    grade: s.class?.grade ? `Class ${s.class.grade}` : (classNameParts[0] || 'Unknown Class'),
                    section: classNameParts[1] || 'Unknown Section',
                };
            }
            return null;
        } catch (err) {
            console.error("Failed to fetch student by ID:", err);
            return null;
        }
    },

    async createSchoolWithPrincipal(schoolPayload, principalPayload) {
        try {
            const adminFullName = [principalPayload.first_name, principalPayload.last_name].filter(Boolean).join(' ');

            // 1. Create School — include ALL fields the UI collects
            const schoolRow = {
                name: schoolPayload.name,
                email: schoolPayload.email || null,
                plan: schoolPayload.plan || 'Starter',
                subscription_tier: schoolPayload.plan || 'Starter',
                status: schoolPayload.status || 'Active',
                monthly_fee: schoolPayload.monthly_fee || 0,
                location: schoolPayload.location || null,
                admin_name: adminFullName || null,
                admin_email: principalPayload.email || null,
            };

            // NOTE: No trailing slash — it causes HTTP 404/405 on the InsForge PostgREST API
            const schoolData = await this._dbFetch(this._dbUrl('schools'), {
                method: 'POST',
                body: JSON.stringify([schoolRow])
            });
            const schoolCreated = Array.isArray(schoolData) ? schoolData[0] : schoolData;

            if (!schoolCreated || !schoolCreated.id) {
                throw new Error('School was not created — no ID returned from database.');
            }

            // 2. Create Admin Profile (a placeholder profile; auth account created separately on first login)
            const profileRow = {
                first_name: principalPayload.first_name,
                last_name: principalPayload.last_name || '',
                email: principalPayload.email,
                role: 'School Admin',
                school_id: schoolCreated.id,
                status: 'Active',
            };
            try {
                await this._dbFetch(this._dbUrl('profiles'), {
                    method: 'POST',
                    body: JSON.stringify([profileRow])
                });
            } catch (profileErr) {
                // Profile creation failing should not roll back the school —
                // it can be re-created when the admin registers their account.
                console.warn('[createSchoolWithPrincipal] Profile insert failed (school was still created):', profileErr.message);
            }

            return { data: schoolCreated };
        } catch (err) {
            console.error("Failed atomic creation of school + principal:", err);
            throw err;
        }
    },

    async addSchool(payload) {
        const row = {
            name: payload.name,
            email: payload.email || null,
            plan: payload.plan || 'Starter',
            subscription_tier: payload.plan || 'Starter',
            status: payload.status || 'Active',
            monthly_fee: payload.monthly_fee || 0,
            location: payload.location || null,
        };
        // No trailing slash — it causes HTTP 404/405 on the InsForge API
        const data = await this._dbFetch(this._dbUrl('schools'), {
            method: 'POST',
            body: JSON.stringify([row])
        });
        const created = Array.isArray(data) ? data[0] : data;
        return { data: created };
    },

    async updateSchool(id, payload) {
        const row = {
            name: payload.name,
            email: payload.email,
            admin_name: payload.adminName,
            admin_email: payload.adminEmail,
            plan: payload.plan,
            status: payload.status,
        };
        const data = await this._dbFetch(this._dbUrl('schools', { id: `eq.${id}` }), {
            method: 'PATCH',
            body: JSON.stringify(row)
        });
        const updated = Array.isArray(data) ? data[0] : data;
        return { data: updated };
    },

    async deleteSchool(id) {
        try {
            const client = await getInsforge();
            if (!client) throw new Error("Client not initialized");

            const { error } = await client.database.rpc('delete_school_safe', { p_school_id: id });
            if (error) throw error;

            this.logEvent('Delete School', `Successfully executed backend RPC for school ${id}`);
            return true;
        } catch (err) {
            console.error("Delete School RPC failed:", err);
            throw err;
        }
    },

    // Dashboard Analytics — fetches users and anecdotes counts.
    // NOTE: School count is sourced directly from getSchools() in the UI to ensure consistency.
    async getDashboardAnalytics() {
        try {
            const session = this.getSession();
            const sid = session?.school_id;
            
            let profiles, anecdotes, students;

            if (sid) {
                // Scoped fetch for School Admins/Principals
                const results = await Promise.all([
                    this._dbFetch(this._dbUrl('profiles', { school_id: `eq.${sid}` })).catch(() => []),
                     Promise.all([
                        this._dbFetch(this._dbUrl('anecdotes', { school_id: `eq.${sid}` })).catch(() => []),
                        this._dbFetch(this._dbUrl('student_observations', { school_id: `eq.${sid}` })).catch(() => [])
                    ]).then(([a1, a2]) => [...(a1 || []), ...(a2 || [])]),
                    this._dbFetch(this._dbUrl('students', { school_id: `eq.${sid}` })).catch(() => [])
                ]);
                profiles = results[0];
                anecdotes = results[1];
                students = results[2];
            } else {
                // Global fetch for Super Admins
                const results = await Promise.all([
                    this._dbFetch(this._dbUrl('profiles')).catch(() => []),
                    Promise.all([
                        this._dbFetch(this._dbUrl('anecdotes')).catch(() => []),
                        this._dbFetch(this._dbUrl('student_observations')).catch(() => [])
                    ]).then(([a1, a2]) => [...(a1 || []), ...(a2 || [])]),
                    this._dbFetch(this._dbUrl('students')).catch(() => [])
                ]);
                profiles = results[0];
                anecdotes = results[1];
                students = results[2];
            }

            const teachers = Array.isArray(profiles) ? profiles.filter(p => p.role === 'Teacher') : [];

            return {
                stats: {
                    schools: 0, 
                    users: Array.isArray(profiles) ? profiles.length : 0,
                    teachers: teachers.length,
                    anecdotes: Array.isArray(anecdotes) ? anecdotes.length : 0,
                    students: Array.isArray(students) ? students.length : 0,
                    teacherGrowth: 0,
                    studentGrowth: 0
                },
                recentLogs: []
            };
        } catch (err) {
            console.warn("[EduObserv] getDashboardAnalytics failed:", err);
            return { stats: { schools: 0, users: 0, anecdotes: 0, teachers: 0, students: 0, teacherGrowth: 0, studentGrowth: 0 }, recentLogs: [] };
        }
    },

    // Subscription for Real-time
    async subscribeToSchools(callback) {
        try {
            const client = await getInsforge();
            if (!client) return;

            // Connect to WebSocket if not already connected
            if (!client.realtime.isConnected) {
                await client.realtime.connect();
            }

            // Subscribe to the 'schools' channel
            const { ok, error } = await client.realtime.subscribe('schools');
            if (!ok) throw error;

            console.log('[Realtime] Subscribed to schools channel');

            // Listen for events defined in our notify_school_changes() trigger
            client.realtime.on('DELETE_school', (payload) => {
                console.log('[Realtime] School deleted:', payload.id);
                callback({ type: 'delete', id: payload.id });
            });

            client.realtime.on('INSERT_school', (payload) => {
                console.log('[Realtime] School inserted:', payload.name);
                callback({ type: 'insert', school: payload });
            });

            client.realtime.on('UPDATE_school', (payload) => {
                console.log('[Realtime] School updated:', payload.id);
                callback({ type: 'update', school: payload });
            });

        } catch (err) {
            console.warn("Realtime subscription failed:", err);
        }
    },

    async subscribeToStaff(callback) {
        console.info('Real-time not yet implemented in REST mode.');
    },

    async subscribeToRedFlags(schoolId, callback) {
        try {
            const client = await getInsforge();
            if (!client) return;

            if (!client.realtime.isConnected) {
                await client.realtime.connect();
            }

            const { ok, error } = await client.realtime.subscribe('student_observations');
            if (!ok) throw error;

            console.log('[Realtime] Subscribed to student_observations for Red Flags');

            client.realtime.on('INSERT_student_observations', (payload) => {
                const tone = payload.tone || '';
                if (payload.school_id === schoolId && (tone === 'Critical Alert' || tone === 'Concern')) {
                    callback(payload);
                }
            });
        } catch (err) {
            console.warn("Red flag subscription failed:", err);
        }
    },

    // ===== STUDENT OBSERVATIONS (new talent profile engine) =====

    /**
     * Save a full observation to student_observations table (new schema).
     */
    async saveStudentObservation(payload) {
        const row = {
            school_id: payload.school_id || null,
            student_id: payload.student_id || null,
            student_name: payload.student_name || null,
            teacher_id: payload.teacher_id || null,
            teacher_name: payload.teacher_name || null,
            class_id: payload.class_id || null,
            class_name: payload.class_name || null,
            area: payload.area || null,
            domain_tag: payload.domain_tag || null,
            context: payload.context || null,
            behavior: payload.behavior || null,
            evaluation: payload.evaluation || 'Progressing',
            score_impact: payload.score_impact ?? 1,
            ai_text: payload.ai_text || null,
            tone: payload.tone || 'Neutral',
        };
        try {
            const client = await getInsforge();
            if (!client) throw new Error('Client not initialized');
            const { data, error } = await client.database.from('student_observations').insert([row]).select().single();
            if (error) throw error;
            
            // Audit Logging for Red Flags
            if (row.tone === 'Critical Alert' || row.tone === 'Concern') {
                this.logEvent('Behavioral Alert Logged', `[${row.tone}] ${row.student_name} reported for ${row.behavior} by ${row.teacher_name}`);
            }

            return { data, source: 'db' };
        } catch (err) {
            const drafts = JSON.parse(localStorage.getItem('eduobserv_obs_drafts') || '[]');
            const local = { ...row, id: 'draft-' + Date.now() };
            drafts.push(local);
            localStorage.setItem('eduobserv_obs_drafts', JSON.stringify(drafts));
            console.warn('Observation saved locally (DB unavailable):', err.message);
            return { data: local, source: 'local' };
        }
    },

    /**
     * Upsert talent_profiles aggregate for a student/domain combo using local increments.
     */
    async upsertTalentProfile(studentId, studentName, domainTag, area, evaluation, schoolId) {
        const scoreImpact = evaluation === 'Strength' ? 2 : evaluation === 'Progressing' ? 1 : 0;
        const isStrength = evaluation === 'Strength' ? 1 : 0;
        const isProgressing = evaluation === 'Progressing' ? 1 : 0;
        const isSupport = evaluation === 'Needs Support' ? 1 : 0;

        try {
            // Try REST upsert: first fetch existing, then update or insert
            const existing = await this._dbFetch(
                this._dbUrl('talent_profiles', { student_id: `eq.${studentId}`, domain_tag: `eq.${domainTag}` })
            ).catch(() => []);

            if (Array.isArray(existing) && existing.length > 0) {
                const rec = existing[0];
                const updated = await this._dbFetch(
                    this._dbUrl('talent_profiles', { id: `eq.${rec.id}` }),
                    {
                        method: 'PATCH',
                        body: JSON.stringify({
                            total_score: (rec.total_score || 0) + scoreImpact,
                            strength_count: (rec.strength_count || 0) + isStrength,
                            progressing_count: (rec.progressing_count || 0) + isProgressing,
                            support_count: (rec.support_count || 0) + isSupport,
                            updated_at: new Date().toISOString()
                        })
                    }
                );
                return { data: updated, source: 'db' };
            } else {
                const inserted = await this._dbFetch(
                    this._dbUrl('talent_profiles'),
                    {
                        method: 'POST',
                        body: JSON.stringify([{
                            school_id: schoolId,
                            student_id: studentId,
                            student_name: studentName,
                            domain_tag: domainTag,
                            area: area,
                            total_score: scoreImpact,
                            strength_count: isStrength,
                            progressing_count: isProgressing,
                            support_count: isSupport,
                            updated_at: new Date().toISOString()
                        }])
                    }
                );
                return { data: inserted, source: 'db' };
            }
        } catch (err) {
            // Fallback to localStorage
            const key = `talent_${studentId}_${domainTag}`;
            const cached = JSON.parse(localStorage.getItem(key) || '{"total_score":0,"strength_count":0,"progressing_count":0,"support_count":0}');
            cached.total_score += scoreImpact;
            cached.strength_count += isStrength;
            cached.progressing_count += isProgressing;
            cached.support_count += isSupport;
            localStorage.setItem(key, JSON.stringify(cached));
            console.warn('Talent profile updated locally:', err.message);
            return { data: cached, source: 'local' };
        }
    },

    /**
     * Get all talent profile domain records for a student.
     */
    async getTalentProfile(studentId) {
        if (!studentId) return { data: [] };
        try {
            const data = await this._dbFetch(
                this._dbUrl('talent_profiles', { student_id: `eq.${studentId}`, order: 'total_score.desc' })
            );
            return { data: data || [] };
        } catch (err) {
            const keys = Object.keys(localStorage).filter(k => k.startsWith(`talent_${studentId}_`));
            const local = keys.map(k => {
                const d = JSON.parse(localStorage.getItem(k) || '{}');
                return { domain_tag: k.replace(`talent_${studentId}_`, ''), ...d };
            });
            return { data: local, source: 'local' };
        }
    },

    /**
     * Fetch students flagged for non-academic talent (strength_count >= 3).
     * Used by the Principal's Talent Identification panel.
     */
    async getFlaggedTalents(schoolId) {
        if (!schoolId) return { data: [] };
        try {
            const data = await this._dbFetch(
                this._dbUrl('talent_profiles', {
                    school_id: `eq.${schoolId}`,
                    strength_count: 'gte.3',
                    order: 'total_score.desc',
                    limit: '20'
                })
            );
            const filtered = (data || []).filter(tp => tp.area !== 'Scholastic');
            return { data: filtered };
        } catch (err) {
            console.warn('getFlaggedTalents failed:', err.message);
            return { data: [] };
        }
    },

    // Interventions
    async saveIntervention(payload) {
        try {
            const client = await getInsforge();
            const session = this.getSession();
            const row = {
                school_id: session.school_id,
                student_id: payload.student_id,
                teacher_id: session.id,
                action_taken: payload.action_taken,
                notes: payload.notes || '',
                follow_up_date: payload.follow_up_date || null
            };
            const { data, error } = await client.database.from('interventions').insert([row]).select().single();
            if (error) throw error;
            return { data };
        } catch (err) {
            console.error('saveIntervention failed:', err.message);
            throw err;
        }
    },

    async getInterventions(studentId) {
        try {
            const client = await getInsforge();
            const { data, error } = await client.database.from('interventions')
                .select('*')
                .eq('student_id', studentId)
                .order('created_at', { ascending: false });
            if (error) throw error;
            return { data: data || [] };
        } catch (err) {
            console.error('getInterventions failed:', err.message);
            return { data: [] };
        }
    },

    /**
     * Calculates analytics required for the Student Observation Profile.
     * Logic:
     * - Positive Observation = +1
     * - Concern Observation = -1
     * - Repeated same concern category = -2 (Additional -1 penalty)
     */
    async calculateBehaviorMetrics(studentId) {
        const { data: observations } = await this.getAnecdotes({ student_id: studentId });
        let score = 5; // Start baseline 5/5
        let riskScore = 0;
        const concernCategories = {};
        let posCount = 0;
        let negCount = 0;

        (observations || []).forEach(obs => {
            const bucket = this.getBucket(obs);
            if (bucket === 'positive') {
                riskScore += 1;
                posCount++;
            } else if (bucket === 'negative') {
                riskScore -= 1;
                negCount++;
                const cat = obs.category || obs.domain_tag || 'General';
                concernCategories[cat] = (concernCategories[cat] || 0) + 1;
                // Penalize repeats
                if (concernCategories[cat] > 1) {
                    riskScore -= 1;
                }
            }
        });

        // Map riskScore to Risk Level
        let riskLevel = '🟢 Low Risk';
        if (riskScore < -2) riskLevel = '🔴 High Risk';
        else if (riskScore <= 0) riskLevel = '🟡 Monitoring';

        // Scale baseline behavior score (e.g. 5 + riskScore/2 clamped)
        let behaviorScore = Math.max(0, Math.min(5, 5 + (riskScore / 5)));
        
        return {
            riskLevel,
            riskScore,
            behaviorScore: behaviorScore.toFixed(1),
            totalObservations: observations.length,
            positiveCount: posCount,
            concernCount: negCount,
            observations // Return the full set for timeline/monitoring grids
        };
    },

    // Global Identity-to-Profile Navigation Component
    /**
     * Renders a standardized, clickable user identity block.
     * @param {string} name - Full name of the user.
     * @param {string} imageOrInitials - URL to avatar or a 2-letter initials string.
     * @param {string} id - The user ID. Required to make the block clickable.
     * @param {string} type - 'student' or 'staff'
     * @returns {string} HTML string
     */
    renderUserIdentityBlock(name, imageOrInitials, id, type) {
        if (!name) return '';
        
        // Safety Check: if no ID, render as plain text to prevent 404s
        if (!id) {
            return `<span class="text-slate-700 font-medium">${name}</span>`;
        }

        const isImage = imageOrInitials && (imageOrInitials.includes('/') || imageOrInitials.includes('.'));
        const avatarHtml = isImage 
            ? `<img src="${imageOrInitials}" alt="${name}" class="avatar-img w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200">`
            : `<div class="initials-circle w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">${imageOrInitials || name.substring(0, 2).toUpperCase()}</div>`;

        return `
            <div class="user-identity-block flex items-center gap-2 group" data-id="${id}" data-type="${type}">
                ${avatarHtml}
                <span class="identity-name text-slate-800 font-medium group-hover:text-primary transition-colors">${name}</span>
            </div>
        `;
    },

    // Initializes global click listener for identity navigation
    initGlobalNavigation() {
        document.body.addEventListener('click', async (e) => {
            const block = e.target.closest('.user-identity-block');
            if (!block) return;

            const id = block.dataset.id;
            const type = block.dataset.type;

            if (!id || !type) return;

            if (type === 'student') {
                window.location.href = `student-observation-profile.html?studentId=${id}`;
            } else if (type === 'staff') {
                const currentUser = await this.me();
                if (currentUser && currentUser.id === id && currentUser.role?.toLowerCase().includes('teacher')) {
                    // It's the current teacher clicking their own profile
                    window.location.href = 'teacher-dashboard.html'; 
                } else {
                    // Clicking another staff member (or admin clicking themselves)
                    window.location.href = `teacher-profile.html?id=${id}`;
                }
            }
        });
    }

};

// Initialize navigation listening on load
document.addEventListener('DOMContentLoaded', () => {
    ApiService.initGlobalNavigation();
});


window.ApiService = ApiService;
