const App = {
    data: {
        stats: [
            { label: 'Total Schools', value: '1,240', trend: '+12.5%', trendUp: true, icon: '🏫' },
            { label: 'Total Active Users', value: '12,840', trend: '+12%', trendUp: true, icon: '👥' },
            { label: 'Total Anecdotes', value: '84,200', trend: '+8.5%', trendUp: true, icon: '📄' },
            { label: 'Monthly Revenue', value: '$45,200', trend: '+3.0%', trendUp: true, icon: '💰' },
            { label: 'Churn Rate', value: '1.2%', trend: '+0.3%', trendUp: false, icon: '📉' }
        ],
        schools: [
            { id: 1, name: "Saint Mary's Academy", location: 'San Francisco, CA', watchers: 48, renewal: 'Oct 12, 2024', plan: 'Enterprise', image: 'school_mary_academy_1772687249648.png' },
            { id: 2, name: 'Lincoln Heights High', location: 'Chicago, IL', watchers: 22, renewal: 'Jan 05, 2025', plan: 'Pro', image: 'school_lincoln_high_1772687279929.png' },
            { id: 3, name: 'Valley View Elementary', location: 'Austin, TX', watchers: 12, renewal: 'Dec 15, 2024', plan: 'Starter', image: 'school_valley_view_1772687313290.png' }
        ],
        logs: [
            { user: 'Teacher A', action: 'Exported Class 10-B report', school: 'Lincoln Heights High', time: '2 mins ago', status: 'SUCCESS' },
            { user: 'Principal Smith', action: 'Updated Teacher permissions', school: 'Saint Mary\'s Academy', time: '15 mins ago', status: 'SUCCESS' },
            { user: 'Unauthorized access', action: 'Attempt to log in', school: 'Valley View Elementary', time: '1 hour ago', status: 'BLOCKED' }
        ]
    },

    init() {
        console.log("EduObserv initialized.");
        this.setupNavigation();
        this.loadScreen('dashboard'); // Load dashboard by default
    },

    setupNavigation() {
        const navLinks = document.querySelectorAll('#nav-links a');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                navLinks.forEach(l => l.classList.remove('active'));
                link.classList.add('active');
                const target = link.textContent.trim().toLowerCase();
                this.loadScreen(target === 'dashboard' ? 'dashboard' : target);
            });
        });
    },

    loadScreen(screenName) {
        const contentArea = document.getElementById('content-area');
        if (screenName === 'dashboard') {
            this.renderDashboard(contentArea);
        } else {
            contentArea.innerHTML = `
                <div class="welcome-message">
                    <h2>${screenName.charAt(0).toUpperCase() + screenName.slice(1)} Screen</h2>
                    <p>Screen implementation pending.</p>
                </div>
            `;
        }
    },

    renderDashboard(container) {
        container.innerHTML = `
            <div class="header-section" style="margin-bottom: 32px;">
                <h1 style="font-size: 1.75rem; font-weight: 700; margin-bottom: 8px;">Super Admin Overview</h1>
                <p style="color: var(--text-muted); margin-bottom: 24px;">Global visibility and school management across 1,240 institutions.</p>
                <button class="btn-primary" style="max-width: 240px;">+ Add New School</button>
            </div>

            <div class="stats-grid">
                ${this.data.stats.map(stat => `
                    <div class="stat-card">
                        <div class="stat-header">
                            <div class="stat-icon">${stat.icon}</div>
                            <div class="trend-badge ${stat.trendUp ? 'trend-up' : 'trend-down'}">${stat.trend}</div>
                        </div>
                        <div class="stat-label">${stat.label}</div>
                        <div class="stat-value">${stat.value}</div>
                    </div>
                `).join('')}
            </div>

            <div class="chart-placeholder" style="background: white; border-radius: 16px; border: 1px solid var(--border-color); padding: 24px; margin-bottom: 32px; height: 300px; display: flex; align-items: center; justify-content: center; color: var(--text-muted); font-size: 0.875rem;">
                <div style="text-align: center;">
                    <p style="font-weight: 700; color: var(--text-main); margin-bottom: 4px;">Platform Revenue Growth</p>
                    <p>Historical performance for the last 6 months</p>
                    <p style="margin-top: 20px; font-size: 2rem; opacity: 0.2;">📈</p>
                </div>
            </div>

            <div class="section-title">
                <h3>Top Schools</h3>
                <a href="#" class="view-all">View All</a>
            </div>

            <div class="school-feed">
                ${this.data.schools.map(school => `
                    <div class="school-card">
                        <div class="school-image" style="background-image: url('${school.image}')">
                            <span class="plan-badge plan-${school.plan.toLowerCase()}">${school.plan}</span>
                        </div>
                        <div class="school-info">
                            <h4 class="school-name">${school.name}</h4>
                            <div class="school-location">📍 ${school.location}</div>
                            <div class="school-stats">
                                <div class="school-stat-item">
                                    <label>Total Observers</label>
                                    <p>${school.watchers} Teachers</p>
                                </div>
                                <div class="school-stat-item">
                                    <label>Renewal Date</label>
                                    <p>${school.renewal}</p>
                                </div>
                            </div>
                            <div class="school-actions">
                                <a href="#" class="action-link impersonate">Impersonate</a>
                                <a href="#" class="action-link manage">Manage →</a>
                            </div>
                        </div>
                    </div>
                `).join('')}
                <button class="btn-primary" style="background: #f3f4f6; color: var(--text-main); margin-top: 16px;">Load More Schools</button>
            </div>

            <div class="audit-log">
                <div class="section-title" style="border-bottom: 1px solid var(--border-color); padding-bottom: 16px; margin-bottom: 0;">
                    <h3>System Audit Log</h3>
                    <a href="#" class="view-all">View Full Log</a>
                </div>
                ${this.data.logs.map(log => `
                    <div class="log-item">
                        <div class="log-avatar">👤</div>
                        <div class="log-details">
                            <h4 style="font-size: 0.875rem;">${log.user} ${log.action}</h4>
                            <p>${log.school} • ${log.time}</p>
                        </div>
                        <div class="log-status status-${log.status.toLowerCase()}">${log.status}</div>
                    </div>
                `).join('')}
            </div>
        `;
    }
};

document.addEventListener('DOMContentLoaded', () => App.init());
