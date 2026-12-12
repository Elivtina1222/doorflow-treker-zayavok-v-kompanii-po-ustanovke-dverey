/* ============================================================
   DoorFlow — интерфейс трекера заявок
   Канбан, календарь замеров, реестр, сводка, журнал и роли.
   ============================================================ */
(function () {
  'use strict';

  const S = window.Store;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  let state = S.load();
  let view = 'board';
  let calDate = S.dayShift(1);
  let search = '';
  let sourceFilter = 'all';
  let logQuery = '';
  let logAction = 'all';
  let bellOpen = false;
  let dragId = null;
  let lastDragEnd = 0;

  const main = $('#main');
  const nav = $('#nav');
  const modalRoot = $('#modal-root');
  const toastRoot = $('#toast-root');
  const roleSelect = $('#role-select');
  const createBtn = $('#btn-create');
  const searchWrap = $('#search-wrap');
  const searchInput = $('#search');
  const bellPanel = $('#bell-panel');
  const bellCount = $('#bell-count');
  const bellBtn = $('#btn-bell');

  /* ------------------------------------------------------------
     Иконки
     ------------------------------------------------------------ */
  const ICONS = {
    board: '<rect x="3" y="4" width="4.6" height="16" rx="1.4" stroke="currentColor" stroke-width="1.7"/><rect x="9.7" y="4" width="4.6" height="11" rx="1.4" stroke="currentColor" stroke-width="1.7"/><rect x="16.4" y="4" width="4.6" height="14" rx="1.4" stroke="currentColor" stroke-width="1.7"/>',
    calendar: '<rect x="3.5" y="5.5" width="17" height="15" rx="2.5" stroke="currentColor" stroke-width="1.7"/><path d="M3.5 10h17M8 3.5v4M16 3.5v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M8 14h2.2M14 14h2.2M8 17.3h2.2M14 17.3h2.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    receipt: '<path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4v-17Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 8h6M9 11.5h6M9 15h3.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    chart: '<path d="M4 20V4M4 20h16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><rect x="7" y="12" width="3" height="5" rx="1" fill="currentColor"/><rect x="12" y="9" width="3" height="8" rx="1" fill="currentColor"/><rect x="17" y="6" width="3" height="11" rx="1" fill="currentColor"/>',
    history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5V9H9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 8v4.4l3 1.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    bell: '<path d="M6.5 10a5.5 5.5 0 1 1 11 0c0 4 1.5 5.5 1.5 5.5H5S6.5 14 6.5 10Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 19a2.2 2.2 0 0 0 4 0" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    search: '<circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="1.7"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    phone: '<path d="M7.2 3.8 9 8.2l-2 1.8c.9 2.4 2.8 4.3 5.2 5.2l1.8-2 4.4 1.8v3.1a1.7 1.7 0 0 1-1.9 1.7C9.1 18.9 5.1 14.9 4.3 7.4a1.7 1.7 0 0 1 1.7-1.9h1.2Z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>',
    pin: '<path d="M12 21s6.5-5.4 6.5-10.4a6.5 6.5 0 1 0-13 0C5.5 15.6 12 21 12 21Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="12" cy="10.5" r="2.4" stroke="currentColor" stroke-width="1.7"/>',
    clock: '<circle cx="12" cy="12" r="8.3" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.5V12l3.2 1.9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    message: '<path d="M4 5.5h16v11H9l-5 4v-15Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 9.5h8M8 12.5h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    user: '<circle cx="12" cy="8" r="3.4" stroke="currentColor" stroke-width="1.7"/><path d="M5 20c.6-3.4 3.4-5.4 7-5.4s6.4 2 7 5.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    team: '<circle cx="9" cy="8.5" r="3" stroke="currentColor" stroke-width="1.7"/><path d="M3.4 19c.5-2.8 2.7-4.5 5.6-4.5s5.1 1.7 5.6 4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M16 5.7a3 3 0 0 1 0 5.7M17.5 14.9c2 .5 3.4 2 3.8 4.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    arrowRight: '<path d="M4 12h15m0 0-5.5-5.5M19 12l-5.5 5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    check: '<path d="m5 12.5 4.2 4.2L19 6.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    checkCircle: '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.7"/><path d="m8.4 12.2 2.4 2.4 4.9-5.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    alert: '<path d="M12 3.8 21 20H3L12 3.8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 9v5M12 17.2v.1" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
    download: '<path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    upload: '<path d="M12 16V5m0 0 4 4m-4-4L8 9M5 20h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.5 12A6.5 6.5 0 0 0 7 7.2L4 12m2 0a6.5 6.5 0 0 0 11.5 4.8L20 12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    x: '<path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
    file: '<path d="M6 3.5h7l5 5v12H6v-17Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M13 3.5v5h5M9 13h6M9 16.5h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    wallet: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6.5A2.5 2.5 0 0 1 4 17.5v-11Z" stroke="currentColor" stroke-width="1.7"/><path d="M4 8h16M15 12.5h5v4h-5a2 2 0 0 1 0-4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
    send: '<path d="m21 3-7.5 18-3.2-7.3L3 10.5 21 3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m10.3 13.7 4.2-4.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    ruler: '<path d="m4 16 12-12 4 4L8 20l-4-4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m9.5 10.5 2 2M12.5 7.5l2 2M6.5 13.5l2 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    door: '<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M4 21h16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="14.5" cy="12" r="1" fill="currentColor"/>',
    shield: '<path d="M12 3 19 6v6c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6l7-3Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m9 12 2 2 4-4.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    info: '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.7"/><path d="M12 11v5M12 7.7v.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    chevronLeft: '<path d="m14.5 6-6 6 6 6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    chevronRight: '<path d="m9.5 6 6 6-6 6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    trash: '<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13M10 11v5M14 11v5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    tg: '<path d="m21 4-3 16-6-4.8L8.5 19 7 14.5 3 13 21 4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m7 14.5 10.5-7.2L10 15.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
  };

  function ico(name, cls) {
    const body = ICONS[name] || ICONS.info;
    return `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${body}</svg>`;
  }

  /* ------------------------------------------------------------
     Утилиты
     ------------------------------------------------------------ */
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }
  const pad = n => String(n).padStart(2, '0');
  function minutesSince(iso) {
    if (!iso) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  }
  function timeShort(min) {
    if (min < 1) return 'только что';
    if (min < 60) return min + ' мин';
    if (min < 1440) return Math.floor(min / 60) + ' ч';
    return Math.floor(min / 1440) + ' дн';
  }
  function timeAgo(iso) {
    if (!iso) return '—';
    const m = minutesSince(iso);
    if (m < 1) return 'только что';
    if (m < 60) return m + ' мин назад';
    if (m < 1440) return Math.floor(m / 60) + ' ч назад';
    return Math.floor(m / 1440) + ' дн назад';
  }
  function fmtDT(value) {
    if (!value) return '—';
    const d = new Date(value);
    if (isNaN(d)) return esc(value);
    return d.toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false
    });
  }
  function fmtDate(value) {
    if (!value) return '—';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const p = value.split('-');
      return p[2] + '.' + p[1] + '.' + p[0];
    }
    const d = new Date(value);
    return isNaN(d) ? esc(value) : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  function dateHuman(value) {
    if (!value) return '—';
    const d = new Date(value + 'T12:00:00');
    if (isNaN(d)) return fmtDate(value);
    const s = d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', weekday: 'short' });
    return s.replace(',', ',');
  }
  function money(value) {
    if (value === null || value === undefined || value === '') return '—';
    return Number(value).toLocaleString('ru-RU') + ' ₽';
  }
  function plural(n, one, few, many) {
    const n10 = Math.abs(n) % 10;
    const n100 = Math.abs(n) % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
    return many;
  }
  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  }
  function colorFor(name) {
    const known = [].concat(S.ROLES, S.MANAGERS, S.MEASURERS).find(p => p.name === name);
    if (known) return known.color;
    let hash = 0;
    String(name || '').split('').forEach(ch => { hash = (hash * 31 + ch.charCodeAt(0)) >>> 0; });
    return 'hsl(' + (hash % 360) + ' 52% 48%)';
  }
  function avatar(name, extra) {
    return `<span class="avatar ${extra || ''}" style="background:${colorFor(name)}" title="${esc(name)}">${esc(initials(name))}</span>`;
  }
  function sourceChip(id) {
    const src = S.source(id);
    return `<span class="chip source-chip" style="background:${src.soft};color:${src.color}">${esc(src.title)}</span>`;
  }
  function statusPill(id, size) {
    const st = S.STATUSES[S.statusIndex(id)] || S.STATUSES[0];
    return `<span class="status-pill" style="background:${st.soft};color:${st.color};${size ? 'height:20px;font-size:10px;' : ''}"><span class="dot" style="background:${st.color}"></span>${esc(st.title)}</span>`;
  }
  function shortBrigade(brigade) {
    return String(brigade || '').replace('Бригада ', '');
  }
  function slotStart(slot) {
    if (!slot) return 0;
    const hm = slot.window.split('–')[0].trim();
    const d = new Date(slot.date + 'T' + hm + ':00');
    return isNaN(d) ? 0 : d.getTime();
  }
  function slotLabel(slot) {
    if (!slot) return 'не назначен';
    return dateHuman(slot.date) + ' · ' + slot.window;
  }
  function dateShort(value) {
    const p = String(value || '').split('-');
    return p.length === 3 ? p[2] + '.' + p[1] : String(value || '');
  }
  function dayWord(value) {
    if (!value) return '—';
    if (value === S.dayShift(0)) return 'сегодня';
    if (value === S.dayShift(1)) return 'завтра';
    if (value === S.dayShift(-1)) return 'вчера';
    return dateShort(value);
  }
  function slotShort(slot) {
    if (!slot) return 'не назначен';
    return dayWord(slot.date) + ', ' + slot.window;
  }
  function shiftIso(dateIso, n) {
    const d = new Date(dateIso + 'T12:00:00');
    if (isNaN(d)) return dateIso;
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function role() {
    return S.ROLES.find(r => r.id === state.roleId) || S.ROLES[0];
  }
  function allowedViews() {
    return S.ROLE_VIEWS[role().role] || ['board'];
  }
  function isManager() { return role().role === 'manager'; }
  function isMeasurer() { return role().role === 'measurer'; }
  function isAccountant() { return role().role === 'accountant'; }
  function isDirector() { return role().role === 'director'; }
  function actor() {
    return role().name + ' (' + (S.ACTOR_LABEL[role().role] || role().role) + ')';
  }
  function nowIso() { return new Date().toISOString(); }
  function overdueRequests() {
    return state.requests.filter(r => r.status === 'new' && minutesSince(r.createdAt) >= 15);
  }
  function requestById(id) { return state.requests.find(r => r.id === id); }
  function logRequest(req, action, from, to, note) {
    S.addLog(state, { request: req, actor: actor(), action, from, to, note });
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  function todayIso() { return S.dayShift(0); }
  function fileStamp() { return S.dayShift(0); }

  /* ------------------------------------------------------------
     Уведомления
     ------------------------------------------------------------ */
  function getAlerts() {
    const alerts = [];
    state.requests.forEach(r => {
      if (r.status === 'new') {
        const m = minutesSince(r.createdAt);
        if (m >= 15) {
          alerts.push({
            severity: 'danger',
            title: 'Просрочен перезвон · ' + m + ' мин',
            text: r.num + ' · ' + r.client + ' — эскалация руководителю',
            requestId: r.id
          });
        }
      }
      if (r.status === 'installing' && r.brigade && !r.brigadeConfirmed) {
        const left = 30 - minutesSince(r.brigadeAssignedAt);
        if (left <= 0) {
          alerts.push({
            severity: 'danger',
            title: 'Бригада не подтвердила задание',
            text: r.num + ' · ' + r.brigade + ' — эскалация менеджеру',
            requestId: r.id
          });
        } else {
          alerts.push({
            severity: 'warn',
            title: 'Ожидает подтверждения бригады · ' + left + ' мин',
            text: r.num + ' · ' + r.client + ' · окно ' + (r.installSlot ? r.installSlot.window : ''),
            requestId: r.id
          });
        }
      }
      if (r.slot && r.status === 'measure_scheduled') {
        const diff = slotStart(r.slot) - Date.now();
        if (diff > 0 && diff <= 30 * 60000) {
          alerts.push({
            severity: 'info',
            title: 'Замер через ' + Math.ceil(diff / 60000) + ' мин',
            text: r.num + ' · ' + r.client + ' · ' + r.slot.measurer + ' · ' + r.address + ' · ' + r.phone,
            requestId: r.id
          });
        }
      }
    });
    const order = { danger: 0, warn: 1, info: 2 };
    alerts.sort((a, b) => order[a.severity] - order[b.severity]);
    if (isDirector()) return alerts.filter(a => a.severity === 'danger' && a.title.indexOf('Просрочен') === 0);
    if (isMeasurer()) {
      return alerts.filter(a => {
        if (a.severity !== 'info') return false;
        const r = requestById(a.requestId);
        return r && r.slot && r.slot.measurer === role().name;
      });
    }
    if (isAccountant()) return [];
    return alerts;
  }
  function renderBell() {
    const alerts = getAlerts();
    const important = alerts.filter(a => a.severity !== 'info').length;
    if (bellCount) {
      bellCount.hidden = important === 0;
      bellCount.textContent = important > 9 ? '9+' : String(important);
    }
    if (bellBtn) bellBtn.setAttribute('aria-label', important ? 'Уведомления: важных ' + important : 'Уведомления');
    if (!bellPanel) return;
    bellPanel.hidden = !bellOpen;
    if (!bellOpen) return;
    const colors = { danger: '#ef4444', warn: '#f59e0b', info: '#3b82f6' };
    bellPanel.innerHTML = `
      <div class="bell-head"><b>Уведомления</b><span>${alerts.length ? alerts.length + ' событий' : 'нет событий'}</span></div>
      <div class="bell-list">
        ${alerts.length ? alerts.map(a => `
          <button class="bell-item" type="button" data-request="${a.requestId}">
            <span class="bell-dot" style="background:${colors[a.severity]}"></span>
            <span><b>${esc(a.title)}</b><span>${esc(a.text)}</span></span>
          </button>`).join('') : '<div class="bell-empty">Пока тихо. Просрочек и неподтверждённых заданий нет.</div>'}
      </div>`;
  }

  /* ------------------------------------------------------------
     Навигация и верхняя панель
     ------------------------------------------------------------ */
  const VIEW_META = {
    board: { title: 'Доска заявок', sub: 'Все заявки компании по установке дверей · канбан по статусам', icon: 'board' },
    calendar: { title: 'Календарь замеров', sub: 'Фиксированные окна: 09:00–11:00, 11:00–13:00, 14:00–16:00, 16:00–18:00', icon: 'calendar' },
    registry: { title: 'Реестр для бухгалтера', sub: 'Заявки со статусом «договор» и «оплачено» · Excel по понедельникам', icon: 'receipt' },
    summary: { title: 'Сводка руководителю', sub: 'Шесть показателей за последние 24 часа · ежедневно в 21:00', icon: 'chart' },
    log: { title: 'Журнал изменений', sub: 'Кто, когда и что изменил · без журнала система не принимается', icon: 'history' }
  };
  function navCount(v) {
    if (v === 'board') return state.requests.length;
    if (v === 'calendar') return state.requests.filter(r => r.status === 'measure_scheduled' && r.slot && r.slot.date >= todayIso()).length;
    if (v === 'registry') return state.requests.filter(r => r.status === 'contract' || r.status === 'paid').length;
    if (v === 'summary') return overdueRequests().length;
    return 0;
  }
  function renderSidebar() {
    const allowed = allowedViews();
    nav.innerHTML = allowed.map(v => {
      const meta = VIEW_META[v];
      const count = navCount(v);
      return `<button class="nav-item ${view === v ? 'active' : ''}" type="button" data-view="${v}">
        <span class="nav-ico">${ico(meta.icon)}</span>
        <span class="nav-label">${esc(meta.title)}</span>
        ${v === 'summary' && count ? `<span class="nav-badge" style="background:rgba(239,68,68,.22);color:#fecaca">${count}</span>` : count ? `<span class="nav-badge">${count}</span>` : ''}
      </button>`;
    }).join('');
    const me = role();
    $('#role-card').innerHTML = `${avatar(me.name)}<div><div class="role-card-name">${esc(me.name)}</div><div class="role-card-sub">${esc(me.title)} · ${esc(me.tg)}</div></div>`;
  }
  function renderTopbar() {
    const meta = VIEW_META[view] || VIEW_META.board;
    $('#page-title').textContent = meta.title;
    $('#page-subtitle').textContent = meta.sub;
    searchWrap.hidden = view !== 'board';
    createBtn.hidden = !isManager();
    createBtn.disabled = !isManager();
    roleSelect.innerHTML = S.ROLES.map(r => `<option value="${esc(r.id)}">${esc(r.title)} · ${esc(r.name)}</option>`).join('');
    roleSelect.value = state.roleId;
    roleSelect.setAttribute('aria-label', 'Роль пользователя: ' + roleSelect.options[roleSelect.selectedIndex].textContent);
    $('#role-dot').style.background = role().color;
    const bellWrap = document.querySelector('.bell-wrap');
    if (bellWrap) bellWrap.hidden = isAccountant();
  }
  function showToast(kind, title, text, ms) {
    const icons = { ok: 'checkCircle', info: 'info', warn: 'alert', err: 'alert' };
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'info');
    el.innerHTML = `<span class="t-ico">${ico(icons[kind] || 'info')}</span><span><span class="t-title">${esc(title)}</span><span class="t-text">${esc(text || '')}</span></span>`;
    toastRoot.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 220);
    }, ms || 4600);
  }
  function renderMain(preserveScroll) {
    const boardScroll = $('.kanban') ? $('.kanban').scrollLeft : 0;
    const scroll = main.scrollTop;
    if (view === 'board') renderBoard();
    else if (view === 'calendar') renderCalendar();
    else if (view === 'registry') renderRegistry();
    else if (view === 'summary') renderSummary();
    else if (view === 'log') renderLog();
    if (preserveScroll) {
      main.scrollTop = scroll;
      const k = $('.kanban');
      if (k) k.scrollLeft = boardScroll;
    }
  }
  function renderAll(preserveScroll) {
    renderSidebar();
    renderTopbar();
    renderMain(preserveScroll);
    renderBell();
  }

  /* ------------------------------------------------------------
     Доска
     ------------------------------------------------------------ */
  function filteredRequests() {
    let list = state.requests;
    if (sourceFilter !== 'all') list = list.filter(r => r.source === sourceFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(r => {
        const hay = [
          r.num, r.client, r.phone, r.address, r.comment, r.manager,
          S.source(r.source).title, S.statusTitle(r.status), r.brigade || '',
          r.contract ? r.contract.number : ''
        ].join(' ').toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }
    return list;
  }
  function timerChip(r) {
    if (r.status === 'paid') return `<span class="timer-chip green">${ico('check')}оплачено</span>`;
    if (r.status === 'installing' && r.brigade && !brigadeVerified(r)) {
      const left = 30 - minutesSince(r.brigadeAssignedAt);
      if (left <= 0) return `<span class="timer-chip red">${ico('alert')}эскалация</span>`;
      return `<span class="timer-chip amber">${ico('clock')}${left} мин</span>`;
    }
    if (r.status === 'new') {
      const m = minutesSince(r.createdAt);
      if (m >= 15) return `<span class="timer-chip red">${ico('alert')}${m} мин</span>`;
      return `<span class="timer-chip grey">${ico('clock')}${m} мин</span>`;
    }
    if (r.status === 'measure_scheduled' && r.slot && !r.slotConfirmed) {
      return `<span class="timer-chip amber">${ico('clock')}слот?</span>`;
    }
    return `<span class="timer-chip grey">${timeShort(minutesSince(r.createdAt))}</span>`;
  }
  function brigadeVerified(r) { return !!r.brigadeConfirmed; }
  function assigneeChip(r) {
    if (r.brigade) {
      return `<span class="mini-chip" title="${esc(r.brigade)}">${ico('team')}<span>${esc(shortBrigade(r.brigade))}</span></span>`;
    }
    if (r.slot) {
      return `<span class="mini-chip" title="Замерщик · ${esc(r.slot.measurer)}">${ico('ruler')}<span>${esc(r.slot.measurer)}</span></span>`;
    }
    return `${avatar(r.manager, 'sm')}<span style="font-size:10px;color:var(--muted)">${esc(r.manager)}</span>`;
  }
  function cardHTML(r) {
    const overdue = r.status === 'new' && minutesSince(r.createdAt) >= 15;
    const comments = (r.comments || []).length;
    return `<article class="card ${overdue ? 'card-overdue' : ''}" draggable="${isManager() ? 'true' : 'false'}" data-id="${r.id}" tabindex="0" role="button" aria-label="Заявка ${esc(r.num)}, ${esc(r.client)}">
      <div class="card-top">
        <span class="num-badge">${esc(r.num)}</span>
        ${sourceChip(r.source)}
        ${timerChip(r)}
      </div>
      <div class="card-client">${esc(r.client)}</div>
      <div class="card-line">${ico('pin')}<span>${esc(r.address || 'Адрес не указан')}</span></div>
      <div class="card-line">${ico(r.type === 'measure' ? 'ruler' : 'door')}<span>${r.type === 'measure' ? 'Замер' : 'Установка'} · ${esc(r.phone || 'телефон не указан')}</span></div>
      ${r.slot ? `<div class="card-slot" title="Замер · ${esc(slotLabel(r.slot))}"><span class="cs-ico">${ico('ruler')}</span><span class="cs-label">Замер</span><b>${esc(slotShort(r.slot))}</b></div>` : ''}
      ${r.installSlot ? `<div class="card-slot install" title="Установка · ${esc(slotLabel(r.installSlot))}"><span class="cs-ico">${ico('team')}</span><span class="cs-label">Установка</span><b>${esc(slotShort(r.installSlot))}</b></div>` : ''}
      <div class="card-foot">
        ${assigneeChip(r)}
        ${comments ? `<span class="card-comment-ico">${ico('message')}${comments}</span>` : ''}
        ${r.contract ? `<span class="card-amount">${money(r.contract.amount)}</span>` : ''}
      </div>
    </article>`;
  }
  function renderBoard() {
    const list = filteredRequests();
    const overdue = overdueRequests();
    const tomorrow = state.requests.filter(r => r.slot && r.slot.date === S.dayShift(1));
    const contracts = state.requests.filter(r => r.contract);
    const contractSum = contracts.reduce((sum, r) => sum + (Number(r.contract.amount) || 0), 0);
    const newCount = state.requests.filter(r => r.status === 'new').length;
    let html = '<div class="view board-view">';

    if (overdue.length) {
      html += `<div class="alert-banner">${ico('alert')}
        <div><b>Просрочен перезвон: ${overdue.length}</b> — ${overdue.slice(0, 3).map(r => `${esc(r.num)} (${minutesSince(r.createdAt)} мин)`).join(', ')}. Эскалация отправлена руководителю.</div>
        <button class="alert-link" type="button" data-open="${overdue[0].id}">Открыть ${esc(overdue[0].num)}</button>
      </div>`;
    }

    html += `<div class="stats-row">
      <div class="stat-card">
        <span class="stat-ico" style="background:#eff6ff;color:#2563eb">${ico('plus')}</span>
        <div><div class="stat-label">Новые заявки</div><div class="stat-value">${newCount}</div><div class="stat-sub">ждут первого звонка</div></div>
      </div>
      <div class="stat-card ${overdue.length ? 'danger' : ''}">
        <span class="stat-ico" style="background:${overdue.length ? '#fef2f2' : '#f8fafc'};color:${overdue.length ? '#dc2626' : '#64748b'}">${ico('clock')}</span>
        <div><div class="stat-label">Просрочен перезвон</div><div class="stat-value">${overdue.length}</div><div class="stat-sub">${overdue.length ? 'эскалация руководителю' : 'все в пределах 15 минут'}</div></div>
      </div>
      <div class="stat-card">
        <span class="stat-ico" style="background:#f5f3ff;color:#7c3aed">${ico('calendar')}</span>
        <div><div class="stat-label">Замеры завтра</div><div class="stat-value">${tomorrow.length}</div><div class="stat-sub">фиксированные окна замерщиков</div></div>
      </div>
      <div class="stat-card accent">
        <span class="stat-ico" style="background:#ecfdf5;color:#059669">${ico('wallet')}</span>
        <div><div class="stat-label">Договоры</div><div class="stat-value">${contracts.length}</div><div class="stat-sub">${money(contractSum)} с НДС</div></div>
      </div>
    </div>`;

    html += `<div class="board-toolbar">
      <span class="tb-title">Заявок: <b>${state.requests.length}</b> · показано <b>${list.length}</b></span>
      <span class="tb-spacer"></span>
      <span class="chip" style="background:#fff;border:1px solid var(--line);color:var(--muted)">${ico('info')} Перетащите карточку — статус изменится</span>
      <select class="select-sm" id="filter-source" aria-label="Фильтр по источнику">
        <option value="all">Все источники</option>
        ${Object.values(S.SOURCES).map(src => `<option value="${src.id}" ${sourceFilter === src.id ? 'selected' : ''}>${esc(src.title)}</option>`).join('')}
      </select>
    </div>`;

    if (!list.length) {
      html += `<div class="empty-view board-empty">
        <b>Ничего не найдено</b>
        <span>По запросу «${esc(search)}»${sourceFilter !== 'all' ? ' и источнику «' + esc(S.source(sourceFilter).title) + '»' : ''} заявок нет. Измените поиск или сбросьте фильтры.</span>
        <button class="btn btn-sm" type="button" data-act="clear-filters">${ico('refresh')} Сбросить поиск и фильтр</button>
      </div>`;
    } else {
      html += '<div class="kanban">';
      S.STATUSES.forEach(st => {
        const cards = list.filter(r => r.status === st.id).sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        const sum = cards.reduce((acc, r) => acc + (r.contract ? Number(r.contract.amount) || 0 : 0), 0);
        html += `<section class="column" data-status="${st.id}" style="--col-color:${st.color}">
          <div class="column-head">
            <div class="col-title-row"><span class="col-dot"></span><span class="col-title">${esc(st.title)}</span><span class="col-count">${cards.length}</span></div>
            <div class="col-sum">${sum ? money(sum) + ' · ' : ''}${esc(st.note)}</div>
          </div>
          <div class="column-body">
            ${cards.map(cardHTML).join('') || '<div class="col-empty">Перетащите сюда заявку<br>или создайте новую</div>'}
          </div>
        </section>`;
      });
      html += '</div>';
    }
    html += '</div>';
    main.innerHTML = html;
  }

  /* ------------------------------------------------------------
     Календарь замеров
     ------------------------------------------------------------ */
  function slotFor(date, window, measurer) {
    return state.requests.find(r => r.slot && r.slot.date === date && r.slot.window === window && r.slot.measurer === measurer);
  }
  function renderCalendar() {
    const date = calDate || S.dayShift(1);
    const dayRequests = state.requests.filter(r => r.slot && r.slot.date === date);
    const confirmed = dayRequests.filter(r => r.slotConfirmed).length;
    const waiting = state.requests.filter(r => r.status === 'called');

    let cells = '';
    S.WINDOWS.forEach(w => {
      const rowBusy = S.MEASURERS.filter(m => slotFor(date, w, m.name)).length;
      cells += `<div class="cal-window">${esc(w)}<small>${rowBusy} из 2 занято</small></div>`;
      S.MEASURERS.forEach(m => {
        const r = slotFor(date, w, m.name);
        if (r) {
          cells += `<button class="cal-cell busy" type="button" data-open="${r.id}">
            <span class="cal-client">${esc(r.client)}</span>
            <span class="cal-sub"><span class="num-badge">${esc(r.num)}</span> · ${statusPill(r.status, true)}</span>
            <span class="cal-badge ${r.slotConfirmed ? 'ok' : 'wait'}">${r.slotConfirmed ? 'Подтверждён' : 'Ожидает подтверждения'}</span>
          </button>`;
        } else {
          cells += `<button class="cal-cell free ${isManager() ? 'can-add' : ''}" type="button"
            ${isManager() ? `data-free-date="${date}" data-free-window="${esc(w)}" data-free-measurer="${esc(m.name)}"` : 'disabled'}>
            <span>${isManager() ? '+ Назначить замер' : 'Свободно'}</span>
            ${isManager() ? '<span class="plus">＋</span>' : ''}
          </button>`;
        }
      });
    });

    main.innerHTML = `<div class="view">
      <div class="view-head">
        <div class="date-nav">
          <button class="btn btn-sm" type="button" data-cal="prev" aria-label="Предыдущий день">${ico('chevronLeft')}</button>
          <input type="date" id="cal-date" value="${date}" aria-label="Дата календаря">
          <button class="btn btn-sm" type="button" data-cal="next" aria-label="Следующий день">${ico('chevronRight')}</button>
          <button class="btn btn-sm" type="button" data-cal="today">Сегодня</button>
          <button class="btn btn-sm" type="button" data-cal="tomorrow">Завтра</button>
        </div>
        <div class="spacer"></div>
        <span class="chip" style="background:#eff6ff;color:#1d4ed8">${ico('calendar')} ${dateHuman(date)}</span>
        <span class="chip" style="background:#ecfdf5;color:#047857">${dayRequests.length} из 8 окон занято</span>
        <span class="chip" style="background:#fffbeb;color:#b45309">${confirmed} подтверждено</span>
      </div>

      <div class="calendar-shell">
        <div class="cal-grid">
          <div class="cal-corner">Окно замера</div>
          ${S.MEASURERS.map(m => {
            const own = dayRequests.filter(r => r.slot.measurer === m.name).length;
            return `<div class="cal-msr">${avatar(m.name)}<div><div class="name">${esc(m.name)}</div><div class="tg">${esc(m.tg)} · замерщик</div></div><span class="measure-total">${own} ${plural(own, 'замер', 'замера', 'замеров')}</span></div>`;
          }).join('')}
          ${cells}
        </div>
      </div>

      ${isManager() ? `<div class="awaiting-panel">
        <div class="awaiting-head"><h2>Ожидают назначения замера</h2><span class="chip">${waiting.length}</span><span class="muted" style="font-size:11px;color:var(--muted)">Статус «Позвонили» — выберите окно</span></div>
        <div class="awaiting-list">
          ${waiting.length ? waiting.map(r => `<div class="awaiting-item">
            <div><div class="a-client">${esc(r.client)}</div><div class="a-sub">${esc(r.num)} · ${esc(S.source(r.source).title)} · ${esc(r.type === 'measure' ? 'Замер' : 'Установка')}</div></div>
            <button class="btn btn-sm btn-blue" type="button" data-assign="${r.id}">Назначить</button>
          </div>`).join('') : '<div style="font-size:11.5px;color:var(--muted)">Нет заявок, ожидающих назначения замера. Все «позвонили» уже стоят в окнах.</div>'}
        </div>
      </div>` : ''}

      <div class="cal-note">${ico('info')} 4 фиксированных окна × 2 замерщика = 8 строк. Замерщик видит чужие слоты и кто занял окно; переносить замер может только менеджер.</div>
      <div class="cal-note">${ico('send')} Замерщику приходит напоминание в Telegram за 30 минут до слота: адрес и телефон клиента.</div>
    </div>`;
  }

  /* ------------------------------------------------------------
     Реестр для бухгалтера
     ------------------------------------------------------------ */
  function registryRows() {
    return state.requests
      .filter(r => r.contract || r.status === 'contract' || r.status === 'paid')
      .sort((a, b) => {
        const ad = a.contract ? a.contract.date : a.createdAt;
        const bd = b.contract ? b.contract.date : b.createdAt;
        return new Date(bd) - new Date(ad);
      });
  }
  function registryData() {
    return registryRows().map(r => ({
      id: r.id,
      num: r.num,
      date: r.contract ? fmtDate(r.contract.date) : fmtDate(r.createdAt),
      source: S.source(r.source).title,
      client: r.client,
      address: r.address,
      type: r.type === 'measure' ? 'Замер' : 'Установка',
      statusId: r.status,
      status: S.statusTitle(r.status),
      brigade: r.brigade || '—',
      contractNumber: r.contract ? r.contract.number : '—',
      amount: r.contract ? Number(r.contract.amount) || 0 : 0,
      payment: r.paidAt ? 'Оплачено ' + fmtDate(r.paidAt) : 'Ожидает счёт',
      paid: !!r.paidAt
    }));
  }
  function renderRegistry() {
    const rows = registryData();
    const sum = rows.reduce((acc, r) => acc + r.amount, 0);
    const paidSum = rows.filter(r => r.paid).reduce((acc, r) => acc + r.amount, 0);
    const awaitSum = sum - paidSum;

    main.innerHTML = `<div class="view">
      <div class="reg-summary">
        <div class="metric"><div class="m-label">Договоров</div><div class="m-value">${rows.length}</div><div class="m-sub">включая незакрытые</div></div>
        <div class="metric blue"><div class="m-label">Сумма с НДС</div><div class="m-value">${money(sum)}</div><div class="m-sub">одна колонка, без выделения налога</div></div>
        <div class="metric green"><div class="m-label">Оплачено</div><div class="m-value">${money(paidSum)}</div><div class="m-sub">${rows.filter(r => r.paid).length} ${plural(rows.filter(r => r.paid).length, 'заявка', 'заявки', 'заявок')}</div></div>
        <div class="metric"><div class="m-label">Ожидает оплату</div><div class="m-value">${money(awaitSum)}</div><div class="m-sub">${rows.filter(r => !r.paid).length} ${plural(rows.filter(r => !r.paid).length, 'заявка', 'заявки', 'заявок')}</div></div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <div><h2>Реестр бухгалтеру</h2><p>Только заявки со статусом ≥ «договор» · XLSX · колонки по п. 6.1 ТЗ</p></div>
          <div class="panel-actions">
            <button class="btn btn-sm" type="button" data-export="csv">${ico('download')} CSV</button>
            <button class="btn btn-sm" type="button" data-export="xlsx">${ico('download')} Скачать .xlsx</button>
            <button class="btn btn-sm btn-dark" type="button" data-act="send-registry">${ico('send')} Отправить бухгалтеру</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data">
            <thead><tr>
              <th>№</th><th>Дата</th><th>Источник</th><th>Клиент</th><th>Адрес</th><th>Тип</th>
              <th>Статус</th><th>Бригада</th><th>№ договора</th><th class="right">Сумма с НДС</th><th>Счёт (оплата)</th><th></th>
            </tr></thead>
            <tbody>
              ${rows.length ? rows.map(r => `<tr>
                <td class="num">${esc(r.num)}</td>
                <td>${esc(r.date)}</td>
                <td>${esc(r.source)}</td>
                <td class="strong">${esc(r.client)}</td>
                <td class="muted-cell" title="${esc(r.address)}">${esc(r.address)}</td>
                <td>${esc(r.type)}</td>
                <td>${statusPill(r.statusId, true)}</td>
                <td class="muted-cell">${esc(r.brigade)}</td>
                <td class="num">${esc(r.contractNumber)}</td>
                <td class="right strong">${money(r.amount)}</td>
                <td><span class="pay-state ${r.paid ? 'paid' : 'wait'}"><span class="dot-sm"></span>${esc(r.payment)}</span></td>
                <td><button class="btn btn-sm ${(!r.paid && isAccountant()) ? 'btn-green' : 'btn-ghost'}" type="button" ${(!r.paid && isAccountant()) ? `data-pay="${r.id}"` : `data-open="${r.id}"`}>${(!r.paid && isAccountant()) ? 'Оплатить' : 'Открыть'}</button></td>
              </tr>`).join('') : '<tr><td colspan="12" style="text-align:center;color:var(--muted);padding:26px">Пока нет договоров. Переведите заявку в статус «Договор».</td></tr>'}
            </tbody>
          </table>
        </div>
        <div class="registry-total">
          <span>Итого: <b>${rows.length}</b> договоров</span>
          <span>Сумма с НДС: <b>${money(sum)}</b></span>
          <span>Оплачено: <b style="color:var(--green)">${money(paidSum)}</b></span>
          <span class="spacer"></span>
          <span style="color:var(--muted)">${isAccountant() ? 'Оплату вносит бухгалтер вручную' : 'Оплату фиксирует бухгалтер'}</span>
        </div>
      </div>

      <div class="report-note">${ico('info')}
        <div>По ТЗ реестр формируется systemd-таймером <code>monday-report</code> каждый понедельник в 09:00, сохраняется на сервере и уходит бухгалтеру в Telegram. В MVP файл формируется по кнопке; колонка «Сумма с НДС» — одна, налог внутри системы не выделяется.</div>
      </div>
    </div>`;
  }

  /* ------------------------------------------------------------
     Сводка руководителю
     ------------------------------------------------------------ */
  function summaryData() {
    const to = Date.now();
    const from = to - 24 * 3600 * 1000;
    const inWindow = iso => {
      if (!iso) return false;
      const t = new Date(iso).getTime();
      return t >= from && t <= to;
    };
    const payments = state.requests.filter(r => inWindow(r.paidAt));
    return {
      from: new Date(from).toISOString(),
      to: new Date(to).toISOString(),
      created: state.requests.filter(r => inWindow(r.createdAt)),
      measured: state.requests.filter(r => inWindow(r.measuredAt)),
      installed: state.requests.filter(r => inWindow(r.installedAt || (r.contract && r.contractCreatedAt))),
      contracts: state.requests.filter(r => inWindow(r.contractCreatedAt)),
      payments,
      paidSum: payments.reduce((sum, r) => sum + (Number(r.contract && r.contract.amount) || 0), 0),
      overdue: overdueRequests()
    };
  }
  function summaryMessage(d) {
    const overdueLine = d.overdue.length
      ? '\n\n⚠ Просрочен перезвон: ' + d.overdue.length + ' (' + d.overdue.map(r => r.num + ', ' + minutesSince(r.createdAt) + ' мин').join('; ') + ')'
      : '';
    return `Сводка за 24 часа\n${fmtDT(d.from)} — ${fmtDT(d.to)}\n\nЗаявки: ${d.created.length}\nЗамеры сделаны: ${d.measured.length}\nУстановки проведены: ${d.installed.length}\nДоговоры: ${d.contracts.length}\nОплаты: ${d.payments.length}\nСумма оплаты: ${money(d.paidSum)}${overdueLine}`;
  }
  function renderSummary() {
    const d = summaryData();
    const msg = summaryMessage(d);
    main.innerHTML = `<div class="view">
      <div class="summary-grid">
        <div class="metric" style="--m-soft:#dbeafe"><div class="m-label">Заявки</div><div class="m-value">${d.created.length}</div><div class="m-sub">все созданные за 24 часа</div></div>
        <div class="metric" style="--m-soft:#ede9fe"><div class="m-label">Замеры сделаны</div><div class="m-value">${d.measured.length}</div><div class="m-sub">не назначенные, а выполненные</div></div>
        <div class="metric" style="--m-soft:#dcfce7"><div class="m-label">Установка проведена</div><div class="m-value">${d.installed.length}</div><div class="m-sub">монтажи, после которых оформлен договор</div></div>
        <div class="metric" style="--m-soft:#e0f2fe"><div class="m-label">Договоры</div><div class="m-value">${d.contracts.length}</div><div class="m-sub">перешли в «договор» за окно</div></div>
        <div class="metric green" style="--m-soft:#d1fae5"><div class="m-label">Оплаты</div><div class="m-value">${d.payments.length}</div><div class="m-sub">переведены в «оплачено»</div></div>
        <div class="metric" style="--m-soft:#fef3c7"><div class="m-label">Сумма оплаты</div><div class="m-value money">${money(d.paidSum)}</div><div class="m-sub">по реестру бухгалтера за окно</div></div>
      </div>

      <div class="summary-layout">
        <div class="summary-card">
          <div class="panel-head"><div><h2>Сообщение владельцу</h2><p>Одно сообщение в Telegram, без файла и интерфейса · ежедневно в 21:00</p></div></div>
          <div class="summary-body">
            <div class="summary-window">${ico('clock')} Окно: <b>${fmtDT(d.from)}</b> — <b>${fmtDT(d.to)}</b> · последние 24 часа, не «с 00:00»</div>
            <div class="summary-message">
              <h3>Предпросмотр в Telegram</h3>
              <div class="tg-box">
                <div class="tg-head">${avatar('Сергей')}<div><b>Сергей</b><br><span>руководитель · @Boss</span></div><span>${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</span></div>
                <div class="tg-body">
                  <div class="tg-meta">DoorFlow · ежедневная сводка</div>
                  <div class="tg-bubble">${esc(msg)}<span class="tg-time">${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}</span></div>
                </div>
              </div>
            </div>
            <div class="summary-actions">
              <button class="btn btn-dark" type="button" data-act="send-summary">${ico('send')} Отправить владельцу в Telegram</button>
              <button class="btn" type="button" data-act="copy-summary">${ico('file')} Скопировать текст</button>
            </div>
          </div>
        </div>

        <div style="display:grid;gap:14px">
          <div class="summary-card">
            <div class="panel-head"><div><h2>Просрочки 15 минут</h2><p>Отдельной строкой в сводке</p></div><div class="panel-actions"><span class="chip" style="background:${d.overdue.length ? '#fef2f2' : '#ecfdf5'};color:${d.overdue.length ? '#b91c1c' : '#047857'}">${d.overdue.length}</span></div></div>
            <div class="summary-body">
              ${d.overdue.length ? `<div class="overdue-box"><h3>Эскалация руководителю</h3>${d.overdue.map(r => `<div class="overdue-row"><b>${esc(r.num)}</b><span>${esc(r.client)}</span><span class="spacer"></span><span class="mins">${minutesSince(r.createdAt)} мин</span></div>`).join('')}</div>` : '<div style="font-size:12px;color:var(--green);display:flex;gap:7px;align-items:center">' + ico('checkCircle') + ' Просроченных перезвонов нет</div>'}
            </div>
          </div>

          <div class="summary-card">
            <div class="panel-head"><div><h2>Как считаем</h2><p>Формулировки из п. 6.2 ТЗ и два дополнительных показателя</p></div></div>
            <div class="summary-body">
              <div class="explain-list">
                <div class="explain"><span class="e-ico">${ico('plus')}</span><div><b>Заявки</b>все созданные за окно 24 ч, из любого источника</div></div>
                <div class="explain"><span class="e-ico">${ico('ruler')}</span><div><b>Замеры</b>сделанные (статус ≥ «замер сделан»), а не назначенные. Расхождение с календарём — не ошибка</div></div>
                <div class="explain"><span class="e-ico">${ico('team')}</span><div><b>Установки</b>проведённые монтажи: договор оформляется после установки, поэтому считаем по факту завершения</div></div>
                <div class="explain"><span class="e-ico">${ico('file')}</span><div><b>Договоры</b>заявки, перешедшие в «договор» за окно</div></div>
                <div class="explain"><span class="e-ico">${ico('wallet')}</span><div><b>Оплаты</b>заявки, переведённые в «оплачено» за окно</div></div>
                <div class="explain"><span class="e-ico">${ico('receipt')}</span><div><b>Сумма оплаты</b>сумма договоров, оплаченных за окно, — те же строки, что в реестре бухгалтера</div></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      ${isDirector() ? `<div class="report-note">${ico('shield')}<div>Руководитель видит только эту ежедневную сводку — без доски, реестра и карточек заявок (п. 2 ТЗ).</div></div>` : ''}
    </div>`;
  }

  /* ------------------------------------------------------------
     Журнал
     ------------------------------------------------------------ */
  function logActions() {
    return Array.from(new Set(state.log.map(l => l.action))).sort();
  }
  function filteredLog() {
    const q = logQuery.trim().toLowerCase();
    return state.log.filter(l => {
      if (logAction !== 'all' && l.action !== logAction) return false;
      if (!q) return true;
      return [l.actor, l.requestNum, l.action, l.from, l.to, l.note, fmtDT(l.at)]
        .join(' ').toLowerCase().indexOf(q) !== -1;
    });
  }
  function renderLog() {
    const rows = filteredLog().slice(0, 300);
    main.innerHTML = `<div class="view">
      <div class="log-toolbar">
        <label class="search" style="width:260px">
          ${ico('search')}
          <input id="log-search" type="search" placeholder="Поиск по журналу…" value="${esc(logQuery)}" autocomplete="off">
        </label>
        <select class="select-sm" id="log-action" aria-label="Фильтр по событию">
          <option value="all">Все события</option>
          ${logActions().map(a => `<option value="${esc(a)}" ${logAction === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
        </select>
        <span class="chip" style="background:#fff;border:1px solid var(--line);color:var(--muted)">${filteredLog().length} записей</span>
        <span class="spacer"></span>
        <button class="btn btn-sm" type="button" data-act="export-log">${ico('download')} Скачать CSV</button>
      </div>

      <div class="panel">
        <div class="panel-head"><div><h2>Журнал изменений</h2><p>Каждое изменение статуса, назначение и перенос слота — кто, когда, что было → что стало</p></div></div>
        <div class="table-wrap">
          <table class="data">
            <thead><tr><th>Когда</th><th>Кто</th><th>Заявка</th><th>Событие</th><th>Было → стало</th><th>Комментарий</th></tr></thead>
            <tbody>
              ${rows.length ? rows.map(l => `<tr>
                <td style="white-space:nowrap">${esc(fmtDT(l.at))}</td>
                <td><span class="log-actor">${avatar(String(l.actor).split(' (')[0])}<span>${esc(l.actor)}</span></span></td>
                <td>${l.requestId ? `<button class="btn btn-ghost btn-sm" type="button" data-open="${l.requestId}"><span class="num">${esc(l.requestNum)}</span></button>` : '<span class="muted-cell">—</span>'}</td>
                <td><span class="log-action-badge">${esc(l.action)}</span></td>
                <td>${l.from || l.to ? `<span class="from-to">${esc(l.from || '—')}${ico('arrowRight')}<b>${esc(l.to || '—')}</b></span>` : '<span class="muted-cell">—</span>'}</td>
                <td class="muted-cell" style="max-width:320px">${esc(l.note || '')}</td>
              </tr>`).join('') : '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:28px">Ничего не найдено. Измените фильтр или поиск.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
      <div class="report-note">${ico('shield')}<div>Журнал хранит: изменение статуса, назначение бригады, назначение и перенос слота. Без журнала система не принимается (п. 5 ТЗ).</div></div>
    </div>`;
  }

  /* ------------------------------------------------------------
     Глобальные обработчики
     ------------------------------------------------------------ */
  nav.addEventListener('click', e => {
    const item = e.target.closest('[data-view]');
    if (!item) return;
    if (!allowedViews().includes(item.dataset.view)) return;
    view = item.dataset.view;
    renderAll();
    main.focus({ preventScroll: true });
  });
  roleSelect.addEventListener('change', () => {
    state.roleId = roleSelect.value;
    bellOpen = false;
    S.save(state);
    closeModal();
    view = allowedViews()[0];
    search = '';
    searchInput.value = '';
    sourceFilter = 'all';
    renderAll();
    showToast('info', 'Роль переключена', role().title + ' · ' + role().name + ' — права и разделы обновлены.');
  });
  searchInput.addEventListener('input', () => {
    search = searchInput.value;
    if (view === 'board') renderMain();
  });
  createBtn.addEventListener('click', () => openCreateModal());
  document.getElementById('btn-data').addEventListener('click', () => openDataModal());

  main.addEventListener('click', e => {
    if (Date.now() - lastDragEnd < 250) return;
    const free = e.target.closest('[data-free-date]');
    if (free) {
      openFreeSlot(free.dataset.freeDate, free.dataset.freeWindow, free.dataset.freeMeasurer);
      return;
    }
    const cal = e.target.closest('[data-cal]');
    if (cal) {
      const action = cal.dataset.cal;
      const d = new Date((calDate || S.dayShift(1)) + 'T12:00:00');
      if (action === 'prev') d.setDate(d.getDate() - 1);
      if (action === 'next') d.setDate(d.getDate() + 1);
      calDate = action === 'today' ? S.dayShift(0) : action === 'tomorrow' ? S.dayShift(1) : d.toISOString().slice(0, 10);
      renderMain(true);
      return;
    }
    const assign = e.target.closest('[data-assign]');
    if (assign) {
      const r = requestById(assign.dataset.assign);
      if (r) openSlotModal(r);
      return;
    }
    const exportBtn = e.target.closest('[data-export]');
    if (exportBtn) {
      exportRegistry(exportBtn.dataset.export);
      return;
    }
    const pay = e.target.closest('[data-pay]');
    if (pay) {
      const rr = requestById(pay.dataset.pay);
      if (rr) openPayModal(rr);
      return;
    }
    const open = e.target.closest('[data-open]');
    if (open) {
      openCard(open.dataset.open);
      return;
    }
    const card = e.target.closest('.card');
    if (card) {
      openCard(card.dataset.id);
      return;
    }
    const act = e.target.closest('[data-act]');
    if (act) {
      handleAction(act.dataset.act, act);
    }
  });

  main.addEventListener('change', e => {
    if (e.target.id === 'filter-source') {
      sourceFilter = e.target.value;
      renderMain(true);
    }
    if (e.target.id === 'cal-date') {
      calDate = e.target.value || S.dayShift(1);
      renderMain(true);
    }
    if (e.target.id === 'log-action') {
      logAction = e.target.value;
      renderLog();
    }
  });
  main.addEventListener('input', e => {
    if (e.target.id === 'log-search') {
      logQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderLog();
      const again = document.getElementById('log-search');
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    }
  });
  main.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) {
      e.preventDefault();
      openCard(e.target.dataset.id);
    }
  });

  /* drag & drop = смена статуса */
  main.addEventListener('dragstart', e => {
    const card = e.target.closest('.card');
    if (!card) return;
    if (!isManager()) { e.preventDefault(); return; }
    dragId = card.dataset.id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragId);
    card.classList.add('is-dragging');
  });
  main.addEventListener('dragend', e => {
    const card = e.target.closest('.card');
    if (card) card.classList.remove('is-dragging');
    $$('.column.drag-over').forEach(c => c.classList.remove('drag-over'));
    lastDragEnd = Date.now();
    dragId = null;
  });
  main.addEventListener('dragover', e => {
    const col = e.target.closest('.column');
    if (!col) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    $$('.column.drag-over').forEach(c => { if (c !== col) c.classList.remove('drag-over'); });
    col.classList.add('drag-over');
  });
  main.addEventListener('dragleave', e => {
    const col = e.target.closest('.column');
    if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
  });
  main.addEventListener('drop', e => {
    const col = e.target.closest('.column');
    if (!col) return;
    e.preventDefault();
    col.classList.remove('drag-over');
    const id = e.dataTransfer.getData('text/plain') || dragId;
    lastDragEnd = Date.now();
    dragId = null;
    if (id) moveToStatus(id, col.dataset.status);
  });

  /* уведомления */
  document.addEventListener('click', e => {
    if (e.target.closest('#btn-bell')) {
      bellOpen = !bellOpen;
      renderBell();
      return;
    }
    const item = e.target.closest('.bell-item');
    if (item) {
      bellOpen = false;
      if (isDirector()) {
        view = 'summary';
        renderAll();
        showToast('warn', 'Просрочен перезвон', 'Строка эскалации выделена в ежедневной сводке руководителю.');
        return;
      }
      renderBell();
      if (item.dataset.request) openCard(item.dataset.request);
      return;
    }
    if (bellOpen && !e.target.closest('.bell-panel')) {
      bellOpen = false;
      renderBell();
    }
  });

  /* мобильное меню */
  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('sidebar-scrim');
  document.getElementById('btn-menu').addEventListener('click', () => {
    sidebar.classList.add('open');
    scrim.classList.add('show');
  });
  scrim.addEventListener('click', () => {
    sidebar.classList.remove('open');
    scrim.classList.remove('show');
  });

  /* закрытие модальных окон */
  modalRoot.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) closeModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('#modal-root').firstElementChild) closeModal();
  });

  /* тикающие таймеры: 15 мин / 30 мин */
  setInterval(() => {
    if ($('#modal-root').firstElementChild) return;
    const active = document.activeElement;
    if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
    if (bellOpen) return;
    renderAll(true);
  }, 30000);

  /* ------------------------------------------------------------
     Модальные окна: карточка заявки
     ------------------------------------------------------------ */
  function showModal(content, opts) {
    const o = opts || {};
    modalRoot.innerHTML = `<div class="modal-backdrop"><section class="modal ${o.wide ? 'modal-wide' : ''} ${o.narrow ? 'modal-narrow' : ''}" role="dialog" aria-modal="true">${content}</section></div>`;
    const backdrop = modalRoot.firstElementChild;
    document.body.classList.add('modal-open');
    backdrop.addEventListener('click', e => {
      if (e.target === backdrop) closeModal();
    });
    requestAnimationFrame(() => backdrop.classList.add('visible'));
    const first = backdrop.querySelector('input:not([type="hidden"]):not([disabled]), select, textarea');
    if (first && o.focus !== false) setTimeout(() => first.focus({ preventScroll: true }), 60);
    return backdrop.querySelector('.modal');
  }
  function closeModal() {
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
  }
  function formError(id, message) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = ico('alert') + '<span>' + esc(message) + '</span>';
    el.classList.add('show');
  }
  function hideFormError(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('show');
  }
  function canConfirmSlot(r) {
    return r.slot && !r.slotConfirmed && (isManager() || (isMeasurer() && r.slot.measurer === role().name));
  }
  function requestCardHTML(r) {
    const idx = S.statusIndex(r.status);
    const st = S.STATUSES[idx];
    const src = S.source(r.source);
    const me = role();
    const overdue = r.status === 'new' && minutesSince(r.createdAt) >= 15;
    const logs = state.log.filter(l => l.requestId === r.id).slice(0, 8);
    const comments = r.comments || [];
    const progress = S.STATUSES.map((s, i) => `
      <div class="step ${i < idx ? 'done' : ''} ${i === idx ? 'current' : ''}">
        <div class="bar"><i></i></div>
        <div class="step-label">${esc(s.short)}</div>
      </div>`).join('');

    const slotBlock = r.slot ? `
      <div class="section-title">Замер</div>
      <div class="info-card blue">
        <div class="info-top">${ico('ruler')}<span>${esc(slotLabel(r.slot))}</span>
          <span class="badge ${r.slotConfirmed ? 'ok' : 'wait'}">${r.slotConfirmed ? 'Подтверждён' : 'Ожидает подтверждения'}</span>
        </div>
        <div class="info-row"><span>Замерщик</span><b>${esc(r.slot.measurer)} · ${esc((S.MEASURERS.find(m => m.name === r.slot.measurer) || {}).tg || '')}</b></div>
        <div class="info-row"><span>Подтверждение слота</span><b>${r.slotConfirmed ? 'получено' + (r.slotConfirmedAt ? ' ' + fmtDT(r.slotConfirmedAt) : '') : 'ещё не получено'}</b></div>
      </div>` : '';

    const brigadeBlock = (r.brigade || idx >= 3) ? `
      <div class="section-title">Задание бригаде</div>
      <div class="info-card violet">
        <div class="info-top">${ico('team')}<span>${r.brigade ? esc(r.brigade) : 'Бригада не назначена'}</span>
          ${r.brigade ? `<span class="badge ${r.brigadeConfirmed ? 'ok' : 'wait'}">${r.brigadeConfirmed ? 'Подтверждено' : 'Ожидает подтверждения'}</span>` : ''}
        </div>
        <div class="info-row"><span>Окно установки</span><b>${r.installSlot ? esc(slotLabel(r.installSlot)) : '—'}</b></div>
        <div class="info-row"><span>Назначено</span><b>${r.brigadeAssignedAt ? fmtDT(r.brigadeAssignedAt) : '—'}</b></div>
        <div class="info-row"><span>Адрес и телефон</span><b>${esc(r.address)}, ${esc(r.phone)}</b></div>
        ${r.brigade && !r.brigadeConfirmed && r.status === 'installing' ? `<div class="info-row"><span>Эскалация менеджеру</span><b>${Math.max(0, 30 - minutesSince(r.brigadeAssignedAt))} мин до эскалации</b></div>` : ''}
      </div>` : '';

    const contractBlock = (r.contract || idx >= 4) ? `
      <div class="section-title">Договор и оплата</div>
      ${r.contract ? `<div class="pay-box">
          <div><div class="pay-amount">${money(r.contract.amount)}</div><div class="pay-note">договор ${esc(r.contract.number)} · ${esc(fmtDate(r.contract.date))} · сумма с НДС 20%</div></div>
          <span class="spacer"></span>
          <span class="badge ${r.paidAt ? 'ok' : 'wait'}">${r.paidAt ? 'Оплачено ' + fmtDate(r.paidAt) : 'Ожидает поступления'}</span>
        </div>
        <div class="info-card amber" style="margin-top:9px">
          <div class="info-row"><span>Номер договора</span><b>${esc(r.contract.number)}</b></div>
          <div class="info-row"><span>Дата договора</span><b>${esc(fmtDate(r.contract.date))}</b></div>
          <div class="info-row"><span>Счёт / оплата</span><b>${r.paidAt ? 'оплачено ' + fmtDT(r.paidAt) : 'не оплачено'}</b></div>
        </div>
        ${isManager() && !r.paidAt ? `<p class="data-note">Оплату вносит бухгалтер вручную при поступлении на расчётный счёт. Оплата = счёт, а не факт зачисления в банке.</p>` : ''}`
      : `<div class="info-card amber">
          <div class="info-top">${ico('file')}<span>Договор не оформлен</span><span class="badge neutral">статус «${esc(st.title)}»</span></div>
          <div style="font-size:11.5px;color:var(--muted)">При переходе в «Договор» менеджер вводит номер, сумму и дату. Номер уникален в рамках года: 2026-001, 2026-002…</div>
        </div>`}` : '';

    const commentsHTML = comments.length ? comments.map(c => `
      <div class="comment">${avatar(c.author)}<div class="c-body"><div class="c-head"><b>${esc(c.author)}</b><span>${esc(fmtDT(c.at))}</span></div><p>${esc(c.text)}</p></div></div>`).join('')
      : '<div class="comment-empty">Комментариев пока нет. Напишите первый — он появится на карточке заявки.</div>';

    const historyHTML = logs.length ? logs.map(l => `
      <div class="tl-item ${l.action.indexOf('Оплата') !== -1 || l.action.indexOf('Договор') !== -1 ? 'hot' : ''}">
        <span class="tl-dot"></span>
        <div class="tl-body"><b>${esc(l.action)}</b>${l.from || l.to ? ` <span style="color:var(--muted)">${esc(l.from || '—')} → ${esc(l.to || '—')}</span>` : ''}
          <div class="tl-meta">${esc(l.actor)} · ${esc(fmtDT(l.at))}</div>
          ${l.note ? `<div class="tl-note">${esc(l.note)}</div>` : ''}
        </div>
      </div>`).join('') : '<div style="font-size:11.5px;color:var(--muted)">История появится после первого изменения.</div>';

    return `<div class="modal-head">
      <div style="min-width:0">
        <div class="chip-row">
          <span class="num-badge">${esc(r.num)}</span>
          ${sourceChip(r.source)}
          ${statusPill(r.status)}
          ${overdue ? '<span class="badge danger">Просрочен перезвон</span>' : ''}
        </div>
        <h2>${esc(r.client)}</h2>
        <p class="modal-sub">Создана ${esc(fmtDT(r.createdAt))} · ${esc(r.manager)} (менеджер) · источник: ${esc(src.title)}</p>
      </div>
      <button class="modal-close" type="button" data-close aria-label="Закрыть">${ico('x')}</button>
    </div>
    <div class="modal-body">
      <div class="progress-rail">${progress}</div>
      <div class="detail-grid">
        <div class="detail"><div class="d-label">Телефон</div><div class="d-value big"><a href="tel:${esc(String(r.phone).replace(/[^\d+]/g, ''))}">${esc(r.phone)}</a></div></div>
        <div class="detail"><div class="d-label">Тип работы</div><div class="d-value">${r.type === 'measure' ? 'Замер' : 'Установка'}</div></div>
        <div class="detail wide"><div class="d-label">Адрес</div><div class="d-value">${esc(r.address)}</div></div>
        <div class="detail"><div class="d-label">Источник</div><div class="d-value">${esc(src.title)} <span style="color:var(--muted-2);font-size:10.5px">· ${esc(src.note)}</span></div></div>
        <div class="detail"><div class="d-label">Менеджер</div><div class="d-value">${esc(r.manager)}</div></div>
        <div class="detail"><div class="d-label">Создана</div><div class="d-value">${esc(fmtDT(r.createdAt))} <span style="color:var(--muted-2);font-size:10.5px">· ${esc(timeAgo(r.createdAt))}</span></div></div>
        <div class="detail"><div class="d-label">Перезвон 15 минут</div><div class="d-value">${r.status === 'new' ? (overdue ? '<span style="color:var(--red);font-weight:700">просрочен · ' + minutesSince(r.createdAt) + ' мин</span>' : 'в работе · ' + minutesSince(r.createdAt) + ' мин из 15') : (r.calledAt ? 'выполнен ' + fmtDT(r.calledAt) : '—')}</div></div>
        ${r.comment ? `<div class="detail wide"><div class="d-label">Комментарий клиента</div><div class="d-value muted">${esc(r.comment)}</div></div>` : ''}
      </div>
      ${slotBlock}
      ${brigadeBlock}
      ${contractBlock}
      <div class="section-title">Комментарии <span class="count">${comments.length}</span></div>
      <div class="comment-list">${commentsHTML}</div>
      <form class="comment-form" id="comment-form">
        <textarea id="comment-text" maxlength="800" placeholder="Добавить комментарий к заявке…"></textarea>
        <button class="btn btn-sm btn-dark" type="submit">${ico('message')} Добавить</button>
      </form>
      <div class="section-title">История</div>
      <div class="timeline">${historyHTML}</div>
    </div>
    <div class="modal-foot">${cardActions(r)}</div>`;
  }
  function cardActions(r) {
    const idx = S.statusIndex(r.status);
    const next = S.STATUS_ORDER[idx + 1];
    const labels = {
      called: 'Позвонили',
      measure_scheduled: 'Назначить замер',
      measured: 'Замер выполнен',
      installing: 'Назначить бригаду',
      contract: 'Оформить договор',
      paid: 'Оплата'
    };
    let html = '';
    if (isManager()) {
      if (r.status === 'new' || r.status === 'called' || r.status === 'measure_scheduled' || r.status === 'measured' || r.status === 'installing') {
        html += `<button class="btn btn-primary" type="button" data-act="advance">${ico('arrowRight')} ${esc(labels[next] || 'Следующий этап')}</button>`;
      }
      if (r.status === 'measure_scheduled') {
        html += `<button class="btn" type="button" data-act="reschedule">${ico('refresh')} Перенести замер</button>`;
      }
      if (r.status === 'installing' && r.brigade && !r.brigadeConfirmed) {
        html += `<button class="btn" type="button" data-act="confirm-brigade">${ico('check')} Бригада подтвердила</button>`;
      }
      if (r.status === 'installing') {
        html += `<button class="btn" type="button" data-act="brigade">${ico('team')} Переназначить бригаду</button>`;
      }
      if (r.status === 'contract' && r.contract) {
        html += `<button class="btn" type="button" data-act="edit-contract">${ico('file')} Договор</button>`;
      }
      if (r.status === 'paid') {
        html += `<span class="hint">${ico('checkCircle')} Заявка закрыта: оплата получена. Бухгалтер внёс счёт вручную.</span>`;
      }
      if (r.status === 'contract') {
        html += `<span class="hint">Оплату фиксирует бухгалтер в разделе «Реестр».</span>`;
      }
    } else if (isMeasurer()) {
      if (canConfirmSlot(r)) {
        html += `<button class="btn btn-primary" type="button" data-act="confirm-slot">${ico('check')} Подтвердить слот</button>`;
      } else if (r.slot && r.slot.measurer === role().name) {
        html += `<span class="hint">${ico('checkCircle')} Ваш слот${r.slotConfirmed ? ' подтверждён' : ''}. Перенос — только менеджер.</span>`;
      } else {
        html += `<span class="hint">${ico('info')} Чужой слот — виден, но менять его нельзя.</span>`;
      }
    } else if (isAccountant()) {
      if (r.status === 'contract' && r.contract && !r.paidAt) {
        html += `<button class="btn btn-green" type="button" data-act="pay">${ico('wallet')} Зафиксировать оплату</button>`;
      } else if (r.paidAt) {
        html += `<span class="hint">${ico('checkCircle')} Оплата внесена ${esc(fmtDT(r.paidAt))}.</span>`;
      }
    }
    return `<span class="spacer"></span>${html}`;
  }
  function openCard(id) {
    const r = requestById(id);
    if (!r) return;
    const modal = showModal(requestCardHTML(r), { wide: true, focus: false });
    bindCard(modal, r);
  }
  function bindCard(modal, r) {
    modal.querySelectorAll('[data-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.act;
        if (act === 'advance') advance(r);
        else if (act === 'reschedule') { closeModal(); openSlotModal(r); }
        else if (act === 'confirm-slot') confirmSlot(r);
        else if (act === 'brigade') { closeModal(); openBrigadeModal(r); }
        else if (act === 'confirm-brigade') confirmBrigade(r);
        else if (act === 'contract' || act === 'edit-contract') { closeModal(); openContractModal(r); }
        else if (act === 'pay') { closeModal(); openPayModal(r); }
      });
    });
    const form = modal.querySelector('#comment-form');
    if (form) {
      form.addEventListener('submit', e => {
        e.preventDefault();
        const text = modal.querySelector('#comment-text').value.trim();
        if (!text) {
          showToast('warn', 'Пустой комментарий', 'Введите текст комментария.');
          return;
        }
        r.comments = r.comments || [];
        r.comments.push({ id: S.uid(), at: nowIso(), author: role().name, text });
        logRequest(r, 'Комментарий', '', '', text.slice(0, 90));
        S.save(state);
        closeModal();
        openCard(r.id);
        showToast('ok', 'Комментарий добавлен', 'Он виден на карточке заявки.');
      });
    }
  }
  function advance(r) {
    const idx = S.statusIndex(r.status);
    const next = S.STATUS_ORDER[idx + 1];
    if (!next) return;
    closeModal();
    moveToStatus(r.id, next);
  }
  function applyStatus(r, to, note, action) {
    const from = r.status;
    r.status = to;
    logRequest(r, action || 'Статус изменён', S.statusTitle(from), S.statusTitle(to), note || '');
    S.save(state);
    closeModal();
    renderAll();
  }
  function moveToStatus(id, target) {
    if (!isManager()) {
      showToast('err', 'Недостаточно прав', 'Статус заявки меняет менеджер. Переключите роль в правом верхнем углу.');
      return;
    }
    const r = requestById(id);
    if (!r) return;
    const fromIdx = S.statusIndex(r.status);
    const toIdx = S.statusIndex(target);
    if (toIdx < 0 || toIdx === fromIdx) return;
    if (toIdx < fromIdx) {
      showToast('warn', 'Только вперёд', 'ТЗ: переходы только вперёд, кроме переноса слота в статусе «Замер назначен».');
      return;
    }
    if (target === 'measure_scheduled') {
      if (r.status === 'new') {
        showToast('warn', 'Сначала позвоните', 'Сначала отметьте «Позвонили», затем назначайте замер.');
        return;
      }
      openSlotModal(r);
      return;
    }
    if (target === 'measured') {
      if (!r.slot) {
        showToast('warn', 'Сначала назначьте замер', 'Замер нельзя считать сделанным без окна и замерщика.');
        return;
      }
      r.measuredAt = nowIso();
      applyStatus(r, 'measured', 'Замер выполнен замерщиком', 'Замер выполнен');
      showToast('ok', 'Замер отмечен сделанным', r.num + ' · ' + r.client + '. Заявка перешла к назначению бригады.');
      return;
    }
    if (target === 'installing') {
      if (!r.measuredAt || S.statusIndex(r.status) < 3) {
        showToast('warn', 'Нужен выполненный замер', 'Сначала зафиксируйте «Замер сделан», затем назначайте бригаду.');
        return;
      }
      openBrigadeModal(r);
      return;
    }
    if (target === 'contract') {
      if (!r.brigade) {
        showToast('warn', 'Сначала назначьте бригаду', 'Договор оформляется после передачи задания бригаде.');
        return;
      }
      openContractModal(r);
      return;
    }
    if (target === 'paid') {
      showToast('warn', 'Оплату вносит бухгалтер', 'Переключитесь на роль бухгалтера и зафиксируйте оплату в «Реестре».');
      return;
    }
    if (target === 'called') {
      if (!r.calledAt) r.calledAt = nowIso();
      applyStatus(r, 'called', '', 'Статус изменён');
      showToast('ok', 'Статус «Позвонили»', r.num + ' · ' + r.client + '. Таймер перезвона остановлен.');
    }
  }
  function confirmSlot(r) {
    if (!canConfirmSlot(r)) {
      showToast('warn', 'Нет прав', 'Подтвердить слот может сам замерщик или менеджер.');
      return;
    }
    r.slotConfirmed = true;
    r.slotConfirmedAt = nowIso();
    logRequest(r, 'Слот подтверждён в Telegram', S.statusTitle(r.status), S.statusTitle(r.status), slotLabel(r.slot) + ' · ' + role().name);
    S.save(state);
    renderAll();
    closeModal();
    openCard(r.id);
    showToast('ok', 'Слот подтверждён', slotLabel(r.slot) + '. Менеджер видит подтверждение в календаре.');
  }
  function confirmBrigade(r) {
    if (!r.brigade) return;
    r.brigadeConfirmed = true;
    r.brigadeConfirmedAt = nowIso();
    logRequest(r, 'Бригада подтвердила задание в Telegram', S.statusTitle(r.status), S.statusTitle(r.status), r.brigade);
    S.save(state);
    renderAll();
    closeModal();
    openCard(r.id);
    showToast('ok', 'Бригада подтвердила', r.brigade + ' получила адрес, телефон и время окна.');
  }

  /* ------------------------------------------------------------
     Слоты: назначение, перенос, занятость
     ------------------------------------------------------------ */
  function busyHTML(date, excludeId) {
    const busy = state.requests.filter(r => r.slot && r.slot.date === date && r.id !== excludeId);
    const free = Math.max(0, 8 - busy.length);    const rows = busy.map(r => `<div class="busy-row"><span class="dot"></span><b style="font-family:monospace;font-size:10px;color:var(--ink-2)">${esc(r.num)}</b> ${esc(r.slot.window)} · ${esc(r.slot.measurer)} — ${esc(r.client)}</div>`).join('');
    return `<div class="busy-list">
      <div class="busy-row ${free ? 'free' : ''}"><span class="dot"></span>Свободно ${free} из 8 окон${busy.length ? ' · занято:' : ''}</div>
      ${rows}
    </div>`;
  }
  function brigadeBusyHTML(brigade, date, excludeId) {
    const busy = state.requests.filter(r => r.id !== excludeId && r.brigade === brigade && r.installSlot && r.installSlot.date === date);
    const free = Math.max(0, S.INSTALL_WINDOWS.length - busy.length);
    const rows = busy.map(r => `<div class="busy-row"><span class="dot"></span><b style="font-family:monospace;font-size:10px;color:var(--ink-2)">${esc(r.num)}</b> ${esc(r.installSlot.window)} — ${esc(r.client)}</div>`).join('');
    return `<div class="busy-list">
      <div class="busy-row ${free ? 'free' : ''}"><span class="dot"></span>Свободно ${free} из 2 смен${busy.length ? ' · занято:' : ''}</div>
      ${rows}
    </div>`;
  }
  function openSlotModal(request, preset) {
    if (!isManager() && !preset) {
      showToast('warn', 'Нет прав', 'Назначить или перенести замер может только менеджер.');
      return;
    }
    closeModal();
    const existing = request.slot;
    const isTransfer = !!existing;
    const minDate = todayIso();
    let date = (preset && preset.date) || (existing && existing.date) || S.dayShift(1);
    if (date < minDate) date = minDate;
    const win = (preset && preset.window) || (existing && existing.window) || S.WINDOWS[0];
    const measurer = (preset && preset.measurer) || (existing && existing.measurer) || S.MEASURERS[0].name;
    const content = `<div class="modal-head">
      <div>
        <div class="chip-row"><span class="num-badge">${esc(request.num)}</span>${statusPill(request.status)}<span class="chip" style="background:#eff6ff;color:#1d4ed8">${esc(request.type === 'measure' ? 'Замер' : 'Установка')}</span></div>
        <h2>${isTransfer ? 'Перенести замер' : 'Назначить замер'}</h2>
        <p class="modal-sub">${esc(request.client)} · ${esc(request.address)} · ${esc(request.phone)}</p>
      </div>
      <button class="modal-close" type="button" data-close aria-label="Закрыть">${ico('x')}</button>
    </div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="field"><label>Дата замера <span class="req">*</span></label><input type="date" id="slot-date" value="${esc(date)}" min="${minDate}"></div>
        <div class="field"><label>Замерщик <span class="req">*</span></label><select id="slot-measurer">${S.MEASURERS.map(m => `<option value="${esc(m.name)}" ${m.name === measurer ? 'selected' : ''}>${esc(m.name)} · ${esc(m.tg)}</option>`).join('')}</select></div>
        <div class="field full"><label>Окно <span class="req">*</span></label>
          <div class="slot-picker" id="slot-windows">${S.WINDOWS.map(w => `<label class="slot-option"><input type="radio" name="slot-window" value="${esc(w)}" ${w === win ? 'checked' : ''}><span>${esc(w)}</span></label>`).join('')}</div>
          <div class="hint">Других окон нет: 09:00–11:00, 11:00–13:00, 14:00–16:00, 16:00–18:00.</div>
        </div>
      </div>
      <div class="section-title">Занятость на дату</div>
      <div id="slot-busy">${busyHTML(date, request.id)}</div>
      <div class="form-error" id="slot-error"></div>
      <p class="data-note">Замерщик получит уведомление в Telegram за 30 минут до слота: адрес и телефон. Перенос слота доступен только менеджеру и фиксируется в журнале.</p>
    </div>
    <div class="modal-foot">
      <span class="hint">${isTransfer ? 'Текущее окно: ' + esc(slotLabel(existing)) : 'Заявка встанет в существующее фиксированное окно'}</span>
      <span class="spacer"></span>
      <button class="btn" type="button" data-close>Отмена</button>
      <button class="btn btn-primary" type="button" id="slot-save">${isTransfer ? 'Перенести замер' : 'Назначить замер'}</button>
    </div>`;
    const modal = showModal(content);
    const dateInput = modal.querySelector('#slot-date');
    const busyBox = modal.querySelector('#slot-busy');
    dateInput.addEventListener('change', () => {
      busyBox.innerHTML = busyHTML(dateInput.value, request.id);
    });
    modal.querySelector('#slot-save').addEventListener('click', () => {
      hideFormError('slot-error');
      const newDate = dateInput.value;
      const meas = modal.querySelector('#slot-measurer').value;
      const selected = modal.querySelector('input[name="slot-window"]:checked');
      if (!newDate) return formError('slot-error', 'Выберите дату замера.');
      if (newDate < todayIso()) return formError('slot-error', 'Дата замера не может быть в прошлом.');
      if (!selected) return formError('slot-error', 'Выберите окно замера.');
      const newWindow = selected.value;
      const conflict = state.requests.find(r => r.id !== request.id && r.slot && r.slot.date === newDate && r.slot.window === newWindow && r.slot.measurer === meas);
      if (conflict) return formError('slot-error', 'Окно занято: ' + conflict.num + ' · ' + conflict.client + '. Выберите другое окно или замерщика.');
      const prev = request.slot;
      request.slot = { date: newDate, window: newWindow, measurer: meas };
      request.slotConfirmed = false;
      request.slotConfirmedAt = null;
      if (!request.calledAt) request.calledAt = nowIso();
      request.status = 'measure_scheduled';
      S.addLog(state, {
        request,
        actor: actor(),
        action: prev ? 'Перенесён замер' : 'Назначен замер',
        from: prev ? (prev.date + ' ' + prev.window + ' · ' + prev.measurer) : 'Позвонили',
        to: 'Замер назначен',
        note: newDate + ' · ' + newWindow + ' · ' + meas
      });
      S.save(state);
      closeModal();
      renderAll();
      showToast('ok', prev ? 'Замер перенесён' : 'Замер назначен', dateHuman(newDate) + ' · ' + newWindow + ' · ' + meas + '. Замерщику отправлено уведомление в Telegram.');
    });
  }
  function openFreeSlot(date, window, measurer) {
    if (!isManager()) return;
    const waiting = state.requests.filter(r => r.status === 'called');
    if (!waiting.length) {
      showToast('warn', 'Нет заявок', 'Нет заявок со статусом «Позвонили». Сначала отметьте звонок на доске.');
      return;
    }
    if (waiting.length === 1) {
      openSlotModal(waiting[0], { date, window, measurer });
      return;
    }
    const content = `<div class="modal-head">
      <div><div class="chip-row"><span class="chip" style="background:#eff6ff;color:#1d4ed8">${esc(dateHuman(date))} · ${esc(window)} · ${esc(measurer)}</span></div><h2>Кого поставить в окно?</h2><p class="modal-sub">Заявки со статусом «Позвонили», ожидающие замера</p></div>
      <button class="modal-close" type="button" data-close aria-label="Закрыть">${ico('x')}</button>
    </div>
    <div class="modal-body">
      <div style="display:grid;gap:8px">
        ${waiting.map(r => `<button class="data-action" type="button" data-pick="${r.id}">
          <span class="da-ico">${ico('ruler')}</span>
          <span><b>${esc(r.client)}</b><span>${esc(r.num)} · ${esc(S.source(r.source).title)} · ${esc(r.address)}</span></span>
          <span class="da-arrow">${ico('chevronRight')}</span>
        </button>`).join('')}
      </div>
    </div>
    <div class="modal-foot"><span class="hint">Окно: ${esc(slotLabel({ date, window, measurer }))}</span><span class="spacer"></span><button class="btn" type="button" data-close>Отмена</button></div>`;
    const modal = showModal(content);
    modal.querySelectorAll('[data-pick]').forEach(btn => {
      btn.addEventListener('click', () => {
        const r = requestById(btn.dataset.pick);
        if (r) openSlotModal(r, { date, window, measurer });
      });
    });
  }

  /* ------------------------------------------------------------
     Бригада, договор, оплата
     ------------------------------------------------------------ */
  function openBrigadeModal(request) {
    closeModal();
    const prev = request.brigade;
    const saved = request.installSlot;
    let date = (saved && saved.date) || S.dayShift(1);
    if (date < todayIso()) date = todayIso();
    while (S.isDayOff(date)) date = shiftIso(date, 1);
    const win = (saved && S.INSTALL_WINDOWS.indexOf(saved.window) !== -1) ? saved.window : S.INSTALL_WINDOWS[0];
    const content = `<div class="modal-head">
      <div>
        <div class="chip-row"><span class="num-badge">${esc(request.num)}</span>${statusPill(request.status)}<span class="chip" style="background:#f5f3ff;color:#6d28d9">Установка</span></div>
        <h2>${prev ? 'Переназначить бригаду' : 'Назначить бригаду'}</h2>
        <p class="modal-sub">${esc(request.client)} · ${esc(request.address)} · ${esc(request.phone)}</p>
      </div>
      <button class="modal-close" type="button" data-close aria-label="Закрыть">${ico('x')}</button>
    </div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="field full"><label>Бригада <span class="req">*</span></label>
          <select id="brigade-select">${S.BRIGADES.map(b => `<option value="${esc(b)}" ${b === prev ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>
          <div class="hint">7 фиксированных бригад. Функции у всех одинаковые.</div>
        </div>
        <div class="field"><label>Дата установки <span class="req">*</span></label><input type="date" id="brigade-date" value="${esc(date)}" min="${todayIso()}"><div class="hint">Воскресенье — выходной у всех бригад.</div></div>
        <div class="field"><label>Окно установки <span class="req">*</span></label><select id="brigade-window">${S.INSTALL_WINDOWS.map(w => `<option value="${esc(w)}" ${w === win ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select><div class="hint">Две смены: 09:00–13:00 и 14:00–18:00.</div></div>
      </div>
      <div class="section-title">Занятость бригады на дату</div>
      <div id="brigade-busy">${brigadeBusyHTML(prev || S.BRIGADES[0], date, request.id)}</div>
      <div class="section-title">Что получит бригада в Telegram</div>
      <div class="info-card violet">
        <div class="info-row"><span>Адрес</span><b>${esc(request.address)}</b></div>
        <div class="info-row"><span>Телефон клиента</span><b>${esc(request.phone)}</b></div>
        <div class="info-row"><span>Тип работы</span><b>${request.type === 'measure' ? 'Замер' : 'Установка'} дверей</b></div>
        <div class="info-row"><span>Время окна</span><b id="brigade-preview">${esc(dateHuman(date))}, ${esc(win)}</b></div>
      </div>
      <div class="form-error" id="brigade-error"></div>
      <p class="data-note">Бригада должна подтвердить задание в Telegram за 30 минут. Иначе — эскалация менеджеру сразу. Один слот — одна бригада: занятое окно выбрать нельзя.</p>
    </div>
    <div class="modal-foot"><span class="hint">Адрес, телефон, тип работы и время окна — в одном сообщении</span><span class="spacer"></span><button class="btn" type="button" data-close>Отмена</button><button class="btn btn-primary" type="button" id="brigade-save">${prev ? 'Переназначить' : 'Назначить и отправить'}</button></div>`;
    const modal = showModal(content);
    const dInput = modal.querySelector('#brigade-date');
    const wInput = modal.querySelector('#brigade-window');
    const bSelect = modal.querySelector('#brigade-select');
    const busyBox = modal.querySelector('#brigade-busy');
    const preview = modal.querySelector('#brigade-preview');
    const upd = () => {
      preview.textContent = dateHuman(dInput.value) + ', ' + wInput.value;
      busyBox.innerHTML = brigadeBusyHTML(bSelect.value, dInput.value, request.id);
      if (S.isDayOff(dInput.value)) {
        formError('brigade-error', 'Воскресенье — выходной у всех бригад. Выберите другой день.');
      } else {
        hideFormError('brigade-error');
      }
    };
    dInput.addEventListener('change', upd);
    wInput.addEventListener('change', upd);
    bSelect.addEventListener('change', upd);
    modal.querySelector('#brigade-save').addEventListener('click', () => {
      hideFormError('brigade-error');
      const brigade = modal.querySelector('#brigade-select').value;
      const d = dInput.value;
      const w = wInput.value;
      if (!d) return formError('brigade-error', 'Выберите дату установки.');
      if (d < todayIso()) return formError('brigade-error', 'Дата установки не может быть в прошлом.');
      if (S.isDayOff(d)) return formError('brigade-error', 'Воскресенье — выходной у всех бригад. Выберите другой день.');
      if (S.INSTALL_WINDOWS.indexOf(w) === -1) return formError('brigade-error', 'Установка идёт только в окна 09:00–13:00 и 14:00–18:00.');
      const busy = state.requests.find(r => r.id !== request.id && r.brigade === brigade && r.installSlot && r.installSlot.date === d && r.installSlot.window === w);
      if (busy) return formError('brigade-error', 'Бригада занята: ' + busy.num + ' · ' + busy.client + ' в это же окно. Выберите другую дату, время или бригаду.');
      request.brigade = brigade;
      request.installSlot = { date: d, window: w };
      request.brigadeAssignedAt = nowIso();
      request.brigadeConfirmed = false;
      if (!request.measuredAt) request.measuredAt = nowIso();
      const from = request.status;
      request.status = 'installing';
      S.addLog(state, {
        request,
        actor: actor(),
        action: prev ? 'Бригада переназначена' : 'Назначена бригада',
        from: S.statusTitle(from),
        to: 'Установка',
        note: brigade + ' · ' + d + ' · ' + w
      });
      S.save(state);
      closeModal();
      renderAll();
      showToast('ok', prev ? 'Бригада переназначена' : 'Задание отправлено бригаде', brigade + '. В Telegram ушли адрес, телефон, тип работы и окно ' + w + '. Подтверждение — 30 минут.');
    });
  }
  function openContractModal(request) {
    closeModal();
    const existing = request.contract;
    const date = (existing && existing.date) || todayIso();
    const year = date.slice(0, 4);
    const suggested = existing ? existing.number : S.nextContractNumber(state, year);
    const content = `<div class="modal-head">
      <div>
        <div class="chip-row"><span class="num-badge">${esc(request.num)}</span>${statusPill(request.status)}<span class="chip" style="background:#e0f2fe;color:#0369a1">Договор</span></div>
        <h2>${existing ? 'Редактировать договор' : 'Оформить договор'}</h2>
        <p class="modal-sub">${esc(request.client)} · ${esc(request.address)}</p>
      </div>
      <button class="modal-close" type="button" data-close aria-label="Закрыть">${ico('x')}</button>
    </div>
    <div class="modal-body">
      <div class="form-grid">
        <div class="field"><label>Номер договора <span class="req">*</span></label><input id="contract-number" type="text" value="${esc(suggested)}" placeholder="2026-001" autocomplete="off"><div class="hint">Уникален в рамках года. С 1 января нумерация обнуляется.</div></div>
        <div class="field"><label>Дата договора <span class="req">*</span></label><input id="contract-date" type="date" value="${esc(date)}"></div>
        <div class="field full"><label>Сумма с НДС 20% <span class="req">*</span></label><input id="contract-amount" type="number" min="1" step="0.01" value="${existing ? existing.amount : ''}" placeholder="84 500"><div class="hint">Одна колонка «Сумма с НДС» — налог внутри системы не выделяется.</div></div>
      </div>
      <div class="form-error" id="contract-error"></div>
      <div class="data-note">После оформления заявка перейдёт в статус «Договор». Оплату позже внесёт бухгалтер вручную.</div>
    </div>
    <div class="modal-foot"><span class="hint">Формат: 2026-001 · проверка уникальности по году</span><span class="spacer"></span><button class="btn" type="button" data-close>Отмена</button><button class="btn btn-primary" type="button" id="contract-save">${existing ? 'Сохранить' : 'Оформить договор'}</button></div>`;
    const modal = showModal(content);
    modal.querySelector('#contract-save').addEventListener('click', () => {
      hideFormError('contract-error');
      const number = modal.querySelector('#contract-number').value.trim();
      const d = modal.querySelector('#contract-date').value;
      const amountRaw = modal.querySelector('#contract-amount').value;
      const amount = Number(amountRaw);
      if (!/^\d{4}-\d{3,}$/.test(number)) return formError('contract-error', 'Неверный формат номера. Нужно: 2026-001.');
      if (parseInt(number.slice(5), 10) < 1) return formError('contract-error', 'Порядковый номер договора должен быть больше нуля.');
      if (!d) return formError('contract-error', 'Укажите дату договора.');
      if (number.slice(0, 4) !== d.slice(0, 4)) return formError('contract-error', 'Год в номере договора должен совпадать с годом даты.');
      const dup = state.requests.find(r => r.id !== request.id && r.contract && r.contract.number === number);
      if (dup) return formError('contract-error', 'Номер занят — ' + number + ' уже используется заявкой ' + dup.num + ' (' + dup.client + ').');
      if (!amountRaw || !isFinite(amount) || amount <= 0) return formError('contract-error', 'Укажите сумму договора больше нуля.');
      const wasContract = !!request.contract;
      const wasPaid = request.status === 'paid';
      const prevStatusTitle = S.statusTitle(request.status);
      request.contract = { number, amount, date: d };
      if (!request.contractCreatedAt) request.contractCreatedAt = nowIso();
      /* Договор оформляется после монтажа — фиксируем факт проведённой установки. */
      if (!wasContract && !request.installedAt) request.installedAt = nowIso();
      if (!wasPaid) request.status = 'contract';
      S.addLog(state, {
        request,
        actor: actor(),
        action: wasContract ? 'Договор изменён' : 'Оформлен договор',
        from: wasContract ? 'Договор' : prevStatusTitle,
        to: wasPaid ? 'Оплачено' : 'Договор',
        note: number + ' · ' + money(amount) + ' · ' + d
      });
      S.save(state);
      closeModal();
      renderAll();
      showToast('ok', wasContract ? 'Договор обновлён' : 'Договор оформлен', number + ' · ' + money(amount) + '. Заявка перешла в «Договор», номер занят до конца года.');
    });
  }
  function openPayModal(request) {
    if (!isAccountant()) {
      showToast('warn', 'Оплату вносит бухгалтер', 'Переключитесь на роль бухгалтера, чтобы зафиксировать оплату.');
      return;
    }
    closeModal();
    if (!request.contract) {
      showToast('warn', 'Нет договора', 'Сначала менеджер должен оформить договор.');
      return;
    }
    const content = `<div class="modal-head">
      <div><div class="chip-row"><span class="num-badge">${esc(request.num)}</span><span class="badge wait">Ожидает счёт</span></div><h2>Зафиксировать оплату</h2><p class="modal-sub">${esc(request.client)} · договор ${esc(request.contract.number)}</p></div>
      <button class="modal-close" type="button" data-close aria-label="Закрыть">${ico('x')}</button>
    </div>
    <div class="modal-body">
      <div class="pay-box" style="padding:16px"><div><div class="pay-amount" style="font-size:24px">${money(request.contract.amount)}</div><div class="pay-note">сумма с НДС 20% · поступление на расчётный счёт</div></div></div>
      <div class="detail-grid" style="margin-top:14px">
        <div class="detail"><div class="d-label">Номер договора</div><div class="d-value big">${esc(request.contract.number)}</div></div>
        <div class="detail"><div class="d-label">Дата договора</div><div class="d-value">${esc(fmtDate(request.contract.date))}</div></div>
        <div class="detail wide"><div class="d-label">Бухгалтер</div><div class="d-value">${esc(role().name)} · ${esc(role().tg)}</div></div>
      </div>
      <p class="data-note">Оплата = счёт (не факт списания/зачисления в банке). После подтверждения заявка перейдёт в «Оплачено», строка попадёт в журнал.</p>
    </div>
    <div class="modal-foot"><span class="hint">Действие фиксируется в журнале изменений</span><span class="spacer"></span><button class="btn" type="button" data-close>Отмена</button><button class="btn btn-green" type="button" id="pay-save">${ico('wallet')} Оплата поступила</button></div>`;
    const modal = showModal(content);
    modal.querySelector('#pay-save').addEventListener('click', () => {
      request.paidAt = nowIso();
      request.status = 'paid';
      logRequest(request, 'Оплата зафиксирована', 'Договор', 'Оплачено', money(request.contract.amount) + ' · ' + request.contract.number);
      S.save(state);
      closeModal();
      renderAll();
      showToast('ok', 'Оплата зафиксирована', money(request.contract.amount) + ' · ' + request.contract.number + '. Заявка перешла в «Оплачено».');
    });
  }

  /* ------------------------------------------------------------
     Создание заявки
     ------------------------------------------------------------ */
  function openCreateModal() {
    if (!isManager()) {
      showToast('err', 'Недостаточно прав', 'Создавать заявки может менеджер.');
      return;
    }
    closeModal();
    let source = 'site';
    let type = 'measure';
    const content = `<div class="modal-head">
      <div><div class="chip-row"><span class="chip" style="background:#fff7ed;color:#c2410c">Новая заявка</span></div><h2>Принять заявку</h2><p class="modal-sub">Все четыре источника пишут в одну таблицу requests</p></div>
      <button class="modal-close" type="button" data-close aria-label="Закрыть">${ico('x')}</button>
    </div>
    <form id="create-form">
      <div class="modal-body">
        <div class="field full" style="margin-bottom:12px"><label>Источник <span class="req">*</span></label>
          <div class="segmented" id="create-source">
            ${Object.values(S.SOURCES).map(src => `<button class="seg-btn ${src.id === 'site' ? 'active' : ''}" type="button" data-source="${src.id}"><span class="s-mark" style="background:${src.color}">${esc(src.mark)}</span>${esc(src.title)}</button>`).join('')}
          </div>
          <div class="hint" id="source-hint">Tilda · webhook POST /webhook/site · заявка в БД ≤ 10 секунд</div>
        </div>
        <div class="form-grid">
          <div class="field"><label>Клиент <span class="req">*</span></label><input id="c-client" type="text" placeholder="Анна Кузнецова" autocomplete="off"><div class="field-error">Укажите имя клиента</div></div>
          <div class="field"><label>Телефон <span class="req">*</span></label><input id="c-phone" type="tel" placeholder="+7 (912) 345-67-89" autocomplete="off"><div class="field-error">Укажите телефон</div></div>
          <div class="field full"><label>Адрес <span class="req">*</span></label><input id="c-address" type="text" placeholder="ул. Ленина, 42, кв. 15" autocomplete="off"><div class="field-error">Укажите адрес</div></div>
          <div class="field full"><label>Тип работы <span class="req">*</span></label>
            <div class="segmented" id="create-type">
              <button class="seg-btn active" type="button" data-type="measure">${ico('ruler')} Замер</button>
              <button class="seg-btn" type="button" data-type="install">${ico('door')} Установка</button>
            </div>
          </div>
          <div class="field full"><label>Комментарий</label><textarea id="c-comment" maxlength="900" placeholder="Что нужно клиенту, пожелания по времени, детали проёма…"></textarea></div>
        </div>
        <div class="form-error" id="create-error"></div>
        <p class="data-note">Заявка создаётся со статусом «Новая». Отсчёт 15 минут на перезвон начинается с created_at, а не с момента уведомления менеджеру.</p>
      </div>
      <div class="modal-foot"><span class="hint">Принимает: ${esc(role().name)} · ${esc(role().tg)}</span><span class="spacer"></span><button class="btn" type="button" data-close>Отмена</button><button class="btn btn-primary" type="submit">${ico('check')} Создать заявку</button></div>
    </form>`;
    const modal = showModal(content);
    const sourceBox = modal.querySelector('#create-source');
    const typeBox = modal.querySelector('#create-type');
    const sourceHint = modal.querySelector('#source-hint');
    sourceBox.addEventListener('click', e => {
      const btn = e.target.closest('[data-source]');
      if (!btn) return;
      source = btn.dataset.source;
      sourceBox.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      sourceHint.textContent = S.source(source).title + ' · ' + S.source(source).note;
    });
    typeBox.addEventListener('click', e => {
      const btn = e.target.closest('[data-type]');
      if (!btn) return;
      type = btn.dataset.type;
      typeBox.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('active', b === btn));
    });
    const fields = [
      { id: 'c-client', key: 'client' },
      { id: 'c-phone', key: 'phone' },
      { id: 'c-address', key: 'address' }
    ];
    fields.forEach(f => {
      const input = modal.querySelector('#' + f.id);
      input.addEventListener('input', () => input.closest('.field').classList.remove('invalid'));
    });
    modal.querySelector('#create-form').addEventListener('submit', e => {
      e.preventDefault();
      hideFormError('create-error');
      const values = {};
      let firstBad = null;
      fields.forEach(f => {
        const input = modal.querySelector('#' + f.id);
        const val = input.value.trim();
        values[f.key] = val;
        if (!val) {
          input.closest('.field').classList.add('invalid');
          if (!firstBad) firstBad = input;
        } else {
          input.closest('.field').classList.remove('invalid');
        }
      });
      if (firstBad) {
        formError('create-error', 'Заполните обязательные поля: клиент, телефон, адрес.');
        firstBad.focus();
        return;
      }
      const num = S.nextRequestNumber(state);
      state.seq = (state.seq || 0) + 1;
      const request = {
        id: S.uid(),
        num,
        source,
        type,
        client: values.client,
        phone: values.phone,
        address: values.address,
        comment: modal.querySelector('#c-comment').value.trim(),
        status: 'new',
        manager: role().name,
        createdAt: nowIso(),
        comments: []
      };
      state.requests.unshift(request);
      S.addLog(state, {
        request,
        actor: actor(),
        action: 'Заявка создана',
        from: '',
        to: 'Новая',
        note: 'Источник: ' + S.source(source).title + ' · ' + S.source(source).note
      });
      S.save(state);
      closeModal();
      if (!allowedViews().includes('board')) view = allowedViews()[0];
      else view = 'board';
      search = '';
      searchInput.value = '';
      sourceFilter = 'all';
      renderAll();
      showToast('ok', 'Заявка ' + num + ' принята', S.source(source).title + ' → в БД и на доске. Уведомление менеджеру отправлено в Telegram.');
    });
  }

  /* ------------------------------------------------------------
     Excel-реестр, журнал, сводка — выгрузки
     ------------------------------------------------------------ */
  function exportRegistry(kind) {
    const rows = registryData();
    if (!rows.length) {
      showToast('warn', 'Реестр пуст', 'Договоров ещё нет — переведите заявку в статус «Договор».');
      return;
    }
    if (kind === 'csv') {
      downloadBlob(window.RegistryXlsx.buildCsv(rows), 'Реестр_DoorFlow_' + fileStamp() + '.csv');
      showToast('ok', 'CSV готов', rows.length + ' строк · разделитель «;» · для Excel и Google Sheets.');
      return;
    }
    const sum = rows.reduce((acc, r) => acc + r.amount, 0);
    const blob = window.RegistryXlsx.build(rows, {
      subtitle: 'Сформирован ' + fmtDT(nowIso()) + ' · заявок: ' + rows.length + ' · сумма с НДС: ' + money(sum)
    });
    downloadBlob(blob, 'Реестр_DoorFlow_' + fileStamp() + '.xlsx');
    showToast('ok', 'Excel-реестр скачан', rows.length + ' строк · колонки: номер, дата, клиент, адрес, тип, статус, бригада, договор, сумма с НДС, оплата.');
  }
  function exportLogCsv() {
    if (!state.log.length) {
      showToast('warn', 'Журнал пуст', 'Пока нет ни одного события.');
      return;
    }
    const head = ['Когда', 'Кто', 'Заявка', 'Действие', 'Было', 'Стало', 'Комментарий'];
    const lines = [head].concat(state.log.map(l => [
      fmtDT(l.at), l.actor, l.requestNum || '', l.action, l.from || '', l.to || '', l.note || ''
    ])).map(cells => cells.map(c => {
      const s = String(c == null ? '' : c);
      return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(';')).join('\r\n');
    downloadBlob(new Blob(['\ufeff' + lines], { type: 'text/csv;charset=utf-8' }), 'Журнал_DoorFlow_' + fileStamp() + '.csv');
    showToast('ok', 'Журнал скачан', state.log.length + ' записей · полный список изменений для проверки.');
  }
  function copyText(text, okTitle) {
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) { /* ignore */ }
      ta.remove();
      showToast('ok', okTitle, 'Текст скопирован в буфер обмена.');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast('ok', okTitle, 'Текст скопирован в буфер обмена.'), fallback);
    } else {
      fallback();
    }
  }
  function handleAction(act) {
    if (act === 'send-registry') {
      const rows = registryData();
      if (!rows.length) {
        showToast('warn', 'Реестр пуст', 'Нечего отправлять бухгалтеру.');
        return;
      }
      S.addLog(state, {
        actor: actor(),
        action: 'Реестр отправлен бухгалтеру',
        note: rows.length + ' строк · ' + money(rows.reduce((a, r) => a + r.amount, 0))
      });
      S.save(state);
      exportRegistry('xlsx');
      showToast('ok', 'Реестр отправлен', 'В реальной системе письмо уходит бухгалтеру в Telegram по понедельникам в 09:00. В MVP файл скачан и событие записано в журнал.', 6200);
      setTimeout(() => renderAll(true), 400);
      return;
    }
    if (act === 'send-summary') {
      const msg = summaryMessage(summaryData());
      S.addLog(state, { actor: actor(), action: 'Сводка отправлена руководителю', note: 'Telegram · 6 показателей за 24 ч' });
      S.save(state);
      renderAll(true);
      showToast('ok', 'Сводка отправлена', 'В Telegram руководителю ушло одно сообщение:\n' + msg, 8000);
      return;
    }
    if (act === 'copy-summary') {
      copyText(summaryMessage(summaryData()), 'Сводка скопирована');
      return;
    }
    if (act === 'export-log') {
      exportLogCsv();
    }
    if (act === 'clear-filters') {
      search = '';
      searchInput.value = '';
      sourceFilter = 'all';
      renderMain();
    }
  }

  /* ------------------------------------------------------------
     Данные и резервная копия
     ------------------------------------------------------------ */
  function openDataModal() {
    closeModal();
    const content = `<div class="modal-head">
      <div>
        <div class="chip-row"><span class="chip" style="background:#f8fafc;color:#475569;border:1px solid var(--line)">MVP · без сервера</span></div>
        <h2>Данные и резервная копия</h2>
        <p class="modal-sub">Заявки, журнал и роль хранятся в localStorage этого браузера</p>
      </div>
      <button class="modal-close" type="button" data-close aria-label="Закрыть">${ico('x')}</button>
    </div>
    <div class="modal-body">
      <div class="data-actions">
        <button class="data-action" type="button" data-data="backup">
          <span class="da-ico">${ico('download')}</span>
          <span><b>Скачать резервную копию (JSON)</b><span>${state.requests.length} ${plural(state.requests.length, 'заявка', 'заявки', 'заявок')} · ${state.log.length} ${plural(state.log.length, 'запись', 'записи', 'записей')} журнала · полный слепок состояния</span></span>
          <span class="da-arrow">${ico('chevronRight')}</span>
        </button>
        <button class="data-action" type="button" data-data="registry">
          <span class="da-ico">${ico('file')}</span>
          <span><b>Скачать реестр для бухгалтера (.xlsx)</b><span>Только статусы «Договор» и «Оплачено» · реальный Excel-файл</span></span>
          <span class="da-arrow">${ico('chevronRight')}</span>
        </button>
        <button class="data-action" type="button" data-data="log">
          <span class="da-ico">${ico('history')}</span>
          <span><b>Скачать журнал изменений (CSV)</b><span>Все события: кто, когда, что было → что стало</span></span>
          <span class="da-arrow">${ico('chevronRight')}</span>
        </button>
        <label class="data-action">
          <span class="da-ico">${ico('upload')}</span>
          <span><b>Загрузить резервную копию (JSON)</b><span>Восстановление заявок и журнала из файла</span></span>
          <span class="da-arrow">${ico('chevronRight')}</span>
          <input type="file" id="import-file" accept="application/json,.json">
        </label>
        <button class="data-action danger" type="button" data-data="reset">
          <span class="da-ico">${ico('refresh')}</span>
          <span><b>Сбросить демо-данные</b><span>Вернуть 7 стартовых заявок T-001…T-007 и исходный журнал</span></span>
          <span class="da-arrow">${ico('chevronRight')}</span>
        </button>
      </div>
      <div class="form-error" id="data-error"></div>
      <p class="data-note">В финальной системе данные лежат в PostgreSQL, файлы — на сервере, а уведомления отправляются в Telegram. В этом MVP всё работает автономно в браузере: резервная копия заменяет <code>pg_dump</code>, а импорт — восстановление из дампа.</p>
    </div>
    <div class="modal-foot"><span class="hint">Роль: ${esc(role().title)} · ${esc(role().name)}</span><span class="spacer"></span><button class="btn" type="button" data-close>Закрыть</button></div>`;
    const modal = showModal(content, { narrow: true, focus: false });

    modal.addEventListener('click', e => {
      const btn = e.target.closest('[data-data]');
      if (!btn) return;
      const kind = btn.dataset.data;
      if (kind === 'backup') {
        downloadBlob(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), 'DoorFlow_backup_' + fileStamp() + '.json');
        showToast('ok', 'Резервная копия скачана', 'Файл JSON содержит заявки, журнал и выбранную роль.');
      } else if (kind === 'registry') {
        exportRegistry('xlsx');
      } else if (kind === 'log') {
        exportLogCsv();
      } else if (kind === 'reset') {
        const ok = window.confirm('Сбросить все данные и вернуть 7 демо-заявок? Текущие изменения будут потеряны.');
        if (!ok) return;
        state = S.reset();
        const allowed = allowedViews();
        if (!allowed.includes(view)) view = allowed[0];
        search = '';
        searchInput.value = '';
        sourceFilter = 'all';
        closeModal();
        renderAll();
        showToast('ok', 'Демо-данные восстановлены', 'Заявки T-001…T-007 и журнал на месте. Нумерация заявок продолжается с T-008.');
      }
    });
    const fileInput = modal.querySelector('#import-file');
    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || !Array.isArray(parsed.requests) || !parsed.requests.length) {
            throw new Error('bad structure');
          }
          parsed.log = Array.isArray(parsed.log) ? parsed.log : [];
          parsed.alertsSeen = Array.isArray(parsed.alertsSeen) ? parsed.alertsSeen : [];
          if (!S.ROLES.some(r => r.id === parsed.roleId)) parsed.roleId = 'mgr-svetlana';
          if (typeof parsed.seq !== 'number') parsed.seq = parsed.requests.length;
          state = parsed;
          S.save(state);
          const allowed = allowedViews();
          if (!allowed.includes(view)) view = allowed[0];
          search = '';
          searchInput.value = '';
          sourceFilter = 'all';
          closeModal();
          renderAll();
          showToast('ok', 'Копия загружена', state.requests.length + ' заявок и ' + state.log.length + ' записей журнала восстановлены.');
        } catch (err) {
          formError('data-error', 'Не удалось прочитать файл: нужен JSON-дамп DoorFlow с массивом requests.');
          fileInput.value = '';
        }
      };
      reader.readAsText(file);
    });
  }

  /* ------------------------------------------------------------
     Запуск
     ------------------------------------------------------------ */
  function boot() {
    const allowed = allowedViews();
    if (!allowed.includes(view)) view = allowed[0];
    renderAll();
    setTimeout(() => {
      const overdue = overdueRequests();
      if (overdue.length && (isManager() || isDirector())) {
        showToast('warn', 'Просрочен перезвон', overdue.map(r => r.num + ' · ' + r.client + ' — ' + minutesSince(r.createdAt) + ' мин').join('\n'), 7000);
      } else {
        showToast('info', 'Демо-режим DoorFlow', 'Переключите роль в правом верхнем углу: менеджер, замерщик, бухгалтер или руководитель.', 6000);
      }
    }, 800);
  }
  boot();
})();
