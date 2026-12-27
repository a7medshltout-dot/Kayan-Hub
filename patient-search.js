// منطق صفحة البحث الشامل عن المريض بالكود الموحد (patient-search.html)

let lookupUser = null;

function normalizePhone(phone) {
    return String(phone || '').replace(/[^\d]/g, '').slice(-10);
}

function normalizeText(str) {
    return String(str || '').trim().toLowerCase();
}

function getAllUniquePatientsIndex() {
    const map = new Map();

    // 1. من سجل المرضى الموحد
    (KayanStore.getPatients() || []).forEach(p => {
        const key = (p.code || '').toUpperCase() || normalizePhone(p.phone) || normalizeText(p.name);
        if (!key) return;
        map.set(key, {
            code: p.code || '',
            name: p.name || '',
            phone: p.phone || '',
            address: p.address || '',
            branch: p.branch || '',
            doctor: p.doctor || '',
            notes: p.notes || '',
            createdAt: p.createdAt || ''
        });
    });

    // 2. إضافة أي مريض ظهر في الجلسات/الباكدجات/المواعيد/خدمة العملاء ولم يُسجل بعد في جدول المرضى
    const ensure = (rec, extra = {}) => {
        const code = String(rec.patientCode || rec.code || '').trim().toUpperCase();
        const phoneKey = normalizePhone(rec.phone);
        const name = rec.patientName || rec.name || '';
        const existing = Array.from(map.values()).find(item =>
            (code && item.code && item.code.toUpperCase() === code) ||
            (phoneKey && normalizePhone(item.phone) === phoneKey)
        );
        if (existing) {
            if (!existing.code && code) existing.code = code;
            if (!existing.address && extra.address) existing.address = extra.address;
            if (!existing.branch && rec.branch) existing.branch = rec.branch;
            if (!existing.doctor && rec.doctor) existing.doctor = rec.doctor;
            return;
        }
        const key = code || phoneKey || normalizeText(name);
        if (!key) return;
        map.set(key, {
            code: code || 'غير مكوّد',
            name: name || 'غير معروف',
            phone: rec.phone || '',
            address: extra.address || '',
            branch: rec.branch || '',
            doctor: rec.doctor || '',
            notes: '',
            createdAt: rec.date || ''
        });
    };

    (KayanStore.getSessions() || []).forEach(s => ensure(s));
    (KayanStore.getPackages() || []).forEach(pkg => ensure({ ...pkg, patientCode: '' }));
    (KayanStore.getFixedAppointments() || []).forEach(f => ensure({ ...f, patientCode: '' }));
    (KayanStore.getCrmRequests() || []).forEach(c => ensure({ ...c, patientCode: '' }, { address: c.address || '' }));

    return Array.from(map.values());
}

