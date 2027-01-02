// إدارة تسجيل الدخول والجلسات وعزل الصلاحيات الكامل
// 1. السكرتارية (branch): صفحتها المستقلة فقط (secretary.html) + تأكيد حضور حجوزات فرعها فقط
// 2. خدمة العملاء (crm): صفحتها المستقلة فقط (crm.html) موحّدة لكل الفروع الأربعة
// 3. الأطباء والأخصائيون (doctor): بوابتهم المستقلة فقط (doctor.html) مربوطة بملف كل طبيب برقم هاتفه وكلمة مروره
// 4. المدير العام (admin): لوحة KPI + إدارة الأطباء + مراقبة السكرتارية والأطباء وخدمة العملاء

const DOCTOR_PHONE_DOMAIN = 'doctor.kayan.local';

function normalizePhoneDigits(phone) {
    return String(phone || '').replace(/\D+/g, '');
}

function phoneToDoctorEmail(phone) {
    return `dr.${normalizePhoneDigits(phone)}@${DOCTOR_PHONE_DOMAIN}`;
}

function getCurrentUser() {
    try {
        const raw = localStorage.getItem(KAYAN_STORAGE_KEYS.USER);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function setCurrentUser(user) {
    localStorage.setItem(KAYAN_STORAGE_KEYS.USER, JSON.stringify(user));
}

function isReadOnlyAdmin(user) {
    return (user || getCurrentUser())?.role === 'admin';
}

function getPageRedirectForRole(role) {
    if (role === 'branch') return 'secretary.html';
    if (role === 'crm') return 'crm.html';
    if (role === 'doctor') return 'doctor.html';
    return 'dashboard.html';
}

function requireAuth() {
    const user = getCurrentUser();
    if (!user) {
        window.location.href = 'index.html';
        return null;
    }
    return user;
}

// حارس صلاحيات صارم يمنع أي قسم من فتح صفحة قسم تاني
function requireRole(allowedRoles) {
    const user = requireAuth();
    if (!user) return null;
    if (!allowedRoles.includes(user.role)) {
        window.location.href = getPageRedirectForRole(user.role);
        return null;
    }
    return user;
}

async function logoutUser() {
    try {
        if (supabaseClient) {
            await supabaseClient.auth.signOut();
        }
    } catch (e) {
        console.warn('Supabase signOut skipped:', e);
    }
    localStorage.removeItem(KAYAN_STORAGE_KEYS.USER);
    window.location.href = 'index.html';
}

// بناء القائمة الجانبية ديناميكياً حسب الصلاحية (كل قسم يشوف صفحته فقط)
function renderRoleSidebar(user) {
    const nav = document.querySelector('.sidebar-nav');
    if (!nav || !user) return;

    const currentPage = (window.location.pathname.split('/').pop() || '').toLowerCase();
    let links = [];

    if (user.role === 'branch') {
        links = [
            { href: 'secretary.html', icon: '🗂️', label: `إدارة فرع ${user.branch}` }
        ];
    } else if (user.role === 'crm') {
        links = [
            { href: 'crm.html', icon: '📞', label: 'خدمة العملاء (كل الفروع)' }
        ];
    } else if (user.role === 'doctor') {
        links = [
            { href: 'doctor.html', icon: '🩺', label: `ملفي الطبي (${user.doctorName || user.name})` }
        ];
    } else {
        links = [
            { href: 'dashboard.html', icon: '📊', label: 'KPI وتقارير الفروع' },
            { href: 'doctor.html', icon: '🩺', label: 'مراقبة الأطباء والأخصائيين' },
            { href: 'settings.html', icon: '⚙️', label: 'إضافة وإدارة الأطباء' },
            { href: 'secretary.html', icon: '🗂️', label: 'مراقبة السكرتارية' },
            { href: 'crm.html', icon: '📞', label: 'مراقبة خدمة العملاء' }
        ];
    }

    nav.innerHTML = links.map(l => `
        <a href="${l.href}" class="nav-link ${currentPage === l.href ? 'active' : ''}">
            <span class="nav-icon">${l.icon}</span>
            <span>${l.label}</span>
        </a>
    `).join('');
}

function hydrateUserShell(user) {
    if (!user) return;

    renderRoleSidebar(user);

    const nameEl = document.getElementById('sidebarUserName');
    const roleEl = document.getElementById('sidebarUserRole');
    if (nameEl) nameEl.textContent = user.name || user.email;
    if (roleEl) roleEl.textContent = user.title || (user.branch ? `فرع ${user.branch}` : user.role);

    const topbarActions = document.getElementById('topbarActions');
    if (topbarActions && isReadOnlyAdmin(user) && !document.getElementById('readonlyBadge')) {
        const badge = document.createElement('span');
        badge.id = 'readonlyBadge';
        badge.className = 'badge badge-readonly';
        badge.textContent = '👁 مراقبة وتحليل KPI';
        topbarActions.prepend(badge);
    }

    if (topbarActions && user.role === 'branch' && !document.getElementById('branchBadge')) {
        const badge = document.createElement('span');
        badge.id = 'branchBadge';
        badge.className = 'badge badge-branch';
        badge.textContent = `📍 فرع ${user.branch}`;
        topbarActions.prepend(badge);
    }

    if (topbarActions && user.role === 'crm' && !document.getElementById('crmAllBadge')) {
        const badge = document.createElement('span');
        badge.id = 'crmAllBadge';
        badge.className = 'badge badge-nutrition';
        badge.textContent = '🌐 كل الفروع الأربعة';
        topbarActions.prepend(badge);
    }

    if (topbarActions && user.role === 'doctor' && !document.getElementById('doctorProfileBadge')) {
        const badge = document.createElement('span');
        badge.id = 'doctorProfileBadge';
        badge.className = 'badge badge-branch';
        badge.textContent = `🩺 ${user.doctorName || user.name}`;
        topbarActions.prepend(badge);
    }

    if (isReadOnlyAdmin(user)) {
        document.querySelectorAll('[data-write-only="true"]').forEach(el => {
            el.style.display = 'none';
        });
    }

    const menuBtn = document.getElementById('mobileMenuBtn');
    const sidebar = document.getElementById('sidebar');
    if (menuBtn && sidebar) {
        let backdrop = document.getElementById('sidebarBackdrop');
        if (!backdrop) {
            backdrop = document.createElement('div');
            backdrop.id = 'sidebarBackdrop';
            backdrop.className = 'sidebar-backdrop';
            document.body.appendChild(backdrop);
        }
        const closeDrawer = () => {
            sidebar.classList.remove('open');
            backdrop.classList.remove('open');
        };
        const toggleDrawer = () => {
            const isOpen = sidebar.classList.toggle('open');
            backdrop.classList.toggle('open', isOpen);
        };
        menuBtn.addEventListener('click', toggleDrawer);
        backdrop.addEventListener('click', closeDrawer);
        sidebar.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', closeDrawer);
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeDrawer();
        });
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logoutUser);
    }
}

