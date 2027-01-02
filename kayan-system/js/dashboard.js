// منطق لوحة المدير العام (dashboard.html):
// KPI · تقارير ومقارنة الفروع · مقارنة دخل الدكاترة · معدل حضور خدمة العملاء · معدل حضور الجلسات لكل فرع
// إدارة الأطباء والفروع مباشرة · مساعد الذكاء الاصطناعي (Gemini AI)

let dashUser = null;
const GEMINI_KEY_STORAGE = 'kayan_gemini_api_key';
let branchChartInstance = null;
let servicesChartInstance = null;
let monthlyChartInstance = null;

function getLastSixMonthsStats() {
    const allSessions = KayanStore.getSessions();
    const allPackages = KayanStore.getPackages();
    const allExpenses = KayanStore.getExpenses();

    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('ar-EG', { month: 'short', year: 'numeric' });
        const revS = allSessions.filter(s => String(s.date || '').startsWith(ym)).reduce((a, b) => a + (Number(b.paid) || 0), 0);
        const revP = allPackages.filter(p => String(p.date || '').startsWith(ym)).reduce((a, b) => a + (Number(b.paid) || 0), 0);
        const exp = allExpenses.filter(e => String(e.date || '').startsWith(ym)).reduce((a, b) => a + (Number(b.amount) || 0), 0);
        const rev = revS + revP;
        months.push({ ym, label, rev, exp, net: rev - exp });
    }
    return months;
}