function renderQuickMatches(query = '') {
    const container = document.getElementById('quickMatches');
    if (!container) return;

    const index = getAllUniquePatientsIndex();
    const q = normalizeText(query);

    let matches = index;
    if (q) {
        matches = index.filter(p =>
            normalizeText(p.code).includes(q) ||
            normalizeText(p.name).includes(q) ||
            String(p.phone || '').includes(q)
        );
    }

    matches = matches.slice(0, 8);
    if (matches.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = matches.map(p => {
        const searchVal = (p.code && p.code !== 'غير مكوّد') ? p.code : (p.phone || p.name);
        return `<button type="button" class="match-chip" data-pick="${escapeHtml(searchVal)}">${escapeHtml(p.code)} · ${escapeHtml(p.name)}</button>`;
    }).join('');

    container.querySelectorAll('[data-pick]').forEach(btn => {
        btn.addEventListener('click', () => {
            const val = btn.getAttribute('data-pick');
            document.getElementById('lookupQuery').value = val;
            runPatientLookup(val);
        });
    });
}

function findPatientRecord(rawQuery) {
    const q = normalizeText(rawQuery);
    const qPhone = normalizePhone(rawQuery);
    if (!q) return null;

    const index = getAllUniquePatientsIndex();
    // أولوية المطابقة: 1) تطابق تام بالكود، 2) تطابق بالهاتف، 3) تطابق جزئي بالاسم أو الكود
    return (
        index.find(p => normalizeText(p.code) === q) ||
        (qPhone.length >= 8 ? index.find(p => normalizePhone(p.phone) === qPhone) : null) ||
        index.find(p => normalizeText(p.code).includes(q)) ||
        index.find(p => normalizeText(p.name).includes(q)) ||
        null
    );
}

function matchesPatient(rec, patient) {
    const pCode = normalizeText(patient.code);
    const pPhone = normalizePhone(patient.phone);
    const pName = normalizeText(patient.name);

    const rCode = normalizeText(rec.patientCode || '');
    const rPhone = normalizePhone(rec.phone);
    const rName = normalizeText(rec.patientName || rec.name || '');

    if (pCode && pCode !== 'غير مكوّد' && rCode && rCode === pCode) return true;
    if (pPhone.length >= 8 && rPhone && rPhone === pPhone) return true;
    if (pName && rName && rName === pName) return true;
    return false;
}

function runPatientLookup(rawQuery) {
    const emptyEl = document.getElementById('lookupEmptyState');
    const viewEl = document.getElementById('patientProfileView');
    const printBtn = document.getElementById('printProfileBtn');

    const query = String(rawQuery || '').trim();
    if (!query) {
        emptyEl.style.display = 'block';
        viewEl.style.display = 'none';
        printBtn.style.display = 'none';
        emptyEl.querySelector('.card-body').innerHTML =
            'اكتب كود المريض الموحد (<strong>KY-0001</strong>) بالأعلى لعرض كل الكشوفات، الجلسات، التغذية العلاجية، الباكدجات، المواعيد الثابتة، وحجوزات خدمة العملاء.';
        return;
    }

    const patient = findPatientRecord(query);
    if (!patient) {
        emptyEl.style.display = 'block';
        viewEl.style.display = 'none';
        printBtn.style.display = 'none';
        emptyEl.querySelector('.card-body').innerHTML =
            `لا توجد بيانات مطابقة للبحث عن: <strong>${escapeHtml(query)}</strong>. تأكد من كتابة الكود الصحيح (مثل <strong>KY-0001</strong>) أو رقم الهاتف.`;
        return;
    }

    emptyEl.style.display = 'none';
    viewEl.style.display = 'block';
    printBtn.style.display = 'inline-flex';

    // تجميع كل سجلات المريض من جميع الأقسام
    const sessions = (KayanStore.getSessions() || []).filter(s => matchesPatient(s, patient));
    const packages = (KayanStore.getPackages() || []).filter(pkg => matchesPatient(pkg, patient));
    const fixed = (KayanStore.getFixedAppointments() || []).filter(f => matchesPatient(f, patient));
    const crm = (KayanStore.getCrmRequests() || []).filter(c => matchesPatient(c, patient));

    // استكمال العنوان لو كان مسجلاً في حجوزات خدمة العملاء فقط
    const resolvedAddress = patient.address || (crm.find(c => c.address)?.address) || 'غير مسجل';

    // رأس الملف
    document.getElementById('pfCode').textContent = patient.code || 'غير مكوّد';
    document.getElementById('pfName').textContent = patient.name || 'غير معروف';

    document.getElementById('pfMetaGrid').innerHTML = `
        <div class="meta-item">
            <div class="meta-label">رقم الهاتف</div>
            <div class="meta-value" style="direction:ltr;text-align:right;">${escapeHtml(patient.phone || '-')}</div>
        </div>
        <div class="meta-item">
            <div class="meta-label">العنوان</div>
            <div class="meta-value">${escapeHtml(resolvedAddress)}</div>
        </div>
        <div class="meta-item">
            <div class="meta-label">الفرع الأساسي</div>
            <div class="meta-value">${escapeHtml(patient.branch || '-')}</div>
        </div>
        <div class="meta-item">
            <div class="meta-label">الطبيب المتابع</div>
            <div class="meta-value">${escapeHtml(patient.doctor || '-')}</div>
        </div>
        <div class="meta-item">
            <div class="meta-label">تاريخ التسجيل</div>
            <div class="meta-value">${patient.createdAt ? formatDateAr(patient.createdAt) : '-'}</div>
        </div>
        <div class="meta-item">
            <div class="meta-label">ملاحظات أساسية</div>
            <div class="meta-value" style="font-weight:500;">${escapeHtml(patient.notes || 'لا توجد ملاحظات')}</div>
        </div>
    `;

    const waBtn = patient.phone
        ? `<a href="${buildWhatsAppLink(patient.phone, patient.name, 'المتابعة', '', '', patient.branch)}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm">💬 تواصل واتساب</a>`
        : '';
    document.getElementById('pfQuickActions').innerHTML = waBtn;

    // الإحصائيات المالية والتشغيلية الشاملة
    const sessionsTotal = sessions.reduce((acc, s) => acc + (Number(s.price) || 0), 0);
    const sessionsPaid = sessions.reduce((acc, s) => acc + (Number(s.paid) || 0), 0);
    const pkgTotal = packages.reduce((acc, p) => acc + (Number(p.totalPrice) || 0), 0);
    const pkgPaid = packages.reduce((acc, p) => acc + (Number(p.paid) || 0), 0);
    const grandTotalPaid = sessionsPaid + pkgPaid;
    const grandRemaining = Math.max(0, (sessionsTotal + pkgTotal) - grandTotalPaid);
    const remainingSessions = packages.reduce((acc, p) => acc + Math.max(0, (Number(p.totalSessions) || 0) - (Number(p.usedSessions) || 0)), 0);
    const completedVisits = sessions.filter(s => s.status === 'مكتملة').length;

    document.getElementById('pfStatsGrid').innerHTML = `
        <div class="stat-card">
            <div class="stat-info">
                <span class="stat-label">إجمالي الكشوفات والجلسات</span>
                <strong class="stat-value">${sessions.length}</strong>
                <span class="stat-sub">مكتملة: ${completedVisits}</span>
            </div>
            <div class="stat-icon icon-blue">🩺</div>
        </div>
        <div class="stat-card">
            <div class="stat-info">
                <span class="stat-label">إجمالي المدفوع</span>
                <strong class="stat-value" style="color:#0f766e;">${formatCurrency(grandTotalPaid)}</strong>
                <span class="stat-sub">جلسات + باكدجات</span>
            </div>
            <div class="stat-icon icon-green">💰</div>
        </div>
        <div class="stat-card">
            <div class="stat-info">
                <span class="stat-label">إجمالي المتبقي</span>
                <strong class="stat-value" style="color:${grandRemaining > 0 ? '#dc2626' : '#0f766e'};">${formatCurrency(grandRemaining)}</strong>
                <span class="stat-sub">${grandRemaining > 0 ? 'مبلغ مستحق' : 'خالص بالكامل ✓'}</span>
            </div>
            <div class="stat-icon icon-gold">🧾</div>
        </div>
        <div class="stat-card">
            <div class="stat-info">
                <span class="stat-label">الباكدجات والجلسات المتبقية</span>
                <strong class="stat-value">${packages.length}</strong>
                <span class="stat-sub">متبقي: ${remainingSessions} جلسة</span>
            </div>
            <div class="stat-icon icon-purple">📦</div>
        </div>
    `;

    // 1. جدول الكشوفات والجلسات والتغذية
    document.getElementById('pfSessionsCount').textContent = sessions.length;
    const sessionsBody = document.getElementById('pfSessionsBody');
    if (sessions.length === 0) {
        sessionsBody.innerHTML = '<tr><td colspan="11" class="empty-state">لا توجد كشوفات أو جلسات مسجلة لهذا المريض.</td></tr>';
    } else {
        sessionsBody.innerHTML = sessions.map(s => {
            const price = Number(s.price) || 0;
            const paid = Number(s.paid) || 0;
            const rem = Math.max(0, price - paid);
            const typeClass = String(s.type).includes('تغذية')
                ? 'badge-nutrition'
                : String(s.type).includes('كشف') ? 'badge-consult' : 'badge-physio';
            const statusClass = s.status === 'مكتملة'
                ? 'badge-success'
                : s.status === 'ملغاة' ? 'badge-danger' : 'badge-warning';
            const wa = buildWhatsAppLink(s.phone || patient.phone, patient.name, s.type, formatDateAr(s.date), s.time, s.branch);
            return `
                <tr>
                    <td>${formatDateAr(s.date)}${s.time ? `<div style="font-size:11px;color:#64748b;">${escapeHtml(s.time)}</div>` : ''}</td>
                    <td>${escapeHtml(s.branch || '-')}</td>
                    <td>${escapeHtml(s.doctor || '-')}</td>
                    <td><span class="badge ${typeClass}">${escapeHtml(s.type)}</span></td>
                    <td>${formatCurrency(price)}</td>
                    <td><strong>${formatCurrency(paid)}</strong></td>
                    <td style="color:${rem > 0 ? '#dc2626' : '#0f766e'};font-weight:700;">${formatCurrency(rem)}</td>
                    <td>${escapeHtml(s.paymentMethod || 'نقدي')}</td>
                    <td><span class="badge ${statusClass}">${escapeHtml(s.status || 'مجدولة')}</span></td>
                    <td style="max-width:200px;font-size:12px;">${escapeHtml(s.clinicalNotes || '-')}</td>
                    <td class="no-print"><a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm">💬</a></td>
                </tr>
            `;
        }).join('');
    }

    // 2. جدول الباكدجات
    document.getElementById('pfPackagesCount').textContent = packages.length;
    const pkgBody = document.getElementById('pfPackagesBody');
    if (packages.length === 0) {
        pkgBody.innerHTML = '<tr><td colspan="9" class="empty-state">لا توجد باكدجات مسجلة لهذا المريض.</td></tr>';
    } else {
        pkgBody.innerHTML = packages.map(p => {
            const total = Number(p.totalSessions) || 1;
            const used = Number(p.usedSessions) || 0;
            const left = Math.max(0, total - used);
            const pct = Math.min(100, Math.round((used / total) * 100));
            const totalPrice = Number(p.totalPrice) || 0;
            const paid = Number(p.paid) || 0;
            const remMoney = Math.max(0, totalPrice - paid);
            const paySt = getPackagePaymentStatus(totalPrice, paid);
            return `
                <tr>
                    <td><span class="badge badge-code">${escapeHtml(p.code || '-')}</span></td>
                    <td><strong>${escapeHtml(p.packageName || '-')}</strong></td>
                    <td>${escapeHtml(p.branch || '-')}<div style="font-size:11px;color:#64748b;">${escapeHtml(p.doctor || '')}</div></td>
                    <td>
                        <div style="font-size:11px;margin-bottom:4px;">${used} / ${total} (${pct}%)</div>
                        <div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${pct}%"></div></div>
                    </td>
                    <td><strong>${left}</strong></td>
                    <td>${formatCurrency(totalPrice)}</td>
                    <td>${formatCurrency(paid)}</td>
                    <td style="color:${remMoney > 0 ? '#dc2626' : '#0f766e'};font-weight:700;">${formatCurrency(remMoney)}</td>
                    <td><span class="badge ${paySt.cls}">${paySt.label}</span></td>
                </tr>
            `;
        }).join('');
    }

    // 3. جدول المواعيد الثابتة
    document.getElementById('pfFixedCount').textContent = fixed.length;
    const fixedBody = document.getElementById('pfFixedBody');
    if (fixed.length === 0) {
        fixedBody.innerHTML = '<tr><td colspan="6" class="empty-state">لا توجد مواعيد ثابتة لهذا المريض.</td></tr>';
    } else {
        fixedBody.innerHTML = fixed.map(f => {
            const wa = buildWhatsAppLink(f.phone || patient.phone, patient.name, f.type, f.days, f.time, f.branch);
            return `
                <tr>
                    <td>${escapeHtml(f.branch || '-')}</td>
                    <td>${escapeHtml(f.doctor || '-')}</td>
                    <td>${escapeHtml(f.type || 'جلسة علاج طبيعي')}</td>
                    <td><strong>${escapeHtml(f.days || '-')}</strong></td>
                    <td>${escapeHtml(f.time || '-')}</td>
                    <td class="no-print"><a href="${wa}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm">💬 تذكير</a></td>
                </tr>
            `;
        }).join('');
    }

    // 4. جدول حجوزات خدمة العملاء
    document.getElementById('pfCrmCount').textContent = crm.length;
    const crmBody = document.getElementById('pfCrmBody');
    if (crm.length === 0) {
        crmBody.innerHTML = '<tr><td colspan="6" class="empty-state">لا توجد حجوزات خدمة عملاء مسجلة لهذا المريض.</td></tr>';
    } else {
        crmBody.innerHTML = crm.map(c => {
            const attClass = c.attended === 'حضر'
                ? 'badge-success'
                : c.attended === 'لم يحضر' ? 'badge-danger' : 'badge-warning';
            return `
                <tr>
                    <td>${escapeHtml(c.dayName || getArabicDayName(c.date))} — ${formatDateAr(c.date)}</td>
                    <td>${escapeHtml(c.time || '-')}</td>
                    <td>${escapeHtml(c.branch || '-')}</td>
                    <td>${escapeHtml(c.doctor || '-')}</td>
                    <td>${escapeHtml(c.address || '-')}</td>
                    <td><span class="badge ${attClass}">${escapeHtml(c.attended || 'لم يحضر بعد')}</span></td>
                </tr>
            `;
        }).join('');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    lookupUser = requireRole(['branch', 'crm', 'admin']);
    if (!lookupUser) return;
    KayanStore.init();
    hydrateUserShell(lookupUser);

    const form = document.getElementById('patientLookupForm');
    const input = document.getElementById('lookupQuery');
    const clearBtn = document.getElementById('clearLookupBtn');
    const printBtn = document.getElementById('printProfileBtn');

    renderQuickMatches('');

    input.addEventListener('input', () => renderQuickMatches(input.value));
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        runPatientLookup(input.value);
    });
    clearBtn.addEventListener('click', () => {
        input.value = '';
        renderQuickMatches('');
        runPatientLookup('');
        input.focus();
    });
    printBtn.addEventListener('click', () => window.print());

    // دعم فتح الصفحة بكود جاهز عبر الرابط ?code=KY-0001
    const params = new URLSearchParams(window.location.search);
    const codeParam = params.get('code') || params.get('q');
    if (codeParam) {
        input.value = codeParam;
        renderQuickMatches(codeParam);
        runPatientLookup(codeParam);
    }
});