function initLoginPage() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    const existing = getCurrentUser();
    if (existing && existing.authMode === 'supabase') {
        window.location.href = getPageRedirectForRole(existing.role);
        return;
    }

    const emailInput = document.getElementById('email');
    const passInput = document.getElementById('password');
    const alertBox = document.getElementById('alertBox');
    const loginBtn = document.getElementById('loginBtn');

    function showAlert(msg, type = 'error') {
        if (!alertBox) return;
        alertBox.className = `alert ${type}`;
        alertBox.textContent = msg;
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = emailInput.value.trim().toLowerCase();
        const password = passInput.value;

        if (!email || !password) {
            showAlert('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
            return;
        }

        if (!supabaseClient) {
            showAlert('تعذر الاتصال بخادم التحقق (Supabase). تأكد من اتصال الإنترنت ثم أعد المحاولة.');
            return;
        }

        loginBtn.disabled = true;
        loginBtn.textContent = 'جارٍ التحقق...';

        try {
            const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (error || !data?.user) {
                showAlert('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
                return;
            }

            const meta = KAYAN_DEMO_ACCOUNTS[email] || {
                name: data.user.user_metadata?.name || email.split('@')[0],
                role: data.user.user_metadata?.role || 'branch',
                branch: data.user.user_metadata?.branch || 'المهندسين',
                title: data.user.user_metadata?.title || 'سكرتارية فرع'
            };

            setCurrentUser({ id: data.user.id, email: data.user.email, ...meta, authMode: 'supabase' });
            KayanStore.init();
            showAlert('تم تسجيل الدخول بنجاح، جارٍ التحويل...', 'success');
            setTimeout(() => window.location.href = getPageRedirectForRole(meta.role), 300);
        } catch (err) {
            console.error(err);
            showAlert('حدث خطأ أثناء تسجيل الدخول. تأكد من الاتصال بالإنترنت.');
        } finally {
            loginBtn.disabled = false;
            loginBtn.textContent = 'دخول للسيستم';
        }
    });

    // استعادة كلمة المرور للموظفين والإدارة
    document.getElementById('forgotStaffPassBtn')?.addEventListener('click', async () => {
        const email = emailInput.value.trim().toLowerCase();
        if (!email) {
            showAlert('اكتب بريدك الإلكتروني أولاً ثم اضغط «نسيت كلمة المرور؟».');
            emailInput.focus();
            return;
        }
        if (!supabaseClient) {
            showAlert('تعذر الاتصال بخادم استعادة كلمة المرور.');
            return;
        }
        try {
            const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
                redirectTo: window.location.origin + window.location.pathname
            });
            if (error) {
                showAlert('تعذر إرسال رابط إعادة التعيين: ' + error.message);
                return;
            }
            showAlert('تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني (أو تواصل مع المدير العام لإعادة ضبطها).', 'success');
        } catch (err) {
            console.error(err);
            showAlert('حدث خطأ أثناء إرسال طلب إعادة التعيين.');
        }
    });

    // --- تبديل بين دخول الإدارة/السكرتارية وبوابة الأطباء ---
    document.querySelectorAll('[data-auth-pane]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('[data-auth-pane]').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.auth-pane').forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(btn.getAttribute('data-auth-pane'))?.classList.add('active');
            if (alertBox) { alertBox.className = 'alert'; alertBox.textContent = ''; }
            populateDoctorRegisterList();
        });
    });

    const docLoginForm = document.getElementById('doctorLoginForm');
    const docRegForm = document.getElementById('doctorRegisterForm');

    document.getElementById('showDocRegisterBtn')?.addEventListener('click', () => {
        if (docLoginForm) docLoginForm.style.display = 'none';
        if (docRegForm) docRegForm.style.display = 'block';
        populateDoctorRegisterList();
        if (alertBox) { alertBox.className = 'alert'; alertBox.textContent = ''; }
    });

    document.getElementById('showDocLoginBtn')?.addEventListener('click', () => {
        if (docRegForm) docRegForm.style.display = 'none';
        if (docLoginForm) docLoginForm.style.display = 'block';
        if (alertBox) { alertBox.className = 'alert'; alertBox.textContent = ''; }
    });

    function populateDoctorRegisterList() {
        const sel = document.getElementById('docRegSelect');
        if (!sel) return;
        KayanStore.init();
        const docs = KayanStore.getDoctors().filter(d => d.active !== false);
        sel.innerHTML = `<option value="">-- اختر اسمك من قائمة أطباء كيان --</option>` +
            docs.map(d => `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)} (${escapeHtml(d.field || d.role || '')})</option>`).join('');
    }
    populateDoctorRegisterList();

    // تسجيل دخول الطبيب برقم هاتفه وكلمة مروره (Supabase Auth)
    docLoginForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const phone = document.getElementById('docLoginPhone').value.trim();
        const password = document.getElementById('docLoginPass').value;
        const btn = document.getElementById('docLoginBtn');
        const digits = normalizePhoneDigits(phone);

        if (digits.length < 10) {
            showAlert('يرجى إدخال رقم هاتف صحيح (11 رقم).');
            return;
        }
        if (!supabaseClient) {
            showAlert('تعذر الاتصال بخادم التحقق (Supabase). تأكد من اتصال الإنترنت.');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'جارٍ الدخول...';
        try {
            const email = phoneToDoctorEmail(digits);
            const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
            if (error || !data?.user) {
                showAlert('رقم الهاتف أو كلمة المرور غير صحيحة. لو أول مرة تدخل اضغط «إنشاء حساب طبيب وربطه بملفك».');
                return;
            }
            const md = data.user.user_metadata || {};
            KayanStore.init();
            const docRecord = KayanStore.getDoctors().find(d => d.id === md.doctorId || d.name === md.doctorName) || null;
            const userObj = {
                id: data.user.id,
                email: data.user.email,
                role: 'doctor',
                doctorId: docRecord?.id || md.doctorId || '',
                doctorName: docRecord?.name || md.doctorName || md.name || '',
                doctorField: docRecord?.field || md.doctorField || 'كشف وجلسات',
                name: docRecord?.name || md.doctorName || md.name || digits,
                phone: digits,
                title: `حساب طبيب — ${docRecord?.field || md.doctorField || 'عيادات كيان'}`,
                authMode: 'supabase'
            };
            setCurrentUser(userObj);
            showAlert('تم تسجيل الدخول لبوابة الطبيب، جارٍ التحويل...', 'success');
            setTimeout(() => window.location.href = 'doctor.html', 250);
        } catch (err) {
            console.error(err);
            showAlert('حدث خطأ أثناء تسجيل الدخول. حاول مرة أخرى.');
        } finally {
            btn.disabled = false;
            btn.textContent = 'دخول لحساب الطبيب';
        }
    });

    // إنشاء حساب طبيب لأول مرة وربطه مباشرة بملفه
    docRegForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const docId = document.getElementById('docRegSelect').value;
        const phone = document.getElementById('docRegPhone').value.trim();
        const pass = document.getElementById('docRegPass').value;
        const passConfirm = document.getElementById('docRegPassConfirm').value;
        const btn = document.getElementById('docRegBtn');
        const digits = normalizePhoneDigits(phone);

        if (!docId) {
            showAlert('يرجى اختيار اسمك من القائمة لربط الحساب بملفك.');
            return;
        }
        if (digits.length < 10) {
            showAlert('يرجى إدخال رقم هاتف صحيح (11 رقم).');
            return;
        }
        if (pass.length < 6) {
            showAlert('كلمة المرور يجب أن تكون 6 أحرف/أرقام على الأقل.');
            return;
        }
        if (pass !== passConfirm) {
            showAlert('كلمتا المرور غير متطابقتين.');
            return;
        }
        if (!supabaseClient) {
            showAlert('تعذر الاتصال بخادم التسجيل (Supabase). تأكد من اتصال الإنترنت.');
            return;
        }

        const docs = KayanStore.getDoctors();
        const docRecord = docs.find(d => d.id === docId);
        if (!docRecord) {
            showAlert('لم يتم العثور على ملف الطبيب.');
            return;
        }

        btn.disabled = true;
        btn.textContent = 'جارٍ إنشاء الحساب...';
        try {
            const email = phoneToDoctorEmail(digits);
            const { data, error } = await supabaseClient.auth.signUp({
                email,
                password: pass,
                options: {
                    data: {
                        role: 'doctor',
                        doctorId: docRecord.id,
                        doctorName: docRecord.name,
                        doctorField: docRecord.field || 'كشف وجلسات',
                        name: docRecord.name,
                        phone: digits,
                        title: `حساب طبيب — ${docRecord.field || 'عيادات كيان'}`
                    }
                }
            });

            if (error) {
                if (String(error.message).toLowerCase().includes('already')) {
                    showAlert('هذا الرقم مسجّل بالفعل. ارجع لتسجيل الدخول واستخدم كلمة المرور الخاصة بك.');
                } else {
                    showAlert('تعذر إنشاء الحساب: ' + (error.message || 'تأكد من إعدادات التسجيل.'));
                }
                return;
            }

            // تحديث رقم هاتف الطبيب داخل ملفه تلقائياً إن لم يكن مسجلاً
            const dIdx = docs.findIndex(d => d.id === docRecord.id);
            if (dIdx >= 0 && !docs[dIdx].phone) {
                docs[dIdx].phone = digits;
                KayanStore.saveDoctors(docs);
            }

            const userObj = {
                id: data?.user?.id || ('doc-' + Date.now()),
                email,
                role: 'doctor',
                doctorId: docRecord.id,
                doctorName: docRecord.name,
                doctorField: docRecord.field || 'كشف وجلسات',
                name: docRecord.name,
                phone: digits,
                title: `حساب طبيب — ${docRecord.field || 'عيادات كيان'}`,
                authMode: 'supabase'
            };
            setCurrentUser(userObj);
            showAlert('تم إنشاء حسابك وربطه بملفك بنجاح! جارٍ فتح بوابتك...', 'success');
            setTimeout(() => window.location.href = 'doctor.html', 400);
        } catch (err) {
            console.error(err);
            showAlert('حدث خطأ أثناء إنشاء الحساب.');
        } finally {
            btn.disabled = false;
            btn.textContent = 'إنشاء الحساب وربط الملف';
        }
    });
}

document.addEventListener('DOMContentLoaded', initLoginPage);
