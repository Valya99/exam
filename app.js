(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);

  const flag = (inner) =>
    'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 13">' + inner + '</svg>');

  const FLAGS = {
    en: flag(
      '<rect width="18" height="13" fill="#fff"/>' +
      [0, 2, 4, 6, 8, 10, 12].map((y) => '<rect y="' + y + '" width="18" height="1" fill="#d22f3f"/>').join('') +
      '<rect width="7.6" height="7" fill="#3c3b6e"/>'),
    bg: flag(
      '<rect width="18" height="13" fill="#fff"/>' +
      '<rect y="4.33" width="18" height="4.34" fill="#00966e"/>' +
      '<rect y="8.67" width="18" height="4.33" fill="#d62612"/>')
  };

  const I18N = {
    en: {
      language: 'Language', currency: 'Currency', start: 'Campaign Start', end: 'Campaign End',
      revenue: 'Total Revenue', aov: 'Avg. Order Value', prospects: 'Prospects', leads: 'Leads',
      customers: 'Customers', leadRate: 'Lead Response Rate', prospectRate: 'Prospect Response Rate',
      months: 'Months', people: 'people', month: 'Month',
      monthNames: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    },
    bg: {
      language: 'Език', currency: 'Валута', start: 'Начало на кампанията', end: 'Край на кампанията',
      revenue: 'Общ оборот', aov: 'Средна стойност на поръчката', prospects: 'Контакти',
      leads: 'Потенциални клиенти', customers: 'Клиенти',
      leadRate: 'Процент на отговорите от потенциални клиенти',
      prospectRate: 'Процент на отговорите от контакти',
      months: 'Месеци', people: 'души', month: 'Месец',
      monthNames: ['яну', 'фев', 'мар', 'апр', 'май', 'юни', 'юли', 'авг', 'сеп', 'окт', 'ное', 'дек']
    }
  };

  const LANGUAGES = [
    { value: 'en', label: 'English', flag: FLAGS.en },
    { value: 'bg', label: 'Български', flag: FLAGS.bg }
  ];

  const CURRENCIES = {
    en: [
      { value: 'USD', symbol: '$', label: 'US Dollar' },
      { value: 'EUR', symbol: '€', label: 'Euro' },
      { value: 'GBP', symbol: '£', label: 'British Pound' },
      { value: 'BGN', symbol: 'лв', label: 'Bulgarian Lev' }
    ],
    bg: [
      { value: 'USD', symbol: '$', label: 'Щатски долар' },
      { value: 'EUR', symbol: '€', label: 'Евро' },
      { value: 'GBP', symbol: '£', label: 'Британска лира' },
      { value: 'BGN', symbol: 'лв', label: 'Български лев' }
    ]
  };

  const state = {
    lang: 'en',
    currency: 'USD',
    start: '2026-05-08',
    end: '2026-11-04',
    leadRate: 40,
    prospectRate: 20,
    active: null
  };

  /* ---------- helpers ---------- */

  const t = () => I18N[state.lang];
  const pad = (n) => String(n).padStart(2, '0');

  function formatDate(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return '';
    return m[3] + '-' + t().monthNames[Number(m[2]) - 1] + '-' + m[1];
  }

  function monthCount() {
    const s = Date.parse(state.start);
    const e = Date.parse(state.end);
    if (isNaN(s) || isNaN(e) || e <= s) return 1;
    const months = Math.round((e - s) / 86400000 / 30.4375);
    return Math.min(36, Math.max(1, months));
  }

  const trimPct = (v) => String(Math.round(v * 10) / 10) + '%';

  function calculate() {
    const revenue = Math.max(0, parseFloat($('revenue').value) || 0);
    const aov = Math.max(0, parseFloat($('aov').value) || 0);
    const customers = aov > 0 ? revenue / aov : 0;
    const leads = customers * 100 / state.leadRate;
    const prospects = leads * 100 / state.prospectRate;
    return { customers, leads, prospects };
  }

  function niceStep(max, pxPerUnit) {
    const raw = max / 6;
    const pow = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))));
    const candidates = [];
    [0.1, 1, 10].forEach((k) => [1, 2, 5].forEach((m) => candidates.push(m * pow * k)));
    const usable = candidates.filter((c) => c >= 1 && c * pxPerUnit >= 56).sort((a, b) => a - b);
    if (!usable.length) return Math.max(1, Math.ceil(56 / pxPerUnit));
    return usable.reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a));
  }

  function el(name, attrs, text) {
    const node = document.createElementNS(SVG_NS, name);
    Object.keys(attrs || {}).forEach((k) => node.setAttribute(k, attrs[k]));
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* ---------- chart ---------- */

  let lastData = null;

  function renderChart(data) {
    lastData = data;
    const svg = $('chart-svg');
    svg.textContent = '';

    const box = $('chart');
    const W = Math.max(240, box.clientWidth);
    const H = Math.max(240, box.clientHeight);
    const CH = { left: 44, top: 37, axisY: H - 51 };
    CH.width = Math.max(120, W - CH.left - 38);
    CH.bandTotal = CH.axisY - CH.top - 9;
    CH.bandFirst = CH.top + 3.75;
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    const n = monthCount();
    const max = Math.max(1, Math.ceil(data.prospects - 1e-9));
    const x = (v) => CH.left + (v / max) * CH.width;
    const pitch = CH.bandTotal / n;
    const barH = Math.min(47, pitch * 0.91);
    const centerY = (i) => CH.bandFirst + pitch * (i + 0.5);

    const step = niceStep(max, CH.width / max);
    for (let v = 0; v <= max; v += step) {
      const px = x(v);
      svg.appendChild(el('line', { class: 'grid', x1: px, x2: px, y1: CH.top, y2: CH.axisY }));
      svg.appendChild(el('line', { class: 'tick', x1: px, x2: px, y1: CH.axisY, y2: CH.axisY + 4 }));
      svg.appendChild(el('text', { class: 'tick-label', x: px, y: CH.axisY + 12 }, v + ' ' + t().people));
    }
    svg.appendChild(el('line', { class: 'axis', x1: CH.left, x2: CH.left, y1: CH.top, y2: CH.axisY }));

    const rows = [];
    for (let i = 0; i < n; i++) {
      const f = (i + 1) / n;
      const cy = centerY(i);
      const y = cy - barH / 2;
      const vals = { prospects: data.prospects * f, leads: data.leads * f, customers: data.customers * f };

      svg.appendChild(el('line', { class: 'tick', x1: CH.left - 4, x2: CH.left, y1: cy, y2: cy }));
      svg.appendChild(el('text', { class: 'y-label', x: CH.left - 7, y: cy + 3 }, String(i + 1)));

      ['prospects', 'leads', 'customers'].forEach((key) => {
        svg.appendChild(el('rect', {
          class: 'b-' + key, x: CH.left, y: y,
          width: Math.max(0, x(vals[key]) - CH.left), height: barH
        }));
      });

      const hit = el('rect', { class: 'hit', x: CH.left, y: cy - pitch / 2, width: CH.width + 40, height: pitch });
      hit.addEventListener('mouseenter', () => showTooltip(i));
      hit.addEventListener('mouseleave', () => showTooltip(defaultActive()));
      svg.appendChild(hit);
      rows.push({ vals, cy, midX: x(vals.prospects / 2), width: W });
    }

    const title = el('text', { class: 'axis-title', x: 0, y: 0, transform: 'translate(29 ' + ((CH.top + CH.axisY) / 2 - 10) + ') rotate(-90)' }, t().months);
    svg.appendChild(title);

    renderChart.rows = rows;
    showTooltip(state.active !== null && state.active < n ? state.active : defaultActive());
  }

  function defaultActive() {
    return Math.min(3, monthCount()) - 1;
  }

  function showTooltip(i) {
    state.active = i;
    const tip = $('tooltip');
    const row = renderChart.rows && renderChart.rows[i];
    if (!row) { tip.hidden = true; return; }
    const r = Math.ceil;
    tip.innerHTML =
      '<div>' + t().month + ' #' + (i + 1) + '</div>' +
      '<div>' + t().prospects + ': ' + r(row.vals.prospects - 1e-9) + '</div>' +
      '<div>' + t().leads + ': ' + r(row.vals.leads - 1e-9) + '</div>' +
      '<div>' + t().customers + ': ' + r(row.vals.customers - 1e-9) + '</div>';
    tip.hidden = false;
    const left = Math.max(0, Math.min(row.midX + 6, row.width - tip.offsetWidth));
    tip.style.left = left + 'px';
    tip.style.top = (row.cy - tip.offsetHeight / 2) + 'px';
  }

  /* ---------- cards ---------- */

  function renderCards(data) {
    const ceil = (v) => Math.ceil(v - 1e-9);
    $('v-prospects').textContent = ceil(data.prospects);
    $('v-leads').textContent = ceil(data.leads);
    $('v-customers').textContent = ceil(data.customers);

    const leadPct = data.prospects > 0 ? data.leads / data.prospects * 100 : 0;
    const custPct = data.prospects > 0 ? data.customers / data.prospects * 100 : 0;
    $('p-prospects').textContent = data.prospects > 0 ? '100%' : '0%';
    $('p-leads').textContent = trimPct(leadPct);
    $('p-customers').textContent = trimPct(custPct);
    $('b-prospects').style.width = (data.prospects > 0 ? 100 : 0) + '%';
    $('b-leads').style.width = leadPct + '%';
    $('b-customers').style.width = custPct + '%';
  }

  /* ---------- translations ---------- */

  function applyTexts() {
    const s = t();
    $('lbl-language').textContent = s.language;
    $('lbl-currency').textContent = s.currency;
    $('lbl-start').textContent = s.start;
    $('lbl-end').textContent = s.end;
    $('lbl-revenue').textContent = s.revenue;
    $('lbl-aov').textContent = s.aov;
    $('lbl-lead-rate').textContent = s.leadRate;
    $('lbl-prospect-rate').textContent = s.prospectRate;
    $('t-prospects').textContent = s.prospects;
    $('t-leads').textContent = s.leads;
    $('t-customers').textContent = s.customers;
    $('start-text').value = formatDate(state.start);
    $('end-text').value = formatDate(state.end);
    document.documentElement.lang = state.lang;
    const cur = CURRENCIES[state.lang].find((c) => c.value === state.currency);
    document.querySelectorAll('[data-symbol]').forEach((n) => { n.textContent = cur.symbol; });
  }

  /* ---------- custom select ---------- */

  const CHEVRON =
    '<svg class="chev" viewBox="0 0 10 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5.2 5 2.2l3 3M2 8.8l3 3 3-3"/></svg>';

  function buildSelect(root, getOptions, getValue, onChange, renderLabel) {
    function render() {
      const options = getOptions();
      const current = options.find((o) => o.value === getValue()) || options[0];
      root.innerHTML =
        '<button type="button" class="select-btn" aria-haspopup="listbox">' + renderLabel(current) + CHEVRON + '</button>' +
        '<ul class="select-menu" role="listbox">' +
        options.map((o) => '<li role="option" data-value="' + o.value + '"' + (o.value === current.value ? ' class="active"' : '') + '>' + renderLabel(o) + '</li>').join('') +
        '</ul>';
      root.querySelector('.select-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        const open = !root.classList.contains('open');
        document.querySelectorAll('.select.open').forEach((s) => s.classList.remove('open'));
        root.classList.toggle('open', open);
      });
      root.querySelectorAll('li').forEach((li) =>
        li.addEventListener('click', () => {
          root.classList.remove('open');
          onChange(li.dataset.value);
        }));
    }
    render();
    return render;
  }

  document.addEventListener('click', () =>
    document.querySelectorAll('.select.open').forEach((s) => s.classList.remove('open')));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.select.open').forEach((s) => s.classList.remove('open'));
  });

  const renderLanguage = buildSelect(
    $('language'),
    () => LANGUAGES,
    () => state.lang,
    (v) => { state.lang = v; refresh(true); },
    (o) => '<img class="flag" alt="" src="' + o.flag + '"><span class="label">' + o.label + '</span>'
  );

  const renderCurrency = buildSelect(
    $('currency'),
    () => CURRENCIES[state.lang],
    () => state.currency,
    (v) => { state.currency = v; refresh(true); },
    (o) => '<span class="label">' + o.symbol + ' ' + o.label + '</span>'
  );

  /* ---------- date inputs ---------- */

  ['start', 'end'].forEach((key) => {
    const hidden = $(key);
    const text = $(key + '-text');
    hidden.value = state[key];
    text.addEventListener('click', () => {
      if (typeof hidden.showPicker === 'function') {
        try { hidden.showPicker(); } catch (e) { /* picker unavailable */ }
      }
    });
    hidden.addEventListener('change', () => {
      if (hidden.value) state[key] = hidden.value;
      refresh(false);
    });
  });

  /* ---------- sliders ---------- */

  function setupSlider(id, outId, prop) {
    const root = $(id);
    const out = $(outId);

    function paint() {
      root.style.setProperty('--pct', state[prop] + '%');
      root.setAttribute('aria-valuenow', state[prop]);
      out.textContent = state[prop].toFixed(2) + '%';
    }

    function setFromPointer(e) {
      const rect = root.getBoundingClientRect();
      const v = ((e.clientX - rect.left) / rect.width) * 100;
      state[prop] = Math.min(100, Math.max(1, Math.round(v * 100) / 100));
      paint();
      refresh(false);
    }

    root.addEventListener('pointerdown', (e) => {
      root.setPointerCapture(e.pointerId);
      setFromPointer(e);
      const move = (ev) => setFromPointer(ev);
      const up = () => {
        root.removeEventListener('pointermove', move);
        root.removeEventListener('pointerup', up);
      };
      root.addEventListener('pointermove', move);
      root.addEventListener('pointerup', up);
    });

    root.addEventListener('keydown', (e) => {
      const delta = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
      if (delta === undefined) return;
      e.preventDefault();
      state[prop] = Math.min(100, Math.max(1, state[prop] + delta));
      paint();
      refresh(false);
    });

    paint();
  }

  setupSlider('lead-rate', 'lead-rate-val', 'leadRate');
  setupSlider('prospect-rate', 'prospect-rate-val', 'prospectRate');

  $('revenue').addEventListener('input', () => refresh(false));
  $('aov').addEventListener('input', () => refresh(false));

  /* ---------- main refresh ---------- */

  function refresh(rebuildTexts) {
    if (rebuildTexts) {
      if (!CURRENCIES[state.lang].some((c) => c.value === state.currency)) state.currency = 'USD';
      applyTexts();
      renderLanguage();
      renderCurrency();
    } else {
      $('start-text').value = formatDate(state.start);
      $('end-text').value = formatDate(state.end);
    }
    const data = calculate();
    renderCards(data);
    renderChart(data);
  }

  refresh(true);
  if (window.ResizeObserver) {
    new ResizeObserver(() => { if (lastData) renderChart(lastData); }).observe($('chart'));
  } else {
    window.addEventListener('resize', () => { if (lastData) renderChart(lastData); });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => showTooltip(state.active));
})();
