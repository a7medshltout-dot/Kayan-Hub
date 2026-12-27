// مولّد بيانات تجريبية محلية: 500 مريض واقعيين لنسخة التجربة المحلية فقط (D:\kayan-web)
// لا يتصل أبداً بـ Supabase أو GitHub Pages

(function () {
    const SEED_FLAG_KEY = 'kayan_trial_500_seeded_v1';

    function mulberry32(seed) {
        let a = seed >>> 0;
        return function () {
            a |= 0; a = (a + 0x6D2B79F5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function pick(arr, rnd) {
        return arr[Math.floor(rnd() * arr.length)];
    }

    function randInt(min, max, rnd) {
        return min + Math.floor(rnd() * (max - min + 1));
    }

    function isoDaysAgo(daysAgo) {
        const d = new Date();
        d.setHours(12, 0, 0, 0);
        d.setDate(d.getDate() - daysAgo);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function build500PatientsDataset() {
        const rnd = mulberry32(20261227);

        const firstNamesMale = ['أحمد', 'محمد', 'محمود', 'يوسف', 'إبراهيم', 'خالد', 'طارق', 'عمرو', 'كريم', 'مصطفى', 'علي', 'حسن', 'حسام', 'وليد', 'شريف', 'سامح', 'ماجد', 'تامر', 'هشام', 'رامي', 'عبد الله', 'زياد', 'مؤمن', 'سعيد', 'مجدي'];
        const firstNamesFemale = ['فاطمة', 'مريم', 'سارة', 'نورا', 'هبة', 'منى', 'دينا', 'رنا', 'ياسمين', 'آية', 'ندى', 'رحاب', 'شيماء', 'إسراء', 'مروة', 'نجلاء', 'أميرة', 'سهام', 'غادة', 'هدى', 'نهى', 'عبير', 'ليلى', 'رانيا', 'حنان'];
        const lastNames = ['الشهاوي', 'السيد', 'حسن', 'إبراهيم', 'عبد الرحمن', 'العشري', 'الشافعي', 'موسى', 'البدري', 'عوض', 'سالم', 'مرسي', 'النمر', 'الحداد', 'الجمل', 'قنديل', 'بركات', 'عطية', 'زهران', 'البنا', 'عيسى', 'الزين', 'فتحي', 'رمضان', 'منصور'];

        const addressesByBranch = {
            'المهندسين': ['المهندسين - شارع جامعة الدول العربية', 'الدقي - شارع مصدق', 'العجوزة - شارع النيل', 'المهندسين - ميدان لبنان', 'الزمالك - شارع 26 يوليو'],
            'طنطا': ['طنطا - شارع البحر', 'طنطا - شارع النحاس', 'طنطا - الاستاد', 'طنطا - حي أول', 'طنطا - شارع سعيد'],
            'كفر الزيات': ['كفر الزيات - ميدان أوسكار', 'كفر الزيات - شارع الجيش', 'كفر الزيات - المنشية الجديدة', 'كفر الزيات - المحطة', 'كفر الزيات - كفر حشاد'],
            'بسيون': ['بسيون - الساحة الشعبية', 'بسيون - شارع 23 يوليو', 'بسيون - الموقف الجديد', 'بسيون - شارع الجمهورية', 'بسيون - عزبة بسيون']
        };

        const consultDoctorsByBranch = {
            'المهندسين': ['د/ عمرو عزام', 'د/ محمد صدقة'],
            'طنطا': ['د/ عمرو عزام', 'د/ محمد صدقة'],
            'كفر الزيات': ['د/ حسام حسن', 'د/ عمرو عزام', 'د/ محمد صدقة'],
            'بسيون': ['د/ عمرو عزام', 'د/ محمد صدقة', 'د/ أحمد ذكي']
        };

        const specialistsByBranch = {
            'المهندسين': ['د/ أسماء', 'د/ إسراء', 'د/ نورهان', 'د/ أحمد ذكي'],
            'طنطا': ['د/ أسماء', 'د/ إسراء', 'د/ نورهان', 'د/ أحمد ذكي'],
            'كفر الزيات': ['د/ آية طه', 'د/ أسماء', 'د/ كريم', 'د/ إسراء', 'د/ نورهان', 'د/ أحمد ذكي'],
            'بسيون': ['د/ أسماء', 'د/ إسراء', 'د/ نورهان', 'د/ أحمد ذكي']
        };

        const nutritionDoctorsByBranch = {
            'المهندسين': ['د/ سهيلة عبد العزيز'],
            'طنطا': ['د/ سهيلة عبد العزيز'],
            'كفر الزيات': ['د/ سهيلة عبد العزيز', 'د/ دنيا أبو السعود'],
            'بسيون': ['د/ سهيلة عبد العزيز']
        };

        const diagnoses = [
            'انزلاق غضروفي قطني L4-L5 — علاج طبيعي 3 جلسات أسبوعياً + تقوية عضلات الظهر',
            'خشونة مفصل الركبة درجة ثانية — جلسات ليزر وموجات فوق صوتية + تمارين مدى حركة',
            'التهاب أوتار الكتف الأيمن — تحفيز كهربائي + علاج يدوي وتمارين إطالة',
            'شد عضلي مزمن بالرقبة والفقرات العنقية — كمادات دافئة + تحرير عضلي يدوي',
            'تأهيل ما بعد عملية الرباط الصليبي — برنامج تقوية تدريجي وتوازن حركي',
            'عرق النسا بالطرف السفلي الأيسر — شد فقرات + تمارين أعصاب طرفية'
        ];

        const payMethods = ['نقدي', 'نقدي', 'نقدي', 'فودافون كاش', 'إنستاباي'];
        const phonePrefixes = ['010', '011', '012', '015'];
        const branchWeights = ['كفر الزيات', 'كفر الزيات', 'طنطا', 'طنطا', 'المهندسين', 'المهندسين', 'بسيون'];
        const allDays = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
        const todayIso = getTodayISO();
        const todayDayName = getArabicDayName(todayIso);
        const timeSlots = ['11:00', '11:30', '12:00', '12:30', '13:00', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00'];

        const patients = [];
        const sessions = [];
        const packages = [];
        const fixedAppointments = [];
        const expenses = [];
        const crm = [];

        let pkgCounter = 1;
        let sessCounter = 1;

        for (let i = 1; i <= 500; i++) {
            const isFemale = rnd() < 0.48;
            const first = pick(isFemale ? firstNamesFemale : firstNamesMale, rnd);
            const last1 = pick(lastNames, rnd);
            const last2 = pick(lastNames, rnd);
            const name = `${first} ${last1} ${last2}`;
            const code = `KY-${String(i).padStart(4, '0')}`;
            const phone = `${pick(phonePrefixes, rnd)}${String(10000000 + Math.floor(rnd() * 89999999))}`;
            const branch = pick(branchWeights, rnd);
            const address = pick(addressesByBranch[branch], rnd);
            const age = randInt(16, 72, rnd);

            // توزيع التواريخ: أول 60 مريض موزعين على اليوم عشان كل التبويبات تبان مليانة فوراً
            const daysAgo = i <= 60 ? 0 : randInt(1, 29, rnd);
            const createdAt = isoDaysAgo(daysAgo);

            const consultDoc = pick(consultDoctorsByBranch[branch], rnd);
            const specialistDoc = pick(specialistsByBranch[branch], rnd);
            const nutDoc = pick(nutritionDoctorsByBranch[branch], rnd);

            patients.push({
                id: `p-t-${i}`,
                code,
                name,
                phone,
                address,
                branch,
                doctor: consultDoc,
                notes: `السن: ${age}`,
                createdAt
            });

            const routeRoll = rnd();
            const payMethod = pick(payMethods, rnd);
            const slotTime = pick(timeSlots, rnd);

            // 1) كشف (لـ 70% من المرضى)
            if (routeRoll < 0.70) {
                const isFollowUp = rnd() < 0.25;
                const type = isFollowUp ? 'إعادة كشف' : 'كشف جديد';
                const fee = isFollowUp ? 150 : pick([250, 300, 350, 400], rnd);
                const status = daysAgo === 0 ? pick(['مجدولة', 'مكتملة', 'مكتملة'], rnd) : (rnd() < 0.92 ? 'مكتملة' : 'ملغاة');

                const actionRoll = rnd();
                let clinicalNotes = '';
                let sessionId = `s-t-${sessCounter++}`;

                if (actionRoll < 0.42) {
                    const perWeek = pick([2, 3], rnd);
                    const weeks = pick([2, 3, 4], rnd);
                    const total = perWeek * weeks;
                    const baseAction = `الإجراء بعد الكشف: جلسات (مع ${specialistDoc} · ${perWeek} في الأسبوع × ${weeks} أسابيع = ${total} جلسة)`;
                    // 75% منهم طبيب الكشف كتب التشخيص بالفعل، و25% لسه منتظرين تشخيص
                    if (rnd() < 0.75) {
                        clinicalNotes = `${baseAction} | [التشخيص]: ${pick(diagnoses, rnd)}`;
                    } else {
                        clinicalNotes = baseAction;
                    }
                } else if (actionRoll < 0.58) {
                    clinicalNotes = 'الإجراء بعد الكشف: أشعة وتحاليل';
                } else if (actionRoll < 0.73) {
                    clinicalNotes = 'الإجراء بعد الكشف: علاج (أدوية)';
                } else if (actionRoll < 0.83) {
                    const refDoc = pick(['د/ حسام حسن', 'د/ عمرو عزام', 'د/ محمد صدقة'], rnd);
                    clinicalNotes = `الإجراء بعد الكشف: تحويل إلى ${refDoc}`;
                } else if (actionRoll < 0.89) {
                    clinicalNotes = 'الإجراء بعد الكشف: حقن';
                } else if (actionRoll < 0.94) {
                    clinicalNotes = 'الإجراء بعد الكشف: رسم عصب';
                } else if (actionRoll < 0.97) {
                    clinicalNotes = 'الإجراء بعد الكشف: عملية';
                } else {
                    clinicalNotes = 'الإجراء بعد الكشف: استرجاع الكشف';
                    expenses.push({
                        id: `ref-${sessionId}`,
                        branch,
                        title: `استرجاع كشف: ${name} (${code}) [REF-${sessionId}]`,
                        amount: fee,
                        date: createdAt
                    });
                }

                sessions.push({
                    id: sessionId,
                    patientId: `p-t-${i}`,
                    patientCode: code,
                    patientName: name,
                    phone,
                    branch,
                    doctor: consultDoc,
                    type,
                    date: createdAt,
                    time: slotTime,
                    price: fee,
                    paid: status === 'ملغاة' ? 0 : fee,
                    paymentMethod: payMethod,
                    status,
                    clinicalNotes
                });

                // 35% من مرضى الكشف المحولين لجلسات عندهم باكدج وموعد ثابت
                if (clinicalNotes.includes('جلسات') && rnd() < 0.45) {
                    const pkgSessions = pick([6, 8, 12], rnd);
                    const unitPrice = pick([150, 180, 200], rnd);
                    const totalPrice = pkgSessions * unitPrice;
                    const usedSessions = randInt(1, Math.min(pkgSessions - 1, 5), rnd);
                    const paid = rnd() < 0.65 ? totalPrice : Math.round(totalPrice * 0.5);
                    packages.push({
                        id: `pkg-t-${pkgCounter}`,
                        code: `PKG-${String(pkgCounter).padStart(4, '0')}`,
                        patientName: name,
                        phone,
                        branch,
                        doctor: specialistDoc,
                        packageName: `باكدج ${pkgSessions} جلسات علاج طبيعي`,
                        totalSessions: pkgSessions,
                        usedSessions,
                        totalPrice,
                        paid,
                        paymentMethod: pick(payMethods, rnd),
                        date: createdAt
                    });
                    pkgCounter++;

                    // موعد ثابت (نضمن إن بعضهم يشمل يوم النهاردة عشان تبويب الأخصائيين يكون مليان)
                    const chosenDays = [];
                    if (fixedAppointments.length < 35 && todayDayName) {
                        chosenDays.push(todayDayName);
                    }
                    while (chosenDays.length < 2) {
                        const dName = pick(allDays, rnd);
                        if (!chosenDays.includes(dName)) chosenDays.push(dName);
                    }
                    fixedAppointments.push({
                        id: `fa-t-${i}`,
                        patientName: name,
                        phone,
                        branch,
                        doctor: specialistDoc,
                        type: 'جلسة علاج طبيعي',
                        days: chosenDays,
                        time: pick(timeSlots, rnd)
                    });
                }
            }

            // 2) جلسة علاج طبيعي (لـ 55% من المرضى)
            if (routeRoll >= 0.45 && routeRoll < 0.90) {
                const sFee = pick([180, 200, 250], rnd);
                const sStatus = daysAgo === 0 ? pick(['مكتملة', 'مجدولة', 'مكتملة'], rnd) : (rnd() < 0.86 ? 'مكتملة' : 'ملغاة');
                sessions.push({
                    id: `s-t-${sessCounter++}`,
                    patientId: `p-t-${i}`,
                    patientCode: code,
                    patientName: name,
                    phone,
                    branch,
                    doctor: specialistDoc,
                    type: rnd() < 0.72 ? 'جلسة علاج طبيعي' : 'متابعة باقة',
                    date: createdAt,
                    time: pick(timeSlots, rnd),
                    price: sFee,
                    paid: sStatus === 'ملغاة' ? 0 : sFee,
                    paymentMethod: pick(payMethods, rnd),
                    status: sStatus,
                    clinicalNotes: ''
                });
            }

            // 3) تغذية علاجية (لـ 18% من المرضى)
            if (rnd() < 0.18) {
                const nType = rnd() < 0.45 ? 'كشف تغذية علاجية' : 'جلسة تغذية علاجية';
                const nFee = nType === 'كشف تغذية علاجية' ? 300 : 200;
                sessions.push({
                    id: `s-t-${sessCounter++}`,
                    patientId: `p-t-${i}`,
                    patientCode: code,
                    patientName: name,
                    phone,
                    branch,
                    doctor: nutDoc,
                    type: nType,
                    date: createdAt,
                    time: pick(timeSlots, rnd),
                    price: nFee,
                    paid: nFee,
                    paymentMethod: pick(payMethods, rnd),
                    status: 'مكتملة',
                    clinicalNotes: ''
                });
            }

            // 4) حجز خدمة عملاء (لـ 40% من المرضى)
            if (rnd() < 0.40) {
                const att = daysAgo === 0
                    ? pick(['حضر', 'لم يحضر بعد', 'لم يحضر بعد', 'لم يحضر'], rnd)
                    : pick(['حضر', 'حضر', 'حضر', 'لم يحضر'], rnd);
                crm.push({
                    id: `c-t-${i}`,
                    name,
                    phone,
                    address,
                    branch,
                    doctor: consultDoc,
                    dayName: getArabicDayName(createdAt),
                    date: createdAt,
                    time: slotTime,
                    attended: att
                });
            }
        }

        // مصروفات تشغيلية متنوعة للفروع الأربعة
        const expTitles = ['مستلزمات طبية وشاش', 'كهرباء ومياه', 'نظافة وصيانة', 'إنترنت واتصالات', 'أدوات مكتبية ومطبوعات', 'صيانة أجهزة علاج طبيعي'];
        KAYAN_BRANCHES.forEach(branch => {
            for (let k = 0; k < 8; k++) {
                expenses.push({
                    id: `exp-t-${branch}-${k}`,
                    branch,
                    title: pick(expTitles, rnd),
                    amount: pick([250, 400, 650, 900, 1200, 1500], rnd),
                    date: isoDaysAgo(randInt(0, 25, rnd))
                });
            }
        });

        return { patients, sessions, packages, fixedAppointments, expenses, crm };
    }

    function seed500TrialPatients(force = false) {
        if (!force && localStorage.getItem(SEED_FLAG_KEY) === '1') {
            return;
        }
        KayanStore.init();
        const data = build500PatientsDataset();
        localStorage.setItem(KAYAN_STORAGE_KEYS.PATIENTS, JSON.stringify(data.patients));
        localStorage.setItem(KAYAN_STORAGE_KEYS.SESSIONS, JSON.stringify(data.sessions));
        localStorage.setItem(KAYAN_STORAGE_KEYS.PACKAGES, JSON.stringify(data.packages));
        localStorage.setItem(KAYAN_STORAGE_KEYS.FIXED_APPTS, JSON.stringify(data.fixedAppointments));
        localStorage.setItem(KAYAN_STORAGE_KEYS.EXPENSES, JSON.stringify(data.expenses));
        localStorage.setItem(KAYAN_STORAGE_KEYS.CRM, JSON.stringify(data.crm));
        localStorage.setItem(SEED_FLAG_KEY, '1');

        return {
            patients: data.patients.length,
            sessions: data.sessions.length,
            packages: data.packages.length,
            fixedAppointments: data.fixedAppointments.length,
            crm: data.crm.length,
            expenses: data.expenses.length
        };
    }

    function clearTrialData() {
        localStorage.setItem(KAYAN_STORAGE_KEYS.PATIENTS, '[]');
        localStorage.setItem(KAYAN_STORAGE_KEYS.SESSIONS, '[]');
        localStorage.setItem(KAYAN_STORAGE_KEYS.PACKAGES, '[]');
        localStorage.setItem(KAYAN_STORAGE_KEYS.FIXED_APPTS, '[]');
        localStorage.setItem(KAYAN_STORAGE_KEYS.EXPENSES, '[]');
        localStorage.setItem(KAYAN_STORAGE_KEYS.CRM, '[]');
        localStorage.setItem(SEED_FLAG_KEY, '1'); // حتى لا يعيد التوليد تلقائياً بعد التصفير
    }

    window.seed500TrialPatients = seed500TrialPatients;
    window.clearTrialData = clearTrialData;

    // تشغيل تلقائي لمرة واحدة في النسخة المحلية فقط عند أول فتح
    document.addEventListener('DOMContentLoaded', () => {
        const res = seed500TrialPatients(false);
        const statusEl = document.getElementById('trialSeedStatus');
        if (statusEl) {
            const pCount = JSON.parse(localStorage.getItem(KAYAN_STORAGE_KEYS.PATIENTS) || '[]').length;
            const sCount = JSON.parse(localStorage.getItem(KAYAN_STORAGE_KEYS.SESSIONS) || '[]').length;
            statusEl.textContent = pCount > 0
                ? `📦 البيانات المحلية الحالية: ${pCount} مريض · ${sCount} كشف/جلسة`
                : '📦 قاعدة البيانات المحلية فارغة (0 مريض)';
        } else if (res) {
            showToast(`تم تجهيز ${res.patients} مريض للتجربة المحلية`);
        }
    });
})();
