// منطق قسم الأطباء والأخصائيين (doctor.html)
// 1- أطباء الكشف: حالات اليوم من السكرتارية (الاسم، العنوان، السن) · وقت دخول العيادة · خانة التشخيص لحالات الجلسات
// 2- الأخصائيون: حالات اليوم المحدد · الساعة المحددة في الجلسات الثابتة · البروتوكول (التشخيص اللي كاتبه طبيب الكشف)

let docUser = null;

const DIAG_PREFIX = '[التشخيص]:';

function extractAgeFromNotes(notes) {
    const m = String(notes || '').match(/السن:\s*(\d+)/);
    return m ? m[1] : '-';
}

function splitClinicalNotes(raw) {
    const text = String(raw || '');
    const diagIdx = text.indexOf(DIAG_PREFIX);
    if (diagIdx === -1) {
        return { postAction: text.trim(), diagnosis: '' };
    }
    const postAction = text.slice(0, diagIdx).replace(/\|\s*$/, '').trim();
    const diagnosis = text.slice(diagIdx + DIAG_PREFIX.length).trim();
    return { postAction, diagnosis };
}

function combineClinicalNotes(postAction, diagnosis) {
    const p = String(postAction || '').trim();
    const d = String(diagnosis || '').trim();
    if (!d) return p;
    return p ? `${p} | ${DIAG_PREFIX} ${d}` : `${DIAG_PREFIX} ${d}`;
}

function getPatientForRecord(rec) {
    const patients = KayanStore.getPatients();
    return patients.find(p =>
        (rec.patientId && p.id === rec.patientId) ||
        (rec.patientCode && p.code === rec.patientCode) ||
        (rec.phone && p.phone === rec.phone)
    ) || null;
}

function needsPhysioDiagnosis(session) {
    const { postAction } = splitClinicalNotes(session.clinicalNotes);
    if (String(postAction).includes('جلسات')) return true;
    // أيضاً لو للمريض جلسة علاج طبيعي أو باكدج مسجل بالفعل
    const hasSession = KayanStore.getSessions().some(s =>
        s.id !== session.id &&
        (s.type === 'جلسة علاج طبيعي' || s.type === 'متابعة باقة') &&
        ((session.patientCode && s.patientCode === session.patientCode) || (session.phone && s.phone === session.phone))
    );
    const hasPkg = KayanStore.getPackages().some(p =>
        (session.phone && p.phone === session.phone) || (session.patientName && p.patientName === session.patientName)
    );
    return hasSession || hasPkg;
}

function getLatestProtocolForPatient(phone, patientCode, patientName) {
    const sessions = KayanStore.getSessions();
    const matches = sessions.filter(s => {
        const { diagnosis } = splitClinicalNotes(s.clinicalNotes);
        if (!diagnosis) return false;
        return (patientCode && s.patientCode === patientCode) ||
               (phone && s.phone === phone) ||
               (patientName && s.patientName === patientName);
    }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.time || '').localeCompare(String(a.time || '')));

    if (matches.length === 0) return null;
    const { diagnosis } = splitClinicalNotes(matches[0].clinicalNotes);
    return {
        diagnosis,
        doctor: matches[0].doctor || 'طبيب الكشف',
        date: matches[0].date || ''
    };
}

function initDocTabs() {
    const btns = document.querySelectorAll('.tab-btn');
    const panels = document.querySelectorAll('.tab-panel');
    btns.forEach(btn => {
        btn.addEventListener('click', () => {
            btns.forEach(b => b.classList.remove('active'));
            panels.forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(btn.getAttribute('data-tab'))?.classList.add('active');
            renderDoctorKPIs();
        });
    });
}

function getScopedBranch() {
    if (docUser.role === 'branch' && docUser.branch && docUser.branch !== 'الكل') {
        return docUser.branch;
    }
    return '';
}

function isDoctorRole() {
    return docUser && docUser.role === 'doctor';
}

function getScopedDoctorName() {
    return isDoctorRole() ? (docUser.doctorName || docUser.name || '') : '';
}