function renderDashboardCharts(branchStats, serviceTotals) {
    if (typeof Chart === 'undefined') return;

    const branchCanvas = document.getElementById('branchChartCanvas');
    if (branchCanvas) {
        if (branchChartInstance) branchChartInstance.destroy();
        branchChartInstance = new Chart(branchCanvas, {
            type: 'bar',
            data: {
                labels: branchStats.map(b => b.branch),
                datasets: [
                    { label: 'الدخل', data: branchStats.map(b => b.totalRev), backgroundColor: '#0f1f38', borderRadius: 6 },
                    { label: 'المصروفات', data: branchStats.map(b => b.totalExp), backgroundColor: '#dc3545', borderRadius: 6 },
                    { label: 'الصافي', data: branchStats.map(b => b.net), backgroundColor: '#c99b3b', borderRadius: 6 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
                scales: { y: { beginAtZero: true } }
            }
        });
    }

    const servicesCanvas = document.getElementById('servicesChartCanvas');
    if (servicesCanvas) {
        if (servicesChartInstance) servicesChartInstance.destroy();
        servicesChartInstance = new Chart(servicesCanvas, {
            type: 'doughnut',
            data: {
                labels: ['الكشوفات', 'جلسات العلاج الطبيعي', 'التغذية العلاجية', 'الباكدجات'],
                datasets: [{
                    data: [serviceTotals.consultRev, serviceTotals.physioRev, serviceTotals.nutritionRev, serviceTotals.pkgRev],
                    backgroundColor: ['#0f1f38', '#198754', '#0d9488', '#c99b3b']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } }
            }
        });
    }

    const monthlyCanvas = document.getElementById('monthlyChartCanvas');
    if (monthlyCanvas) {
        const monthly = getLastSixMonthsStats();
        if (monthlyChartInstance) monthlyChartInstance.destroy();
        monthlyChartInstance = new Chart(monthlyCanvas, {
            type: 'line',
            data: {
                labels: monthly.map(m => m.label),
                datasets: [
                    { label: 'الدخل', data: monthly.map(m => m.rev), borderColor: '#0f1f38', backgroundColor: 'rgba(15,31,56,0.12)', tension: 0.35, fill: true },
                    { label: 'المصروفات', data: monthly.map(m => m.exp), borderColor: '#dc3545', backgroundColor: 'rgba(220,53,69,0.08)', tension: 0.35, fill: false },
                    { label: 'صافي الربح', data: monthly.map(m => m.net), borderColor: '#c99b3b', backgroundColor: 'rgba(201,155,59,0.15)', tension: 0.35, fill: false }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
                scales: { y: { beginAtZero: true } }
            }
        });
    }
}

function isInPeriod(isoDate, period) {
    if (!period || period === 'all') return true;
    const today = getTodayISO();
    if (!isoDate) return false;
    if (period === 'today') return isoDate === today;

    const d = new Date(isoDate + 'T00:00:00');
    const now = new Date(today + 'T00:00:00');
    const diffDays = (now - d) / (1000 * 60 * 60 * 24);
    if (period === 'week') return diffDays >= 0 && diffDays <= 7;
    if (period === 'month') return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    return true;
}

function getAnalyticsData() {
    const period = document.getElementById('periodFilter')?.value || 'all';
    const sessions = KayanStore.getSessions().filter(s => isInPeriod(s.date, period));
    const packages = KayanStore.getPackages().filter(p => isInPeriod(p.date, period));
    const expenses = KayanStore.getExpenses().filter(e => isInPeriod(e.date, period));
    const crm = KayanStore.getCRM().filter(c => isInPeriod(c.date, period));
    const doctors = KayanStore.getDoctors();
    return { period, sessions, packages, expenses, crm, doctors };
}

function computeBranchStats(data) {
    return KAYAN_BRANCHES.map(branch => {
        const bs = data.sessions.filter(s => s.branch === branch);
        const bp = data.packages.filter(p => p.branch === branch);
        const be = data.expenses.filter(e => e.branch === branch);
        const bc = data.crm.filter(c => c.branch === branch);

        const consults = bs.filter(s => s.type === 'كشف جديد' || s.type === 'إعادة كشف');
        const physio = bs.filter(s => s.type === 'جلسة علاج طبيعي' || s.type === 'متابعة باقة');
        const nutrition = bs.filter(s => String(s.type).includes('تغذية'));

        const consultRev = consults.reduce((a, b) => a + (Number(b.paid) || 0), 0);
        const physioRev = physio.reduce((a, b) => a + (Number(b.paid) || 0), 0);
        const nutritionRev = nutrition.reduce((a, b) => a + (Number(b.paid) || 0), 0);
        const pkgRev = bp.reduce((a, b) => a + (Number(b.paid) || 0), 0);
        const totalRev = consultRev + physioRev + nutritionRev + pkgRev;
        const totalExp = be.reduce((a, b) => a + (Number(b.amount) || 0), 0);
        const net = totalRev - totalExp;

        // معدل حضور الجلسات في الفرع
        const physioCompleted = physio.filter(s => s.status === 'مكتملة').length;
        const physioCancelled = physio.filter(s => s.status === 'ملغاة').length;
        const physioDecided = physioCompleted + physioCancelled;
        const physioAttRate = physioDecided > 0
            ? Math.round((physioCompleted / physioDecided) * 100)
            : (physio.length > 0 ? Math.round((physio.filter(s => s.status !== 'ملغاة').length / physio.length) * 100) : 0);

        // معدل حضور خدمة العملاء في الفرع
        const crmAtt = bc.filter(c => c.attended === 'حضر').length;
        const crmMiss = bc.filter(c => c.attended === 'لم يحضر').length;
        const crmAttRate = (crmAtt + crmMiss) > 0 ? Math.round((crmAtt / (crmAtt + crmMiss)) * 100) : 0;

        return {
            branch,
            consultsCount: consults.length,
            physioCount: physio.length,
            physioCompleted,
            physioCancelled,
            physioAttRate,
            nutritionCount: nutrition.length,
            pkgCount: bp.length,
            crmAtt,
            crmMiss,
            crmAttRate,
            consultRev,
            physioRev,
            nutritionRev,
            pkgRev,
            totalRev,
            totalExp,
            net
        };
    });
}

function computeDoctorStats(data, branchFilter = '') {
    const sessions = branchFilter ? data.sessions.filter(s => s.branch === branchFilter) : data.sessions;
    const packages = branchFilter ? data.packages.filter(p => p.branch === branchFilter) : data.packages;

    const map = {};
    data.doctors.forEach(d => {
        map[d.name] = {
            name: d.name,
            field: d.field || 'كشف وجلسات',
            role: branchFilter ? getDoctorDisplayRole(d, branchFilter) : (d.role || ''),
            consults: 0,
            consultRev: 0,
            sessionsCount: 0,
            sessionsRev: 0,
            revenue: 0
        };
    });

    sessions.forEach(s => {
        const key = s.doctor || 'غير محدد';
        if (!map[key]) {
            map[key] = { name: key, field: '-', role: '', consults: 0, consultRev: 0, sessionsCount: 0, sessionsRev: 0, revenue: 0 };
        }
        const paid = Number(s.paid) || 0;
        if (s.type === 'كشف جديد' || s.type === 'إعادة كشف') {
            map[key].consults += 1;
            map[key].consultRev += paid;
        } else {
            map[key].sessionsCount += 1;
            map[key].sessionsRev += paid;
        }
        map[key].revenue += paid;
    });

    packages.forEach(p => {
        const key = p.doctor || 'غير محدد';
        if (!map[key]) {
            map[key] = { name: key, field: '-', role: '', consults: 0, consultRev: 0, sessionsCount: 0, sessionsRev: 0, revenue: 0 };
        }
        const paid = Number(p.paid) || 0;
        map[key].sessionsRev += paid;
        map[key].revenue += paid;
    });

    return Object.values(map)
        .filter(d => !branchFilter || d.consults > 0 || d.sessionsCount > 0 || d.revenue > 0 || doesDoctorWorkInBranch(data.doctors.find(x => x.name === d.name) || {}, branchFilter))
        .sort((a, b) => b.revenue - a.revenue || (b.consults + b.sessionsCount) - (a.consults + a.sessionsCount));
}

function renderDashboard() {
    const data = getAnalyticsData();
    const branchStats = computeBranchStats(data);
    const branchFilter = document.getElementById('docAnalyticsBranchFilter')?.value || '';
    const doctorStats = computeDoctorStats(data, branchFilter);

    const grandRev = branchStats.reduce((a, b) => a + b.totalRev, 0);
    const grandExp = branchStats.reduce((a, b) => a + b.totalExp, 0);
    const grandNet = grandRev - grandExp;
    const totalCases = data.sessions.length;
    const avgCaseValue = totalCases > 0 ? Math.round(grandRev / totalCases) : 0;

    const topBranch = [...branchStats].sort((a, b) => b.totalRev - a.totalRev)[0];
    const topDoctor = doctorStats[0];

    const attended = data.crm.filter(c => c.attended === 'حضر').length;
    const missed = data.crm.filter(c => c.attended === 'لم يحضر').length;
    const attendanceRate = (attended + missed) > 0 ? Math.round((attended / (attended + missed)) * 100) : 0;

    const allPhysio = data.sessions.filter(s => s.type === 'جلسة علاج طبيعي' || s.type === 'متابعة باقة');
    const physioComp = allPhysio.filter(s => s.status === 'مكتملة').length;
    const physioCanc = allPhysio.filter(s => s.status === 'ملغاة').length;
    const overallPhysioRate = (physioComp + physioCanc) > 0
        ? Math.round((physioComp / (physioComp + physioCanc)) * 100)
        : (allPhysio.length > 0 ? Math.round((allPhysio.filter(s => s.status !== 'ملغاة').length / allPhysio.length) * 100) : 0);

    // 1) KPI Cards
    document.getElementById('kpiGrid').innerHTML = `
        <div class="kpi-card success">
            <div>
                <div class="kpi-label">إجمالي دخل الفروع</div>
                <div class="kpi-value">${formatCurrency(grandRev)}</div>
                <div class="kpi-sub">المصروفات: ${formatCurrency(grandExp)}</div>
            </div>
            <div class="kpi-icon">💰</div>
        </div>
        <div class="kpi-card gold">
            <div>
                <div class="kpi-label">صافي الربح</div>
                <div class="kpi-value">${formatCurrency(grandNet)}</div>
                <div class="kpi-sub">متوسط الحالة: ${formatCurrency(avgCaseValue)}</div>
            </div>
            <div class="kpi-icon">📈</div>
        </div>
        <div class="kpi-card">
            <div>
                <div class="kpi-label">أعلى فرع دخلاً</div>
                <div class="kpi-value" style="font-size:20px;">${topBranch ? escapeHtml(topBranch.branch) : '-'}</div>
                <div class="kpi-sub">${topBranch ? formatCurrency(topBranch.totalRev) : '-'}</div>
            </div>
            <div class="kpi-icon">🏆</div>
        </div>
        <div class="kpi-card nutrition">
            <div>
                <div class="kpi-label">أعلى دكتور دخلاً</div>
                <div class="kpi-value" style="font-size:18px;">${topDoctor ? escapeHtml(topDoctor.name) : '-'}</div>
                <div class="kpi-sub">${topDoctor ? formatCurrency(topDoctor.revenue) : '-'}</div>
            </div>
            <div class="kpi-icon">👨‍⚕️</div>
        </div>
        <div class="kpi-card">
            <div>
                <div class="kpi-label">معدل حضور خدمة العملاء</div>
                <div class="kpi-value">${attendanceRate}%</div>
                <div class="kpi-sub">حضر ${attended} من ${attended + missed}</div>
            </div>
            <div class="kpi-icon">📞</div>
        </div>
        <div class="kpi-card success">
            <div>
                <div class="kpi-label">معدل حضور الجلسات</div>
                <div class="kpi-value">${overallPhysioRate}%</div>
                <div class="kpi-sub">مكتمل: ${physioComp} · ملغي: ${physioCanc}</div>
            </div>
            <div class="kpi-icon">💪</div>
        </div>
    `;

    // 2) Branch Visual Bars
    const maxBranchRev = Math.max(1, ...branchStats.map(b => b.totalRev));
    document.getElementById('branchesChartBody').innerHTML = branchStats.map(b => {
        const pct = Math.round((b.totalRev / maxBranchRev) * 100);
        return `
            <div class="bar-row">
                <div class="bar-row-top">
                    <span>فرع ${escapeHtml(b.branch)}</span>
                    <span>${formatCurrency(b.totalRev)}</span>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
            </div>
        `;
    }).join('');

    // 2b) Session Attendance Rate per Branch
    const attChart = document.getElementById('sessionAttendanceChartBody');
    if (attChart) {
        attChart.innerHTML = branchStats.map(b => `
            <div class="bar-row">
                <div class="bar-row-top">
                    <span>فرع ${escapeHtml(b.branch)}</span>
                    <span>${b.physioAttRate}% (${b.physioCompleted}/${b.physioCount})</span>
                </div>
                <div class="bar-track"><div class="bar-fill success" style="width:${b.physioAttRate}%;"></div></div>
            </div>
        `).join('');
    }

    // 3) Services Visual Bars
    const consultRev = branchStats.reduce((a, b) => a + b.consultRev, 0);
    const physioRev = branchStats.reduce((a, b) => a + b.physioRev, 0);
    const nutritionRev = branchStats.reduce((a, b) => a + b.nutritionRev, 0);
    const pkgRev = branchStats.reduce((a, b) => a + b.pkgRev, 0);
    const maxSrv = Math.max(1, consultRev, physioRev, nutritionRev, pkgRev);
    const services = [
        { label: 'الكشوفات', val: consultRev, cls: '' },
        { label: 'جلسات العلاج الطبيعي', val: physioRev, cls: 'success' },
        { label: 'التغذية العلاجية', val: nutritionRev, cls: 'nutrition' },
        { label: 'الباكدجات', val: pkgRev, cls: '' }
    ];
    document.getElementById('servicesChartBody').innerHTML = services.map(s => `
        <div class="bar-row">
            <div class="bar-row-top"><span>${s.label}</span><span>${formatCurrency(s.val)}</span></div>
            <div class="bar-track"><div class="bar-fill ${s.cls}" style="width:${Math.round((s.val / maxSrv) * 100)}%;"></div></div>
        </div>
    `).join('');

    // 4) Branch Comparison Table
    let tc = 0, tp = 0, tn = 0, tpkg = 0;
    const rows = branchStats.map(b => {
        tc += b.consultsCount; tp += b.physioCount; tn += b.nutritionCount; tpkg += b.pkgCount;
        const share = grandRev > 0 ? Math.round((b.totalRev / grandRev) * 100) : 0;
        return `
            <tr>
                <td><strong>${escapeHtml(b.branch)}</strong></td>
                <td>${b.consultsCount}</td>
                <td>${b.physioCount}</td>
                <td><span class="badge badge-nutrition">${b.nutritionCount}</span></td>
                <td>${b.pkgCount}</td>
                <td><span class="badge badge-success">${b.physioAttRate}%</span></td>
                <td><span class="badge badge-branch">${b.crmAttRate}%</span> <div style="font-size:10px;color:#64748b;">${b.crmAtt}/${b.crmAtt + b.crmMiss}</div></td>
                <td><strong>${formatCurrency(b.totalRev)}</strong></td>
                <td style="color:#dc3545;">${formatCurrency(b.totalExp)}</td>
                <td><strong>${formatCurrency(b.net)}</strong></td>
                <td>${share}%</td>
            </tr>
        `;
    }).join('');
    document.getElementById('branchComparisonBody').innerHTML = rows + `
        <tr class="total-row">
            <td>الإجمالي</td>
            <td>${tc}</td>
            <td>${tp}</td>
            <td>${tn}</td>
            <td>${tpkg}</td>
            <td>${overallPhysioRate}%</td>
            <td>${attendanceRate}%</td>
            <td>${formatCurrency(grandRev)}</td>
            <td>${formatCurrency(grandExp)}</td>
            <td>${formatCurrency(grandNet)}</td>
            <td>100%</td>
        </tr>
    `;

    // 5) Doctor Analytics Table
    const maxDocRev = Math.max(1, ...doctorStats.map(d => d.revenue));
    document.getElementById('doctorAnalyticsBody').innerHTML = doctorStats.map((d, idx) => {
        const pct = Math.round((d.revenue / maxDocRev) * 100);
        return `
            <tr>
                <td><strong>#${idx + 1}</strong></td>
                <td><strong>${escapeHtml(d.name)}</strong></td>
                <td><span class="badge ${String(d.role).includes('تغذية') ? 'badge-nutrition' : d.field === 'كشف' ? 'badge-consult' : 'badge-physio'}">${escapeHtml(d.field)}</span> <div style="font-size:11px;color:#64748b;">${escapeHtml(d.role)}</div></td>
                <td>${d.consults}</td>
                <td>${formatCurrency(d.consultRev)}</td>
                <td>${d.sessionsCount}</td>
                <td>${formatCurrency(d.sessionsRev)}</td>
                <td><strong>${formatCurrency(d.revenue)}</strong></td>
                <td style="min-width:110px;"><div class="bar-track" style="margin:0;"><div class="bar-fill" style="width:${pct}%;"></div></div></td>
            </tr>
        `;
    }).join('');

    renderDashDoctorsManage();
    renderDashboardCharts(branchStats, { consultRev, physioRev, nutritionRev, pkgRev });
}

// ---------- إدارة الأطباء والفروع مباشرة من لوحة المدير العام ----------
function renderDashDoctorsManage() {
    const tbody = document.getElementById('dashDoctorsManageBody');
    if (!tbody) return;
    const q = (document.getElementById('dashDocSearch')?.value || '').trim().toLowerCase();
    let docs = KayanStore.getDoctors();
    if (q) {
        docs = docs.filter(d => String(d.name).toLowerCase().includes(q) || String(d.role).toLowerCase().includes(q));
    }
    if (docs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state">لا يوجد أطباء مطابقون للبحث.</td></tr>`;
        return;
    }
    tbody.innerHTML = docs.map(d => {
        const branches = Array.isArray(d.branches) && d.branches.length > 0 ? d.branches : (d.branch ? [d.branch] : []);
        const badges = branches.length > 0
            ? branches.map(b => {
                const ov = d.branchRoles?.[b];
                return `<span class="badge ${ov ? 'badge-branch' : 'badge-physio'}" style="margin:2px;">${escapeHtml(b)}${ov ? ` (${escapeHtml(ov)})` : ''}</span>`;
            }).join('')
            : `<span style="color:#94a3b8;font-size:12px;">بدون فروع</span>`;

        return `
            <tr>
                <td><strong>${escapeHtml(d.name)}</strong></td>
                <td>${escapeHtml(d.role || d.field || '-')}</td>
                <td>${badges}</td>
                <td style="direction:ltr;text-align:right;">${escapeHtml(d.phone || '-')}</td>
                <td><span class="badge ${d.active !== false ? 'badge-success' : 'badge-danger'}">${d.active !== false ? 'نشط' : 'موقوف'}</span></td>
                <td>
                    <div class="actions-cell">
                        <button type="button" class="btn-outline btn-sm" onclick="openDashDoctorModal('${escapeHtml(d.id)}')">تعديل</button>
                        <button type="button" class="btn-danger btn-sm" onclick="deleteDashDoctor('${escapeHtml(d.id)}')">حذف</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderDashBranchCheckboxes(selectedBranches = [], branchRoles = {}) {
    const container = document.getElementById('dashBranchAssignContainer');
    if (!container) return;
    container.innerHTML = KAYAN_BRANCHES.map(branch => {
        const checked = selectedBranches.includes(branch) ? 'checked' : '';
        const customRole = branchRoles[branch] || '';
        return `
            <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid #e4e8ef;border-radius:8px;background:#f8fafc;flex-wrap:wrap;">
                <label style="display:flex;align-items:center;gap:6px;margin:0;min-width:120px;cursor:pointer;font-weight:700;">
                    <input type="checkbox" class="d-branch-check" value="${escapeHtml(branch)}" ${checked} style="width:auto;" />
                    <span>فرع ${escapeHtml(branch)}</span>
                </label>
                <select class="d-branch-role" data-branch="${escapeHtml(branch)}" style="flex:1;min-width:200px;padding:6px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;">
                    <option value="">(نفس التخصص الأساسي)</option>
                    ${KAYAN_DOCTOR_SPECIALTIES.map(sp =>
                        `<option value="${escapeHtml(sp)}" ${customRole === sp ? 'selected' : ''}>${escapeHtml(sp)}</option>`
                    ).join('')}
                </select>
            </div>
        `;
    }).join('');
}

function openDashDoctorModal(id = '') {
    const doc = id ? KayanStore.getDoctors().find(x => x.id === id) : null;
    document.getElementById('dDocId').value = doc ? doc.id : '';
    document.getElementById('dDocName').value = doc ? doc.name : '';
    document.getElementById('dDocPhone').value = doc ? (doc.phone || '') : '';
    document.getElementById('dDocField').value = doc ? (doc.field || 'كشف وجلسات') : 'كشف';
    document.getElementById('dDocRole').value = doc ? (doc.role || KAYAN_DOCTOR_SPECIALTIES[0]) : KAYAN_DOCTOR_SPECIALTIES[0];
    document.getElementById('dDocActive').value = doc && doc.active === false ? 'false' : 'true';
    document.getElementById('dashDoctorModalTitle').textContent = doc ? `تعديل بيانات: ${doc.name}` : 'إضافة طبيب جديد';

    const branches = doc ? (Array.isArray(doc.branches) ? doc.branches : (doc.branch ? [doc.branch] : [])) : [];
    renderDashBranchCheckboxes(branches, doc?.branchRoles || {});
    document.getElementById('dashDoctorModal').classList.add('open');
}

function deleteDashDoctor(id) {
    if (!confirm('هل أنت متأكد من حذف هذا الطبيب؟')) return;
    KayanStore.saveDoctors(KayanStore.getDoctors().filter(x => x.id !== id));
    showToast('تم حذف الطبيب بنجاح');
    renderDashboard();
}

// ---------- مساعد الذكاء الاصطناعي للمدير العام (Gemini AI) ----------
function buildClinicContextSummary() {
    const data = getAnalyticsData();
    const branches = computeBranchStats(data);
    const docs = computeDoctorStats(data, '');
    const totalRev = branches.reduce((a, b) => a + b.totalRev, 0);
    const totalExp = branches.reduce((a, b) => a + b.totalExp, 0);
    const totalNet = totalRev - totalExp;
    const periodMap = { today: 'اليوم', week: 'آخر 7 أيام', month: 'هذا الشهر', all: 'كل الفترة' };

    return [
        `بيانات عيادات كيان التخصصية — الفترة: ${periodMap[data.period] || data.period} (تاريخ اليوم: ${getTodayISO()})`,
        `الإجمالي العام: الدخل ${totalRev} ج.م | المصروفات ${totalExp} ج.م | صافي الربح ${totalNet} ج.م | عدد الحالات المسجلة ${data.sessions.length} | الباكدجات ${data.packages.length} | حجوزات خدمة العملاء ${data.crm.length}`,
        `الفروع الأربعة:\n` + branches.map(b =>
            `- ${b.branch}: دخل ${b.totalRev} ج.م، مصروفات ${b.totalExp} ج.م، صافي ${b.net} ج.م، كشوفات ${b.consultsCount}، جلسات ${b.physioCount} (حضور الجلسات ${b.physioAttRate}%)، تغذية ${b.nutritionCount}، باكدجات ${b.pkgCount}، حضور خدمة العملاء ${b.crmAttRate}% (${b.crmAtt}/${b.crmAtt + b.crmMiss})`
        ).join('\n'),
        `الدكاترة (مرتبين حسب الدخل):\n` + docs.map(d =>
            `- ${d.name} (${d.role || d.field}): ${d.consults} كشف (${d.consultRev} ج.م) | ${d.sessionsCount} جلسة (${d.sessionsRev} ج.م) | الإجمالي ${d.revenue} ج.م`
        ).join('\n')
    ].join('\n\n');
}

function buildLocalFallbackAnswer(question) {
    const data = getAnalyticsData();
    const branches = computeBranchStats(data);
    const docs = computeDoctorStats(data, '');
    const totalRev = branches.reduce((a, b) => a + b.totalRev, 0);
    const totalExp = branches.reduce((a, b) => a + b.totalExp, 0);
    const topBranch = [...branches].sort((a, b) => b.totalRev - a.totalRev)[0];
    const topDoc = docs[0];
    const lines = [
        `ℹ️ هذا ملخص محلي فوري (لتحليل أعمق ومحادثة حرة أضف مفتاح Gemini API من زر «إعداد مفتاح API»).`,
        `• إجمالي الدخل: ${formatCurrency(totalRev)} | المصروفات: ${formatCurrency(totalExp)} | الصافي: ${formatCurrency(totalRev - totalExp)}`,
        topBranch ? `• أعلى فرع دخلاً: فرع ${topBranch.branch} (${formatCurrency(topBranch.totalRev)})` : '',
        topDoc ? `• أعلى دكتور دخلاً: ${topDoc.name} (${formatCurrency(topDoc.revenue)})` : '',
        `• تفاصيل حضور الجلسات لكل فرع: ` + branches.map(b => `${b.branch} ${b.physioAttRate}%`).join(' | '),
        `• تفاصيل حضور خدمة العملاء لكل فرع: ` + branches.map(b => `${b.branch} ${b.crmAttRate}%`).join(' | ')
    ].filter(Boolean);
    return lines.join('\n');
}

async function askGeminiAssistant(question) {
    const q = String(question || '').trim();
    const box = document.getElementById('aiAnswerBox');
    const btn = document.getElementById('aiAskBtn');
    if (!q || !box) return;

    box.classList.add('show');
    const apiKey = (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
    if (!apiKey) {
        box.textContent = buildLocalFallbackAnswer(q);
        return;
    }

    const model = document.getElementById('geminiModelSelect')?.value || 'gemini-3.5-flash-lite';
    const context = buildClinicContextSummary();
    btn.disabled = true;
    btn.textContent = 'جارٍ التحليل...';
    box.textContent = '⏳ Gemini يحلل البيانات الآن...';

    try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                system_instruction: {
                    parts: [{
                        text: 'أنت مساعد ذكي وإداري للمدير العام لمجموعة عيادات كيان التخصصية. أجب باللغة العربية بأسلوب واضح ومباشر. إذا كان السؤال عن أرقام العيادة أو الفروع أو الدكاترة فاعتمد فقط على البيانات المرفقة دون اختلاق أرقام، وإذا كان السؤال عاماً أو إدارياً فأجب عليه بحرية وفائدة.'
                    }]
                },
                contents: [{
                    role: 'user',
                    parts: [{ text: `${context}\n\nسؤال المدير العام: ${q}` }]
                }]
            })
        });

        const json = await res.json();
        if (!res.ok) {
            const msg = json?.error?.message || 'تأكد من صحة مفتاح API والاتصال بالإنترنت.';
            box.textContent = `⚠️ تعذر الاتصال بـ Gemini API:\n${msg}\n\n${buildLocalFallbackAnswer(q)}`;
            return;
        }
        const answer = json?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('\n').trim();
        box.textContent = answer || buildLocalFallbackAnswer(q);
    } catch (err) {
        console.error(err);
        box.textContent = `⚠️ حدث خطأ في الاتصال بالإنترنت.\n\n${buildLocalFallbackAnswer(q)}`;
    } finally {
        btn.disabled = false;
        btn.textContent = 'اسأل Gemini';
    }
}

function exportBranchesCSV() {
    const data = getAnalyticsData();
    const stats = computeBranchStats(data);
    const header = ['الفرع', 'الكشوفات', 'الجلسات', 'التغذية', 'الباكدجات', 'حضور الجلسات %', 'حضور خدمة العملاء %', 'إجمالي الدخل', 'المصروفات', 'الصافي'];
    const lines = [header.join(',')];
    stats.forEach(b => {
        lines.push([b.branch, b.consultsCount, b.physioCount, b.nutritionCount, b.pkgCount, b.physioAttRate, b.crmAttRate, b.totalRev, b.totalExp, b.net].join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kayan-branches-report-${getTodayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تصدير تقرير الفروع CSV');
}

document.addEventListener('DOMContentLoaded', () => {
    dashUser = requireRole(['admin']);
    if (!dashUser) return;

    KayanStore.init();
    hydrateUserShell(dashUser);

    document.getElementById('periodFilter')?.addEventListener('change', renderDashboard);
    document.getElementById('docAnalyticsBranchFilter')?.addEventListener('change', renderDashboard);
    document.getElementById('dashDocSearch')?.addEventListener('input', renderDashDoctorsManage);
    document.getElementById('dashAddDoctorBtn')?.addEventListener('click', () => openDashDoctorModal());
    document.getElementById('dashAddDoctorBtn2')?.addEventListener('click', () => openDashDoctorModal());

    document.getElementById('exportCsvBtn')?.addEventListener('click', exportBranchesCSV);
    document.getElementById('exportBackupBtn')?.addEventListener('click', () => {
        KayanStore.exportBackup();
        showToast('تم تحميل النسخة الاحتياطية JSON');
    });
    document.getElementById('importBackupBtn')?.addEventListener('click', () => {
        document.getElementById('importBackupInput')?.click();
    });
    document.getElementById('importBackupInput')?.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const json = JSON.parse(String(reader.result || '{}'));
                if (!confirm('سيتم استيراد البيانات من النسخة الاحتياطية واستبدال البيانات الحالية. هل أنت متأكد؟')) return;
                const count = KayanStore.importBackup(json);
                showToast(`تم استيراد النسخة الاحتياطية بنجاح (${count} سجل)`);
                renderDashboard();
            } catch (err) {
                console.error(err);
                showToast('تعذر قراءة ملف JSON — تأكد أنه نسخة احتياطية صالحة', 'error');
            } finally {
                e.target.value = '';
            }
        };
        reader.readAsText(file);
    });

    document.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => el.closest('.modal-backdrop')?.classList.remove('open'));
    });

    // حفظ / تعديل طبيب مباشرة من لوحة المدير العام
    document.getElementById('dashDoctorForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const branches = Array.from(document.querySelectorAll('.d-branch-check:checked')).map(cb => cb.value);
        const branchRoles = {};
        branches.forEach(b => {
            const sel = document.querySelector(`.d-branch-role[data-branch="${b}"]`);
            if (sel && sel.value) branchRoles[b] = sel.value;
        });

        const payload = {
            name: document.getElementById('dDocName').value.trim(),
            phone: document.getElementById('dDocPhone').value.trim(),
            field: document.getElementById('dDocField').value,
            role: document.getElementById('dDocRole').value,
            active: document.getElementById('dDocActive').value === 'true',
            branches,
            branchRoles
        };

        const list = KayanStore.getDoctors();
        const editId = document.getElementById('dDocId').value;
        if (editId) {
            const idx = list.findIndex(x => x.id === editId);
            if (idx >= 0) {
                list[idx] = { ...list[idx], ...payload };
                showToast('تم تعديل بيانات الطبيب والفروع بنجاح');
            }
        } else {
            list.push({ id: 'd-' + Date.now(), ...payload });
            showToast('تم إضافة الطبيب الجديد بنجاح');
        }
        KayanStore.saveDoctors(list);
        document.getElementById('dashDoctorModal').classList.remove('open');
        renderDashboard();
    });

    // Gemini AI controls
    document.getElementById('openGeminiKeyModalBtn')?.addEventListener('click', () => {
        document.getElementById('geminiApiKeyInput').value = localStorage.getItem(GEMINI_KEY_STORAGE) || '';
        document.getElementById('geminiKeyModal').classList.add('open');
    });
    document.getElementById('geminiKeyForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const key = document.getElementById('geminiApiKeyInput').value.trim();
        if (key) {
            localStorage.setItem(GEMINI_KEY_STORAGE, key);
            showToast('تم حفظ مفتاح Gemini API محلياً على جهازك');
        }
        document.getElementById('geminiKeyModal').classList.remove('open');
    });
    document.getElementById('clearGeminiKeyBtn')?.addEventListener('click', () => {
        localStorage.removeItem(GEMINI_KEY_STORAGE);
        document.getElementById('geminiApiKeyInput').value = '';
        showToast('تم مسح مفتاح Gemini API');
    });
    document.querySelectorAll('.ai-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const q = chip.getAttribute('data-q') || '';
            document.getElementById('aiQuestionInput').value = q;
            askGeminiAssistant(q);
        });
    });
    document.getElementById('aiAskForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        askGeminiAssistant(document.getElementById('aiQuestionInput').value);
    });

    renderDashboard();
});
