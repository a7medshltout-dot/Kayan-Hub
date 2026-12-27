// وضع التجربة المحلي — بدون أي اتصال بقاعدة بيانات Supabase
// كل البيانات تُحفظ محلياً في المتصفح فقط (localStorage) بمفاتيح _local_trial مستقلة

function setTrialBadge() {
    const actions = document.getElementById('topbarActions');
    if (!actions || document.getElementById('cloudSyncBadge')) return;
    const badge = document.createElement('span');
    badge.id = 'cloudSyncBadge';
    badge.className = 'badge';
    badge.style.fontSize = '11.5px';
    badge.style.background = '#fef3c7';
    badge.style.color = '#92400e';
    badge.style.border = '1px solid #fcd34d';
    badge.textContent = '🧪 نسخة تجريبية محلية (بدون قاعدة بيانات)';
    actions.appendChild(badge);
}

async function pullAllFromSupabase() {
    setTrialBadge();
    return false;
}

document.addEventListener('DOMContentLoaded', () => {
    setTrialBadge();
});