function populateDoctorFilters() {
    const scoped = getScopedBranch();
    const scopedDoc = getScopedDoctorName();
    const docs = KayanStore.getDoctors().filter(d => d.active !== false);

    // أطباء الكشف
    const cBranch = document.getElementById('consultBranchFilter')?.value || scoped;
    const cSel = document.getElementById('consultDoctorFilter');
    if (cSel) {
        if (scopedDoc) {
            cSel.innerHTML = `<option value="${escapeHtml(scopedDoc)}">${escapeHtml(scopedDoc)} (ملفك فقط)</option>`;
            cSel.value = scopedDoc;
            cSel.disabled = true;
        } else {
            const prev = cSel.value;
            const cDocs = docs.filter(d => {
                if (cBranch && !doesDoctorWorkInBranch(d, cBranch)) return false;
                const role = getDoctorDisplayRole(d, cBranch);
                return d.field === 'كشف' || d.field === 'كشف وجلسات' || role.includes('كشف') || role.includes('تغذية');
            });
            cSel.innerHTML = `<option value="">كل أطباء الكشف والتغذية (${cDocs.length})</option>` +
                cDocs.map(d => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('');
            if (prev && cDocs.some(d => d.name === prev)) cSel.value = prev;
        }
    }

    // الأخصائيون
    const sBranch = document.getElementById('specBranchFilter')?.value || scoped;
    const sSel = document.getElementById('specDoctorFilter');
    if (sSel) {
        if (scopedDoc) {
            sSel.innerHTML = `<option value="${escapeHtml(scopedDoc)}">${escapeHtml(scopedDoc)} (ملفك فقط)</option>`;
            sSel.value = scopedDoc;
            sSel.disabled = true;
        } else {
            const prev = sSel.value;
            const sDocs = docs.filter(d => {
                if (sBranch && !doesDoctorWorkInBranch(d, sBranch)) return false;
                const role = getDoctorDisplayRole(d, sBranch);
                return d.field === 'جلسات' || d.field === 'كشف وجلسات' || role.includes('جلسات') || role.includes('تغذية');
            });
            sSel.innerHTML = `<option value="">كل الأخصائيين (${sDocs.length})</option>` +
                sDocs.map(d => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('');
            if (prev && sDocs.some(d => d.name === prev)) sSel.value = prev;
        }
    }
}

function getFilteredConsults() {
    const scoped = getScopedBranch();
    const scopedDoc = getScopedDoctorName();
    const dateVal = document.getElementById('consultDateFilter')?.value || getTodayISO();
    const branchVal = scoped || document.getElementById('consultBranchFilter')?.value || '';
    const doctorVal = scopedDoc || document.getElementById('consultDoctorFilter')?.value || '';
    const q = (document.getElementById('consultSearch')?.value || '').trim().toLowerCase();

    const sessionRows = KayanStore.getSessions().filter(s => {
        const isAllowedType = s.type === 'كشف جديد' || s.type === 'إعادة كشف' || String(s.type || '').includes('تغذية');
        if (!isAllowedType) return false;
        if (dateVal && s.date !== dateVal) return false;
        if (branchVal && s.branch !== branchVal) return false;
        if (doctorVal && s.doctor !== doctorVal) return false;
        if (q) {
            const p = getPatientForRecord(s);
            const hay = `${s.patientName} ${s.patientCode || ''} ${s.phone || ''} ${p?.address || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    }).map(s => ({ ...s, _source: 'session' }));

    // دمج حجوزات خدمة العملاء لليوم نفسه التي لم تُحوَّل لكشف بعد حتى يعرف الدكتور مين جايله النهاردة
    const seenPhones = new Set(sessionRows.map(s => String(s.phone || '').trim()).filter(Boolean));
    const crmRows = KayanStore.getCRM().filter(c => {
        if (dateVal && c.date !== dateVal) return false;
        if (branchVal && c.branch !== branchVal) return false;
        if (doctorVal && c.doctor !== doctorVal) return false;
        if (c.attended === 'لم يحضر') return false;
        if (c.phone && seenPhones.has(String(c.phone).trim())) return false;
        if (q) {
            const hay = `${c.name} ${c.phone || ''} ${c.address || ''}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    }).map(c => ({
        id: c.id,
        _source: 'crm',
        patientCode: '-',
        patientName: c.name,
        phone: c.phone,
        address: c.address || '',
        age: c.age || '',
        doctor: c.doctor || '',
        branch: c.branch || '',
        date: c.date || dateVal,
        time: c.time || '',
        type: 'حجز خدمة عملاء',
        status: c.attended === 'حضر' ? 'حضر (في الانتظار)' : (c.attended === 'مؤجل' ? 'مؤجل' : 'حاجز — لسه موصلش'),
        clinicalNotes: ''
    }));

    return [...sessionRows, ...crmRows].sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
}

function getFilteredSpecialistCases() {
    const scoped = getScopedBranch();
    const scopedDoc = getScopedDoctorName();
    const dateVal = document.getElementById('specDateFilter')?.value || getTodayISO();
    const dayName = getArabicDayName(dateVal);
    const branchVal = scoped || document.getElementById('specBranchFilter')?.value || '';
    const doctorVal = scopedDoc || document.getElementById('specDoctorFilter')?.value || '';
    const q = (document.getElementById('specSearch')?.value || '').trim().toLowerCase();

    const dayBadge = document.getElementById('specDayNameBadge');
    if (dayBadge) dayBadge.textContent = dayName ? `يوم ${dayName}` : '-';

    const items = [];
    const seenKeys = new Set();

    // 1) الحالات من الجلسات الثابتة لهذا اليوم
    KayanStore.getFixedAppointments().forEach(f => {
        if (branchVal && f.branch !== branchVal) return;
        if (doctorVal && f.doctor !== doctorVal) return;
        const daysStr = Array.isArray(f.days) ? f.days.join(' - ') : String(f.days || '');
        if (dayName && !daysStr.includes(dayName)) return;

        const p = KayanStore.getPatients().find(x => (f.phone && x.phone === f.phone) || x.name === f.patientName) || null;
        const patientCode = p?.code || '';
        const protocol = getLatestProtocolForPatient(f.phone, patientCode, f.patientName);

        const key = `${f.phone || f.patientName}|${f.doctor}|${f.time || ''}`;
        seenKeys.add(key);

        items.push({
            source: 'موعد ثابت',
            sessionId: '',
            status: 'مجدولة',
            daysText: daysStr,
            time: f.time || 'غير محدد',
            patientCode: patientCode || '-',
            patientName: f.patientName || '-',
            phone: f.phone || '-',
            age: extractAgeFromNotes(p?.notes),
            address: p?.address || '-',
            doctor: f.doctor || '-',
            branch: f.branch || '-',
            protocol
        });
    });

    // 2) جلسات علاج طبيعي مسجلة فعلياً في نفس التاريخ (لم تُضف بالفعل من المواعيد الثابتة)
    KayanStore.getSessions().forEach(s => {
        if (s.type !== 'جلسة علاج طبيعي' && s.type !== 'متابعة باقة' && !String(s.type || '').includes('تغذية')) return;
        if (s.status === 'ملغاة') return;
        if (dateVal && s.date !== dateVal) return;
        if (branchVal && s.branch !== branchVal) return;
        if (doctorVal && s.doctor !== doctorVal) return;

        const key = `${s.phone || s.patientName}|${s.doctor}|${s.time || ''}`;
        if (seenKeys.has(key)) return;

        const p = getPatientForRecord(s);
        const patientCode = s.patientCode || p?.code || '';
        const protocol = getLatestProtocolForPatient(s.phone, patientCode, s.patientName);

        items.push({
            source: 'جلسة مسجلة',
            sessionId: s.id,
            status: s.status || 'مجدولة',
            daysText: formatDateAr(s.date),
            time: s.time || 'غير محدد',
            patientCode: patientCode || '-',
            patientName: s.patientName || '-',
            phone: s.phone || '-',
            age: extractAgeFromNotes(p?.notes),
            address: p?.address || '-',
            doctor: s.doctor || '-',
            branch: s.branch || '-',
            protocol
        });
    });

    return items.filter(it => {
        if (!q) return true;
        return `${it.patientName} ${it.patientCode} ${it.phone} ${it.doctor}`.toLowerCase().includes(q);
    }).sort((a, b) => String(a.time || '').localeCompare(String(b.time || '')));
}

function renderDoctorKPIs() {
    const grid = document.getElementById('doctorKpiGrid');
    if (!grid) return;

    const consults = getFilteredConsults();
    const crmUpcoming = consults.filter(s => s._source === 'crm').length;
    const needsPhysio = consults.filter(s => s._source !== 'crm' && needsPhysioDiagnosis(s));
    const diagnosed = consults.filter(s => s._source !== 'crm' && !!splitClinicalNotes(s.clinicalNotes).diagnosis);
    const specCases = getFilteredSpecialistCases();
    const specWithProtocol = specCases.filter(c => !!c.protocol);

    grid.innerHTML = `
        <div class="kpi-card gold">
            <div>
                <div class="kpi-label">إجمالي حالات اليوم (وصل + حاجز)</div>
                <div class="kpi-value">${consults.length}</div>
                <div class="kpi-sub">حاجز لسه موصلش: ${crmUpcoming} · محوّل لجلسات: ${needsPhysio.length}</div>
            </div>
            <div class="kpi-icon">🩺</div>
        </div>
        <div class="kpi-card success">
            <div>
                <div class="kpi-label">تشخيصات مسجلة</div>
                <div class="kpi-value">${diagnosed.length}</div>
                <div class="kpi-sub">من أصل ${needsPhysio.length} حالة تحتاج تشخيص</div>
            </div>
            <div class="kpi-icon">📝</div>
        </div>
        <div class="kpi-card">
            <div>
                <div class="kpi-label">حالات الأخصائيين (اليوم المحدد)</div>
                <div class="kpi-value">${specCases.length}</div>
                <div class="kpi-sub">مواعيد ثابتة + جلسات مسجلة</div>
            </div>
            <div class="kpi-icon">💪</div>
        </div>
        <div class="kpi-card nutrition">
            <div>
                <div class="kpi-label">لها بروتوكول جاهز</div>
                <div class="kpi-value">${specWithProtocol.length}</div>
                <div class="kpi-sub">من أصل ${specCases.length} حالة</div>
            </div>
            <div class="kpi-icon">📋</div>
        </div>
    `;
}

function renderConsultDoctorsTable() {
    const tbody = document.getElementById('consultDoctorsBody');
    if (!tbody) return;
    const list = getFilteredConsults();
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" class="empty-state">لا توجد حالات كشف أو حجوزات في هذا اليوم.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(s => {
        const isCrm = s._source === 'crm';
        const p = getPatientForRecord(s);
        const addr = isCrm ? (s.address || p?.address || '-') : (p?.address || '-');
        const age = (isCrm && s.age) ? s.age : extractAgeFromNotes(p?.notes);
        const { postAction, diagnosis } = isCrm ? { postAction: '', diagnosis: '' } : splitClinicalNotes(s.clinicalNotes);
        const isPhysio = !isCrm && needsPhysioDiagnosis(s);
        const actionLabel = isCrm ? 'لم يدخل بعد' : (postAction ? postAction.replace(/^الإجراء بعد الكشف:\s*/, '') : 'لم يُحدد بعد');
        const statusLabel = isCrm ? (s.status || 'حاجز — لسه موصلش') : (s.status || 'مجدولة');
        const statusCls = isCrm
            ? (statusLabel.includes('حضر') ? 'badge-success' : 'badge-warning')
            : (statusLabel === 'مكتملة' ? 'badge-success' : statusLabel === 'ملغاة' ? 'badge-danger' : 'badge-consult');

        return `
            <tr class="mobile-card-row">
                <td data-label="الكود"><span class="badge badge-code">${escapeHtml(s.patientCode || p?.code || '-')}</span></td>
                <td data-label="الاسم">
                    <strong>${escapeHtml(s.patientName)}</strong>
                    <div style="font-size:11px;color:#64748b;direction:ltr;text-align:right;">${escapeHtml(s.phone || '')}</div>
                </td>
                <td data-label="العنوان">${escapeHtml(addr)}</td>
                <td data-label="السن"><strong>${escapeHtml(age)}${age && age !== '-' ? ' سنة' : ''}</strong></td>
                <td data-label="طبيب الكشف">${escapeHtml(s.doctor || '-')}<div style="font-size:11px;color:#64748b;">${escapeHtml(s.branch)}</div></td>
                <td data-label="الوقت">
                    <span class="badge badge-branch">⏰ ${escapeHtml(s.time || 'غير مسجل')}</span>
                </td>
                <td data-label="حالة الدور">
                    <span class="badge ${statusCls}">${escapeHtml(statusLabel)}</span>
                </td>
                <td data-label="الإجراء">
                    <span class="badge ${isCrm ? 'badge-readonly' : (isPhysio ? 'badge-physio' : 'badge-consult')}">${escapeHtml(actionLabel)}</span>
                </td>
                <td data-label="التشخيص" style="min-width:170px;">
                    ${isCrm
                        ? `<span style="font-size:12px;color:#64748b;">بانتظار دخول الحالة</span>`
                        : (isPhysio ? (
                            diagnosis
                                ? `<div style="font-size:12.5px;color:#0f1f38;font-weight:700;">${escapeHtml(diagnosis)}</div>`
                                : `<span class="badge badge-warning">في انتظار تشخيص طبيب الكشف</span>`
                        ) : (
                            diagnosis
                                ? `<div style="font-size:12px;color:#334155;">${escapeHtml(diagnosis)}</div>`
                                : `<span style="font-size:12px;color:#94a3b8;">غير مطلوب (بدون جلسات)</span>`
                        ))
                    }
                </td>
                <td data-label="إجراء">
                    <div class="actions-cell">
                        <button type="button" class="btn-outline btn-sm" onclick="openPatientHistoryModal('${escapeHtml(s.phone || '')}','${escapeHtml(s.patientCode || p?.code || '')}','${escapeHtml(s.patientName || '')}')">📋 السجل</button>
                        <a href="${buildWhatsAppLink(s.phone, s.patientName, s.type || 'كشف', formatDateAr(s.date), s.time, s.branch)}" target="_blank" rel="noopener" class="btn-whatsapp btn-sm" title="تذكير واتساب">💬</a>
                        ${!isCrm ? (isPhysio
                            ? `<button type="button" class="btn-primary btn-sm" onclick="openDiagnosisModal('${escapeHtml(s.id)}')">${diagnosis ? 'تعديل التشخيص' : '+ التشخيص'}</button>`
                            : `<button type="button" class="btn-outline btn-sm" onclick="openDiagnosisModal('${escapeHtml(s.id)}')">تعديل</button>`)
                            : ''}
                        ${!isCrm && docUser.role === 'admin' ? `<button type="button" class="btn-danger btn-sm" onclick="deleteConsultRecord('${escapeHtml(s.id)}')">حذف</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function renderSpecialistsTable() {
    const tbody = document.getElementById('specialistsBody');
    if (!tbody) return;
    const list = getFilteredSpecialistCases();
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" class="empty-state">لا توجد حالات للأخصائيين في هذا اليوم.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(item => `
        <tr class="mobile-card-row">
            <td data-label="الميعاد"><span class="badge badge-branch" style="font-size:12.5px;">⏰ ${escapeHtml(item.time)}</span></td>
            <td data-label="الكود"><span class="badge badge-code">${escapeHtml(item.patientCode)}</span></td>
            <td data-label="الاسم"><strong>${escapeHtml(item.patientName)}</strong></td>
            <td data-label="السن / العنوان">
                ${item.age && item.age !== '-' ? `<span class="badge badge-branch" style="margin-left:4px;">${escapeHtml(item.age)} سنة</span>` : ''}
                <span style="font-size:12px;color:#475569;">${escapeHtml(item.address || '-')}</span>
            </td>
            <td data-label="الهاتف" style="direction:ltr;text-align:right;">${escapeHtml(item.phone)}</td>
            <td data-label="الأخصائي"><strong>${escapeHtml(item.doctor)}</strong></td>
            <td data-label="الفرع">${escapeHtml(item.branch)}</td>
            <td data-label="المصدر">
                <span class="badge ${item.source === 'موعد ثابت' ? 'badge-gold' : 'badge-physio'}">${escapeHtml(item.source)}</span>
                <div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(item.daysText)}</div>
                ${item.sessionId ? `<span class="badge ${item.status === 'مكتملة' ? 'badge-success' : 'badge-warning'}" style="margin-top:2px;">${escapeHtml(item.status)}</span>` : ''}
            </td>
            <td data-label="البروتوكول" style="min-width:200px;">
                ${item.protocol
                    ? `<div style="font-size:12.5px;font-weight:700;color:#0f1f38;">${escapeHtml(item.protocol.diagnosis)}</div>
                       <div style="font-size:11px;color:#64748b;margin-top:2px;">بواسطة: ${escapeHtml(item.protocol.doctor)} ${item.protocol.date ? `(${formatDateAr(item.protocol.date)})` : ''}</div>`
                    : `<span class="badge badge-warning">لم يُكتب تشخيص بعد</span>`
                }
            </td>
            <td data-label="إجراء">
                <div class="actions-cell">
                    <button type="button" class="btn-outline btn-sm" onclick="openPatientHistoryModal('${escapeHtml(item.phone || '')}','${escapeHtml(item.patientCode || '')}','${escapeHtml(item.patientName || '')}')">📋 السجل</button>
                    ${item.sessionId ? `<button type="button" class="btn-primary btn-sm" style="background:#198754;" onclick="markSpecialistSessionDone('${escapeHtml(item.sessionId)}')">✓ تمت</button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

function markSpecialistSessionDone(sessionId) {
    const sessions = KayanStore.getSessions();
    const idx = sessions.findIndex(x => x.id === sessionId);
    if (idx >= 0) {
        sessions[idx].status = 'مكتملة';
        KayanStore.saveSessions(sessions);
        showToast('تم تسجيل الجلسة كمكتملة ✓');
        refreshAllDoctorViews();
    }
}

function openPatientHistoryModal(phone, patientCode, patientName) {
    const titleEl = document.getElementById('patientHistoryTitle');
    const bodyEl = document.getElementById('patientHistoryBody');
    const modal = document.getElementById('patientHistoryModal');
    if (!bodyEl || !modal) return;

    const p = KayanStore.getPatients().find(x =>
        (patientCode && patientCode !== '-' && x.code === patientCode) ||
        (phone && x.phone === phone) ||
        (patientName && x.name === patientName)
    ) || null;
    const age = extractAgeFromNotes(p?.notes);

    const sessions = KayanStore.getSessions().filter(s =>
        (patientCode && patientCode !== '-' && s.patientCode === patientCode) ||
        (phone && s.phone === phone) ||
        (patientName && s.patientName === patientName)
    ).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const pkgs = KayanStore.getPackages().filter(pkg =>
        (phone && pkg.phone === phone) || (patientName && pkg.patientName === patientName)
    );

    if (titleEl) titleEl.textContent = `السجل الطبي — ${patientName || p?.name || '-'}`;

    bodyEl.innerHTML = `
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;margin-bottom:14px;font-size:13px;">
            <div><strong>الاسم:</strong> ${escapeHtml(patientName || p?.name || '-')} · <strong>الكود:</strong> ${escapeHtml(p?.code || patientCode || '-')} · <strong>السن:</strong> ${escapeHtml(age)}${age !== '-' ? ' سنة' : ''}</div>
            <div style="margin-top:4px;"><strong>الهاتف:</strong> <span dir="ltr">${escapeHtml(phone || p?.phone || '-')}</span> · <strong>العنوان:</strong> ${escapeHtml(p?.address || '-')}</div>
        </div>

        <h4 style="margin:0 0 8px;color:#0f1f38;font-size:14px;">الباكدجات (${pkgs.length})</h4>
        ${pkgs.length === 0 ? `<div style="font-size:12.5px;color:#64748b;margin-bottom:14px;">لا توجد باكدجات مسجلة لهذا المريض.</div>` : `
            <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">
                ${pkgs.map(pk => {
                    const rem = Math.max(0, (Number(pk.totalSessions) || 0) - (Number(pk.usedSessions) || 0));
                    return `<div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;font-size:12.5px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
                        <span><strong>${escapeHtml(pk.packageName)}</strong> (${escapeHtml(pk.branch)})</span>
                        <span class="badge ${rem <= 2 ? 'badge-danger' : 'badge-success'}">مستخدم ${pk.usedSessions}/${pk.totalSessions} · متبقي ${rem}</span>
                    </div>`;
                }).join('')}
            </div>
        `}

        <h4 style="margin:0 0 8px;color:#0f1f38;font-size:14px;">الزيارات والتشخيصات السابقة (${sessions.length})</h4>
        ${sessions.length === 0 ? `<div style="font-size:12.5px;color:#64748b;">لا توجد زيارات سابقة مسجلة.</div>` : `
            <div style="display:flex;flex-direction:column;gap:8px;">
                ${sessions.map(s => {
                    const { postAction, diagnosis } = splitClinicalNotes(s.clinicalNotes);
                    return `<div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;font-size:12.5px;">
                        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:4px;">
                            <strong>${formatDateAr(s.date)} ${escapeHtml(s.time || '')} — ${escapeHtml(s.type || '')}</strong>
                            <span class="badge badge-branch">${escapeHtml(s.doctor || '-')}</span>
                        </div>
                        ${postAction ? `<div style="color:#475569;margin-bottom:2px;">${escapeHtml(postAction)}</div>` : ''}
                        ${diagnosis ? `<div style="color:#0f1f38;font-weight:700;">التشخيص: ${escapeHtml(diagnosis)}</div>` : ''}
                    </div>`;
                }).join('')}
            </div>
        `}
    `;
    modal.classList.add('open');
}

function openDiagnosisModal(sessionId) {
    const s = KayanStore.getSessions().find(x => x.id === sessionId);
    if (!s) return;
    const p = getPatientForRecord(s);
    const { postAction, diagnosis } = splitClinicalNotes(s.clinicalNotes);

    document.getElementById('diagSessionId').value = s.id;
    document.getElementById('diagPatientInfo').textContent = `${s.patientName} (${s.patientCode || p?.code || '-'}) · السن: ${extractAgeFromNotes(p?.notes)} · العنوان: ${p?.address || '-'}`;
    document.getElementById('diagActionInfo').textContent = postAction || `طبيب الكشف: ${s.doctor || '-'}`;
    document.getElementById('diagStatus').value = s.status || 'مجدولة';
    document.getElementById('diagText').value = diagnosis || '';
    document.getElementById('diagnosisModal').classList.add('open');
}

function deleteConsultRecord(id) {
    if (!docUser || docUser.role !== 'admin') {
        showToast('حذف السجل متاح للمدير العام فقط', 'error');
        return;
    }
    if (!confirm('حذف هذا الكشف نهائياً؟')) return;
    KayanStore.saveSessions(KayanStore.getSessions().filter(x => x.id !== id));
    showToast('تم حذف الكشف بنجاح');
    refreshAllDoctorViews();
}

function refreshAllDoctorViews() {
    renderDoctorKPIs();
    renderConsultDoctorsTable();
    renderSpecialistsTable();
}

document.addEventListener('DOMContentLoaded', () => {
    docUser = requireRole(['admin', 'doctor']);
    if (!docUser) return;

    KayanStore.init();
    hydrateUserShell(docUser);
    initDocTabs();

    // لو الطبيب أخصائي جلسات فقط نفتح له تبويب الأخصائيين تلقائياً
    if (isDoctorRole() && docUser.doctorField === 'جلسات') {
        document.querySelector('[data-tab="specialistsTab"]')?.click();
    }

    const today = getTodayISO();
    const cDate = document.getElementById('consultDateFilter');
    const sDate = document.getElementById('specDateFilter');
    if (cDate) cDate.value = today;
    if (sDate) sDate.value = today;

    const scoped = getScopedBranch();
    const cBranch = document.getElementById('consultBranchFilter');
    const sBranch = document.getElementById('specBranchFilter');
    if (scoped) {
        if (cBranch) { cBranch.value = scoped; cBranch.disabled = true; }
        if (sBranch) { sBranch.value = scoped; sBranch.disabled = true; }
    }

    populateDoctorFilters();

    cDate?.addEventListener('change', refreshAllDoctorViews);
    cBranch?.addEventListener('change', () => { populateDoctorFilters(); refreshAllDoctorViews(); });
    document.getElementById('consultDoctorFilter')?.addEventListener('change', refreshAllDoctorViews);
    document.getElementById('consultSearch')?.addEventListener('input', refreshAllDoctorViews);

    sDate?.addEventListener('change', refreshAllDoctorViews);
    sBranch?.addEventListener('change', () => { populateDoctorFilters(); refreshAllDoctorViews(); });
    document.getElementById('specDoctorFilter')?.addEventListener('change', refreshAllDoctorViews);
    document.getElementById('specSearch')?.addEventListener('input', refreshAllDoctorViews);

    document.querySelectorAll('[data-close-modal]').forEach(el => {
        el.addEventListener('click', () => el.closest('.modal-backdrop')?.classList.remove('open'));
    });

    document.getElementById('diagnosisForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('diagSessionId').value;
        const sessions = KayanStore.getSessions();
        const idx = sessions.findIndex(x => x.id === id);
        if (idx >= 0) {
            const { postAction } = splitClinicalNotes(sessions[idx].clinicalNotes);
            const newDiag = document.getElementById('diagText').value.trim();
            sessions[idx].status = document.getElementById('diagStatus').value;
            sessions[idx].clinicalNotes = combineClinicalNotes(postAction, newDiag);
            KayanStore.saveSessions(sessions);
            showToast('تم حفظ التشخيص والبروتوكول بنجاح');
        }
        document.getElementById('diagnosisModal').classList.remove('open');
        refreshAllDoctorViews();
    });

    refreshAllDoctorViews();
});
