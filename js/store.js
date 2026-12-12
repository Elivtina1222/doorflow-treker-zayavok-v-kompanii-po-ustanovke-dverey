/* ============================================================
   DoorFlow — данные, роли и бизнес-справочники
   ТЗ: система учёта заявок компании по установке дверей
   ============================================================ */
(function () {
  'use strict';

  const STORAGE_KEY = 'doorflow.tracker.v1';

  const STATUSES = [
    { id: 'new',              title: 'Новая',           short: 'Новая',           color: '#ef4444', soft: '#fef2f2', note: 'Заявка поступила из источника' },
    { id: 'called',           title: 'Позвонили',       short: 'Позвонили',       color: '#f59e0b', soft: '#fffbeb', note: 'Менеджер связался с клиентом' },
    { id: 'measure_scheduled',title: 'Замер назначен',  short: 'Замер назначен',  color: '#3b82f6', soft: '#eff6ff', note: 'Заявка стоит в окне замерщика' },
    { id: 'measured',         title: 'Замер сделан',    short: 'Замер сделан',    color: '#6366f1', soft: '#eef2ff', note: 'Замер выполнен, нужна бригада' },
    { id: 'installing',       title: 'Установка',       short: 'Установка',       color: '#8b5cf6', soft: '#f5f3ff', note: 'Задание передано бригаде' },
    { id: 'contract',         title: 'Договор',         short: 'Договор',         color: '#0ea5e9', soft: '#f0f9ff', note: 'Договор оформлен, ждёт оплату' },
    { id: 'paid',             title: 'Оплачено',        short: 'Оплачено',        color: '#10b981', soft: '#ecfdf5', note: 'Оплата поступила на расчётный счёт' }
  ];

  const STATUS_ORDER = STATUSES.map(s => s.id);

  const SOURCES = {
    site:     { id: 'site',     title: 'Сайт',     note: 'Tilda · POST /webhook/site', color: '#2563eb', soft: '#eff6ff', mark: 'С' },
    avito:    { id: 'avito',    title: 'Авито',    note: 'IMAP-парсер почты',          color: '#0f9d58', soft: '#ecfdf5', mark: 'А' },
    phone:    { id: 'phone',    title: 'Телефон',  note: 'АТС Ростелеком · webhook',   color: '#7c3aed', soft: '#f5f3ff', mark: 'Т' },
    whatsapp: { id: 'whatsapp', title: 'WhatsApp', note: 'WhatsApp Business API',      color: '#16a34a', soft: '#f0fdf4', mark: 'W' }
  };

  const WINDOWS = ['09:00–11:00', '11:00–13:00', '14:00–16:00', '16:00–18:00'];

  /* Окна установки: 2 смены на бригаду, воскресенье — выходной у всех бригад. */
  const INSTALL_WINDOWS = ['09:00–13:00', '14:00–18:00'];

  const MEASURERS = [
    { name: 'Пётр',     tg: '@Pyotr', initials: 'ПТ', color: '#7c3aed' },
    { name: 'Татьяна',  tg: '@Tat',   initials: 'ТТ', color: '#a855f7' }
  ];

  const MANAGERS = [
    { name: 'Светлана', tg: '@Svet', initials: 'СВ', color: '#2563eb' },
    { name: 'Анастасия', tg: '@Nast', initials: 'АН', color: '#0ea5e9' }
  ];

  const BRIGADES = [
    'Бригада №1 · Григор',
    'Бригада №2 · Игорь',
    'Бригада №3 · Алексей',
    'Бригада №4 · Сергей',
    'Бригада №5 · Дмитрий',
    'Бригада №6 · Павел',
    'Бригада №7 · Роман'
  ];

  const ROLES = [
    { id: 'mgr-svetlana', role: 'manager',    name: 'Светлана',  title: 'Менеджер',     tg: '@Svet',  initials: 'СВ', color: '#2563eb' },
    { id: 'mgr-anastasia',role: 'manager',    name: 'Анастасия', title: 'Менеджер',     tg: '@Nast',  initials: 'АН', color: '#0ea5e9' },
    { id: 'meas-petr',    role: 'measurer',   name: 'Пётр',      title: 'Замерщик',     tg: '@Pyotr', initials: 'ПТ', color: '#7c3aed' },
    { id: 'meas-tatiana', role: 'measurer',   name: 'Татьяна',   title: 'Замерщик',     tg: '@Tat',   initials: 'ТТ', color: '#a855f7' },
    { id: 'accountant',   role: 'accountant', name: 'Ольга',     title: 'Бухгалтер',    tg: '@Buh',   initials: 'ОЛ', color: '#059669' },
    { id: 'director',     role: 'director',   name: 'Сергей',    title: 'Руководитель', tg: '@Boss',  initials: 'СР', color: '#b45309' }
  ];

  const ROLE_VIEWS = {
    manager: ['board', 'calendar', 'registry', 'summary', 'log'],
    measurer: ['calendar'],
    accountant: ['registry'],
    director: ['summary']
  };

  const ACTOR_LABEL = {
    manager: 'менеджер',
    measurer: 'замерщик',
    accountant: 'бухгалтер',
    director: 'руководитель'
  };

  /* ---------- helpers ---------- */
  const pad2 = n => String(n).padStart(2, '0');
  const localDay = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const dayShift = n => { const d = new Date(); d.setDate(d.getDate() + n); return localDay(d); };
  /* Воскресенье — выходной у всех бригад (правило компании). */
  const isDayOff = dateIso => {
    const d = new Date(dateIso + 'T12:00:00');
    return !isNaN(d) && d.getDay() === 0;
  };
  const minutesAgo = m => new Date(Date.now() - m * 60 * 1000).toISOString();
  const hoursAgo = h => new Date(Date.now() - h * 3600 * 1000).toISOString();
  const daysAgo = d => new Date(Date.now() - d * 24 * 3600 * 1000).toISOString();
  const uid = () => 'r' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

  const statusIndex = id => STATUS_ORDER.indexOf(id);
  const statusTitle = id => (STATUSES.find(s => s.id === id) || {}).title || id;
  const source = id => SOURCES[id] || SOURCES.site;

  function nextRequestNumber(s) {
    return 'T-' + String((s.seq || 0) + 1).padStart(3, '0');
  }

  function nextContractNumber(s, year) {
    const y = String(year || new Date().getFullYear());
    let max = 0;
    (s.requests || []).forEach(r => {
      if (!r.contract || !r.contract.number) return;
      const m = /^(\d{4})-(\d+)$/.exec(r.contract.number);
      if (m && m[1] === y) max = Math.max(max, parseInt(m[2], 10) || 0);
    });
    return `${y}-${String(max + 1).padStart(3, '0')}`;
  }

  function addLog(s, entry) {
    s.log = s.log || [];
    s.log.unshift({
      id: uid(),
      at: entry.at || new Date().toISOString(),
      requestId: entry.request ? entry.request.id : (entry.requestId || null),
      requestNum: entry.request ? entry.request.num : (entry.requestNum || ''),
      actor: entry.actor || 'Система',
      action: entry.action || 'Изменение',
      from: entry.from || '',
      to: entry.to || '',
      note: entry.note || ''
    });
    if (s.log.length > 1500) s.log.length = 1500;
  }

  function logAt(s, at, request, actor, action, from, to, note) {
    addLog(s, { at, request, actor, action, from, to, note });
  }

  /* ---------- seed ---------- */
  function seedState() {
    const s = {
      version: 1,
      seq: 7,
      roleId: 'mgr-svetlana',
      requests: [],
      log: [],
      seededAt: new Date().toISOString(),
      alertsSeen: []
    };

    const tomorrow = dayShift(1);
    const today = dayShift(0);

    const base = [
      {
        id: 'seed-1', num: 'T-001', source: 'site', type: 'measure',
        client: 'Анна Кузнецова', phone: '+7 (912) 345-67-89',
        address: 'ул. Ленина, 42, кв. 15',
        comment: 'Нужен замер межкомнатных дверей, 4 шт. Клиент просит перезвонить после 15:00.',
        status: 'new', manager: 'Светлана', createdAt: minutesAgo(28),
        comments: [{ id: 'c1', at: minutesAgo(26), author: 'Светлана', text: 'Перезвонить после 15:00 — клиент на совещании.' }]
      },
      {
        id: 'seed-2', num: 'T-002', source: 'avito', type: 'install',
        client: 'Дмитрий Орлов', phone: '+7 (903) 118-22-04',
        address: 'ул. Гагарина, 7',
        comment: 'Установка входной двери. Прислал фото проёма в переписке на Авито.',
        status: 'called', manager: 'Анастасия', createdAt: hoursAgo(2), calledAt: minutesAgo(95),
        comments: []
      },
      {
        id: 'seed-3', num: 'T-003', source: 'phone', type: 'measure',
        client: 'Марина Соколова', phone: '+7 (921) 774-19-63',
        address: 'пр-т Мира, 118, кв. 76',
        comment: 'Пропущенный звонок с АТС — перезвонили, нужен замер после ремонта.',
        status: 'measure_scheduled', manager: 'Светлана', createdAt: hoursAgo(26),
        calledAt: hoursAgo(25),
        slot: { date: tomorrow, window: '09:00–11:00', measurer: 'Пётр' },
        slotConfirmed: true, slotConfirmedAt: hoursAgo(24),
        comments: [{ id: 'c2', at: hoursAgo(24), author: 'Светлана', text: 'Замерщик подтвердил окно в Telegram.' }]
      },
      {
        id: 'seed-4', num: 'T-004', source: 'whatsapp', type: 'install',
        client: 'Игорь Лебедев', phone: '+7 (916) 502-88-31',
        address: 'ул. Садовая, 3',
        comment: 'Установка двух межкомнатных дверей. Замер выполнен, нужна бригада.',
        status: 'measured', manager: 'Анастасия', createdAt: daysAgo(2),
        calledAt: daysAgo(2), measuredAt: hoursAgo(3),
        slot: { date: today, window: '09:00–11:00', measurer: 'Татьяна' },
        slotConfirmed: true, slotConfirmedAt: daysAgo(1),
        comments: []
      },
      {
        id: 'seed-5', num: 'T-005', source: 'site', type: 'install',
        client: 'Ольга Смирнова', phone: '+7 (905) 441-70-12',
        address: 'ул. Центральная, 21',
        comment: 'Замена входной двери. Клиент просит не раньше 16:00.',
        status: 'installing', manager: 'Светлана', createdAt: daysAgo(5),
        calledAt: daysAgo(5), measuredAt: daysAgo(3),
        slot: { date: daysAgo(3).slice(0, 10), window: '14:00–16:00', measurer: 'Пётр' },
        slotConfirmed: true, slotConfirmedAt: daysAgo(4),
        brigade: 'Бригада №3 · Алексей', installSlot: { date: today, window: '14:00–18:00' },
        brigadeAssignedAt: minutesAgo(12), brigadeConfirmed: false,
        comments: [{ id: 'c3', at: minutesAgo(11), author: 'Светлана', text: 'Бригаде отправлены адрес, телефон и время окна в Telegram.' }]
      },
      {
        id: 'seed-6', num: 'T-006', source: 'phone', type: 'install',
        client: 'Алексей Фёдоров', phone: '+7 (926) 233-90-77',
        address: 'ул. Северная, 9, кв. 4',
        comment: '3 межкомнатные двери + входная. Договор подписан.',
        status: 'contract', manager: 'Анастасия', createdAt: daysAgo(6),
        calledAt: daysAgo(6), measuredAt: daysAgo(4),
        slot: { date: daysAgo(4).slice(0, 10), window: '11:00–13:00', measurer: 'Татьяна' },
        slotConfirmed: true, slotConfirmedAt: daysAgo(5),
        brigade: 'Бригада №1 · Григор', installSlot: { date: daysAgo(1).slice(0, 10), window: '09:00–13:00' },
        brigadeAssignedAt: daysAgo(2), brigadeConfirmed: true,
        installedAt: hoursAgo(20),
        contract: { number: '2026-001', amount: 84500, date: today },
        contractCreatedAt: hoursAgo(2),
        comments: []
      },
      {
        id: 'seed-7', num: 'T-007', source: 'avito', type: 'install',
        client: 'Наталья Ким', phone: '+7 (917) 801-45-29',
        address: 'ул. Речная, 14',
        comment: 'Установка после замера. Оплата по счёту, поступила на расчётный счёт.',
        status: 'paid', manager: 'Светлана', createdAt: daysAgo(9),
        calledAt: daysAgo(9), measuredAt: daysAgo(6),
        slot: { date: daysAgo(6).slice(0, 10), window: '16:00–18:00', measurer: 'Пётр' },
        slotConfirmed: true, slotConfirmedAt: daysAgo(7),
        brigade: 'Бригада №2 · Игорь', installSlot: { date: daysAgo(3).slice(0, 10), window: '09:00–13:00' },
        brigadeAssignedAt: daysAgo(3), brigadeConfirmed: true,
        installedAt: daysAgo(3),
        contract: { number: '2026-002', amount: 132000, date: daysAgo(5).slice(0, 10) },
        contractCreatedAt: daysAgo(4),
        paidAt: hoursAgo(5),
        comments: [{ id: 'c4', at: hoursAgo(5), author: 'Ольга', text: 'Оплата 132 000 ₽ поступила на расчётный счёт.' }]
      }
    ];

    s.requests = base;

    /* журнал — каждое изменение статуса, назначение и перенос */
    logAt(s, hoursAgo(9.2), base[6], 'Светлана (менеджер)', 'Заявка создана', '', 'Новая', 'Источник: Авито (IMAP-парсер)');
    logAt(s, daysAgo(9).slice(0, 10) + 'T09:14:00', base[6], 'Светлана (менеджер)', 'Статус изменён', 'Новая', 'Позвонили', 'Клиент подтвердил замер');
    logAt(s, daysAgo(7), base[6], 'Светлана (менеджер)', 'Назначен замер', 'Позвонили', 'Замер назначен', 'Пётр · 16:00–18:00');
    logAt(s, daysAgo(6), base[6], 'Пётр (замерщик)', 'Замер выполнен', 'Замер назначен', 'Замер сделан', '');
    logAt(s, daysAgo(3), base[6], 'Светлана (менеджер)', 'Назначена бригада', 'Замер сделан', 'Установка', 'Бригада №2 · Игорь');
    logAt(s, daysAgo(4), base[6], 'Анастасия (менеджер)', 'Оформлен договор', 'Установка', 'Договор', '2026-002 · 132 000 ₽');
    logAt(s, hoursAgo(5), base[6], 'Ольга (бухгалтер)', 'Оплата зафиксирована', 'Договор', 'Оплачено', '132 000 ₽ на расчётный счёт');

    logAt(s, daysAgo(6), base[5], 'Анастасия (менеджер)', 'Заявка создана', '', 'Новая', 'Источник: Телефон (АТС)');
    logAt(s, daysAgo(6), base[5], 'Анастасия (менеджер)', 'Статус изменён', 'Новая', 'Позвонили', '');
    logAt(s, daysAgo(5), base[5], 'Анастасия (менеджер)', 'Назначен замер', 'Позвонили', 'Замер назначен', 'Татьяна · 11:00–13:00');
    logAt(s, daysAgo(4), base[5], 'Татьяна (замерщик)', 'Замер выполнен', 'Замер назначен', 'Замер сделан', '');
    logAt(s, daysAgo(2), base[5], 'Анастасия (менеджер)', 'Назначена бригада', 'Замер сделан', 'Установка', 'Бригада №1 · Григор');
    logAt(s, hoursAgo(2), base[5], 'Анастасия (менеджер)', 'Оформлен договор', 'Установка', 'Договор', '2026-001 · 84 500 ₽');

    logAt(s, daysAgo(5), base[4], 'Светлана (менеджер)', 'Заявка создана', '', 'Новая', 'Источник: Сайт (Tilda)');
    logAt(s, daysAgo(5), base[4], 'Светлана (менеджер)', 'Статус изменён', 'Новая', 'Позвонили', '');
    logAt(s, daysAgo(4), base[4], 'Светлана (менеджер)', 'Назначен замер', 'Позвонили', 'Замер назначен', 'Пётр · 14:00–16:00');
    logAt(s, daysAgo(3), base[4], 'Пётр (замерщик)', 'Замер выполнен', 'Замер назначен', 'Замер сделан', '');
    logAt(s, minutesAgo(12), base[4], 'Светлана (менеджер)', 'Назначена бригада', 'Замер сделан', 'Установка', 'Бригада №3 · Алексей · 14:00–18:00');

    logAt(s, daysAgo(2), base[3], 'Анастасия (менеджер)', 'Заявка создана', '', 'Новая', 'Источник: WhatsApp Business API');
    logAt(s, daysAgo(2), base[3], 'Анастасия (менеджер)', 'Статус изменён', 'Новая', 'Позвонили', '');
    logAt(s, daysAgo(1), base[3], 'Анастасия (менеджер)', 'Назначен замер', 'Позвонили', 'Замер назначен', 'Татьяна · 09:00–11:00');
    logAt(s, hoursAgo(3), base[3], 'Татьяна (замерщик)', 'Замер выполнен', 'Замер назначен', 'Замер сделан', 'Замер выполнен, ожидает бригаду');

    logAt(s, hoursAgo(26), base[2], 'Светлана (менеджер)', 'Заявка создана', '', 'Новая', 'Пропущенный звонок АТС Ростелеком');
    logAt(s, hoursAgo(25), base[2], 'Светлана (менеджер)', 'Статус изменён', 'Новая', 'Позвонили', 'Перезвонили клиенту');
    logAt(s, hoursAgo(24), base[2], 'Светлана (менеджер)', 'Назначен замер', 'Позвонили', 'Замер назначен', 'Пётр · завтра 09:00–11:00');
    logAt(s, hoursAgo(23), base[2], 'Пётр (замерщик)', 'Слот подтверждён в Telegram', 'Замер назначен', 'Замер назначен', 'Окно 09:00–11:00');

    logAt(s, hoursAgo(2), base[1], 'Анастасия (менеджер)', 'Заявка создана', '', 'Новая', 'Источник: Авито');
    logAt(s, minutesAgo(95), base[1], 'Анастасия (менеджер)', 'Статус изменён', 'Новая', 'Позвонили', 'Клиент готов к замеру');

    logAt(s, minutesAgo(28), base[0], 'Светлана (менеджер)', 'Заявка создана', '', 'Новая', 'Источник: Сайт (Tilda) · webhook');
    logAt(s, minutesAgo(26), base[0], 'Светлана (менеджер)', 'Комментарий', '', '', 'Перезвонить после 15:00');

    s.log.sort((a, b) => new Date(b.at) - new Date(a.at));
    return s;
  }

  /* ---------- persistence ---------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.requests)) {
          parsed.log = Array.isArray(parsed.log) ? parsed.log : [];
          parsed.alertsSeen = Array.isArray(parsed.alertsSeen) ? parsed.alertsSeen : [];
          if (!ROLES.some(r => r.id === parsed.roleId)) parsed.roleId = 'mgr-svetlana';
          return parsed;
        }
      }
    } catch (err) {
      console.warn('DoorFlow: не удалось прочитать localStorage', err);
    }
    const fresh = seedState();
    save(fresh);
    return fresh;
  }

  function save(s) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch (err) {
      console.warn('DoorFlow: не удалось сохранить данные', err);
    }
  }

  function reset() {
    const fresh = seedState();
    save(fresh);
    return fresh;
  }

  window.Store = {
    STORAGE_KEY,
    STATUSES,
    STATUS_ORDER,
    SOURCES,
    WINDOWS,
    INSTALL_WINDOWS,
    MEASURERS,
    MANAGERS,
    BRIGADES,
    ROLES,
    ROLE_VIEWS,
    ACTOR_LABEL,
    statusIndex,
    statusTitle,
    source,
    nextRequestNumber,
    nextContractNumber,
    addLog,
    load,
    save,
    reset,
    seedState,
    uid,
    dayShift,
    isDayOff
  };
})();
