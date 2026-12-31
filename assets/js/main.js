document.documentElement.classList.add('js');

const menuButton = document.querySelector('.menu-toggle');
const navigation = document.getElementById('site-navigation');
// A narrow screen puts the menu behind the menu button (the same width as in main.css and navigation.css).
const mobile = window.matchMedia('(max-width: 600px)');
const hoverPointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const dropdowns = [...document.querySelectorAll('.nav-dropdown')].map((details) => ({
  details,
  item: details.closest('.nav-item'),
  trigger: details.querySelector('summary'),
  panel: details.querySelector('.mega-menu'),
  openTimer: null,
  closeTimer: null,
}));
let pointerInteraction = false;
let keyboardNavigation = false;
let lastMenuFocus = null;

function cancelTimers(dropdown) {
  clearTimeout(dropdown.openTimer);
  clearTimeout(dropdown.closeTimer);
  dropdown.openTimer = null;
  dropdown.closeTimer = null;
}

function closeDropdown(dropdown) {
  cancelTimers(dropdown);
  dropdown.details.open = false;
}

function closeDropdowns() {
  dropdowns.forEach(closeDropdown);
}

function setMenu(open) {
  document.body.toggleAttribute('data-menu-open', open);
  menuButton?.setAttribute('aria-expanded', String(open));
  if (!open) closeDropdowns();
}

function canHover(event) {
  return !mobile.matches && hoverPointer.matches && event.pointerType === 'mouse';
}

document.addEventListener('pointerdown', () => {
  pointerInteraction = true;
  keyboardNavigation = false;
}, true);
document.addEventListener('pointercancel', () => { pointerInteraction = false; }, true);

menuButton?.addEventListener('click', () => {
  const open = !document.body.hasAttribute('data-menu-open');
  setMenu(open);
  if (open) navigation?.querySelector('a, summary')?.focus();
});

mobile.addEventListener('change', () => {
  const active = document.activeElement;
  // A media-query change can hide and blur a control before this event fires.
  const focus = (active === document.body || active === document.documentElement)
    ? (lastMenuFocus || active) : active;
  const wasInNavigation = navigation?.contains(focus);
  const parentDropdown = dropdowns.find((entry) => entry.item.contains(focus));
  setMenu(false);
  if (mobile.matches && wasInNavigation) menuButton?.focus();
  else if (!mobile.matches && parentDropdown?.panel.contains(focus)) parentDropdown.trigger.focus();
  else if (!mobile.matches && focus === menuButton) navigation?.querySelector('a, summary')?.focus();
});
hoverPointer.addEventListener('change', () => dropdowns.forEach(cancelTimers));

navigation?.addEventListener('click', (event) => {
  // Parent labels are ordinary links to their section pages, including on touch.
  if (event.target.closest('a')) setMenu(false);
});

dropdowns.forEach((dropdown) => {
  const enter = (event) => {
    if (!canHover(event)) return;
    keyboardNavigation = false;
    cancelTimers(dropdown);
    if (dropdown.details.open) return;
    // Avoid flashing a panel when the pointer merely crosses the header.
    dropdown.openTimer = setTimeout(() => {
      dropdown.openTimer = null;
      if (mobile.matches || !hoverPointer.matches) return;
      // Hover should never hide the link a keyboard user is currently reading.
      if (dropdowns.some((other) => other !== dropdown && other.panel.contains(document.activeElement))) return;
      dropdowns.forEach((other) => { if (other !== dropdown) closeDropdown(other); });
      dropdown.details.open = true;
    }, 120);
  };
  const leave = (event) => {
    if (!canHover(event)) return;
    // The absolutely positioned panel is a descendant even outside the item box.
    if (event.relatedTarget instanceof Node && dropdown.item.contains(event.relatedTarget)) return;
    cancelTimers(dropdown);
    dropdown.closeTimer = setTimeout(() => {
      dropdown.closeTimer = null;
      if (dropdown.panel.contains(document.activeElement)) return;
      if (keyboardNavigation && dropdown.item.contains(document.activeElement)) return;
      closeDropdown(dropdown);
    }, 240);
  };
  dropdown.item.addEventListener('pointerenter', enter);
  dropdown.item.addEventListener('pointerleave', leave);
  dropdown.panel.addEventListener('pointerenter', enter);
  dropdown.panel.addEventListener('pointerleave', leave);
  // Native summary handles mouse, touch, Enter and Space; no link interception.
  dropdown.trigger.addEventListener('click', () => dropdowns.forEach(cancelTimers));
  dropdown.details.addEventListener('toggle', () => {
    if (dropdown.details.open) {
      dropdowns.forEach((other) => { if (other !== dropdown) closeDropdown(other); });
    }
  });
});

document.addEventListener('click', (event) => {
  if (!event.target.closest('.nav-item')) closeDropdowns();
  if (mobile.matches && !event.target.closest('.site-header')) setMenu(false);
  if (!navigation?.contains(event.target) && !menuButton?.contains(event.target)) lastMenuFocus = null;
  pointerInteraction = false;
});

// Preserve normal Tab order: parent link, disclosure, then the open panel links.
document.addEventListener('focusin', (event) => {
  if (navigation?.contains(event.target) || event.target === menuButton) lastMenuFocus = event.target;
  else if (event.target !== document.body && event.target !== document.documentElement) lastMenuFocus = null;
  // Pointer focus happens before click. Do not move a pressed mobile target.
  if (pointerInteraction) return;
  dropdowns.forEach(cancelTimers);
  dropdowns.forEach((entry) => {
    if (!entry.item.contains(event.target)) closeDropdown(entry);
  });
  if (mobile.matches && !event.target.closest('.site-header')) setMenu(false);
});

document.addEventListener('keydown', (event) => {
  pointerInteraction = false;
  keyboardNavigation = true;
  if (event.defaultPrevented || document.querySelector('dialog[open]') || event.key !== 'Escape') return;
  // Also cancel a pending hover opening, even if the panel is not visible yet.
  dropdowns.forEach(cancelTimers);
  const openDropdown = dropdowns.find((entry) => entry.details.open);
  if (openDropdown) {
    closeDropdown(openDropdown);
    openDropdown.trigger.focus();
  } else if (document.body.hasAttribute('data-menu-open')) {
    setMenu(false);
    menuButton?.focus();
  }
});

// ---- The menu strip: when its entries do not fit, it scrolls sideways ----
// The wheel moves it, and so do the two buttons at its ends, which are shown
// where there is more to see. The keyboard needs neither: the browser brings
// the entry that gets the focus into view. Without JavaScript the strip keeps
// its own scroll bar.
const strip = document.querySelector('.nav-strip');
if (strip && navigation) {
  const list = navigation.querySelector('ul');
  const scrollButtons = [...strip.querySelectorAll('.nav-scroll')];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  // In a language written from right to left the strip starts at the right, and scrolls the other way.
  const way = () => (getComputedStyle(navigation).direction === 'rtl' ? -1 : 1);
  const room = () => Math.max(0, navigation.scrollWidth - navigation.clientWidth);
  let frame = 0;
  let moved = false;
  const update = () => {
    frame = 0;
    const bar = !mobile.matches;
    const at = Math.abs(navigation.scrollLeft);
    const end = room();
    scrollButtons.forEach((button) => {
      const forward = button.dataset.navScroll === '1';
      button.hidden = !bar || (forward ? at >= end - 1 : at <= 1);
    });
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(update); };
  // The entry of the page that is open, or of the folder it is in, is in view from the start.
  const current = list.querySelector(':scope > li > [aria-current="page"], :scope > li > .is-current');
  const reveal = () => {
    if (moved || mobile.matches || !current || !room()) return;
    const item = current.closest('li').getBoundingClientRect();
    const box = navigation.getBoundingClientRect();
    if (item.left >= box.left + 46 && item.right <= box.right - 46) return;
    navigation.scrollLeft += (item.left + item.width / 2) - (box.left + box.width / 2);
  };
  // The wheel over the strip moves it sideways. At an end of the strip, and
  // over an open panel, the wheel does what it does everywhere else.
  strip.addEventListener('wheel', (event) => {
    if (mobile.matches || event.ctrlKey || event.target.closest('.mega-menu')) return;
    if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return; // a sideways wheel moves the strip by itself
    const step = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? navigation.clientWidth : 1;
    const before = navigation.scrollLeft;
    navigation.scrollLeft += event.deltaY * step * way();
    if (navigation.scrollLeft === before) return;
    moved = true;
    event.preventDefault();
  }, { passive: false });
  scrollButtons.forEach((button) => {
    // The focus stays where it was: these buttons are for the mouse and for touch.
    button.addEventListener('mousedown', (event) => event.preventDefault());
    button.addEventListener('click', () => {
      moved = true;
      const end = room();
      let to = Math.abs(navigation.scrollLeft) + Math.max(160, navigation.clientWidth * 0.7) * Number(button.dataset.navScroll);
      // A short rest is not worth another press: the strip goes all the way.
      if (to < 72) to = 0;
      if (to > end - 72) to = end;
      navigation.scrollTo({ left: to * way(), behavior: calm.matches ? 'auto' : 'smooth' });
    });
  });
  // The entry that gets the focus from the keyboard is in full view, clear of
  // the two buttons. A browser may leave an entry that is half in view where it is.
  navigation.addEventListener('focusin', (event) => {
    if (pointerInteraction || mobile.matches || event.target.closest('.mega-menu')) return;
    const box = navigation.getBoundingClientRect();
    const entry = event.target.closest('.nav-item');
    let item = (entry || event.target).getBoundingClientRect();
    if (item.width > box.width - 92) item = event.target.getBoundingClientRect();
    const past = item.right - (box.right - 46);
    const short = item.left - (box.left + 46);
    if (past > 0 === short < 0) return; // in view, or wider than the strip
    moved = true;
    navigation.scrollLeft += past > 0 ? Math.min(past, short) : Math.max(short, past);
  });
  navigation.addEventListener('scroll', queue, { passive: true });
  navigation.addEventListener('pointerdown', () => { moved = true; });
  mobile.addEventListener('change', queue);
  window.addEventListener('resize', queue);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(queue);
    observer.observe(navigation);
    observer.observe(list);
  }
  update();
  reveal();
  queue();
  // The words get their final width when the fonts are there.
  document.fonts?.ready.then(() => { update(); reveal(); queue(); });
}

// Native details keeps the language selector usable without JavaScript.
const languageSwitcher = document.querySelector('.language-switcher');
document.addEventListener('click', (event) => {
  if (!languageSwitcher?.contains(event.target)) languageSwitcher?.removeAttribute('open');
});
document.addEventListener('focusin', (event) => {
  if (!languageSwitcher?.contains(event.target)) languageSwitcher?.removeAttribute('open');
});
document.addEventListener('keydown', (event) => {
  if (!event.defaultPrevented && !document.querySelector('dialog[open]') && event.key === 'Escape' && languageSwitcher?.open) {
    languageSwitcher.open = false;
    languageSwitcher.querySelector('summary').focus();
  }
});

// ---- Pickers (the version menu of the header) ----
function closePickers(scope) {
  (scope || document).querySelectorAll('.picker-menu').forEach((menu) => { menu.hidden = true; });
  (scope || document).querySelectorAll('.picker-btn').forEach((button) => button.setAttribute('aria-expanded', 'false'));
}
document.querySelectorAll('[data-picker]').forEach((picker) => {
  const button = picker.querySelector('.picker-btn');
  const menu = picker.querySelector('.picker-menu');
  if (!button || !menu) return;
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = menu.hidden;
    closePickers();
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  });
});
document.addEventListener('click', () => closePickers());
document.addEventListener('focusin', (event) => {
  if (!event.target.closest?.('[data-picker]')) closePickers();
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  const open = document.querySelector('.picker-btn[aria-expanded="true"]');
  if (!open) return;
  event.preventDefault();
  closePickers();
  open.focus();
});

// ---- Login / Logout (params.showLogin; _partials/login-link.html) ----
// "Login" and "Logout" are written into the page when the site is built. The
// one case left to the browser: a page of the public edition, opened by
// someone who is logged in (a bookmark, a search engine). head/login-init.html
// has then set data-login="check" and the "Login" link is hidden. Ask the web
// server for a small file that only logged-in visitors get. If it comes, move
// to the same page in the full edition, where the header says "Logout". If
// not, the login has ended: forget the note and show "Login".
// redirect: "manual" keeps a redirect to the login page from being followed.
(() => {
  const root = document.documentElement;
  const KEY = 'leafy-login';
  const forget = () => { try { localStorage.removeItem(KEY); } catch { /* storage may be blocked */ } };
  const reveal = () => { delete root.dataset.login; };
  document.querySelectorAll('a[data-logout]').forEach((link) => link.addEventListener('click', forget));
  if (root.dataset.login !== 'check') return;
  const link = document.querySelector('a[data-login]');
  const check = link?.getAttribute('data-login-check');
  if (!check) { reveal(); return; }
  // A slow server must not hide the link for good.
  const timer = setTimeout(reveal, 4000);
  fetch(check, { credentials: 'same-origin', cache: 'no-store', redirect: 'manual' })
    .then((response) => {
      if (!response.ok) throw new Error(`login ${response.status}`);
      return response.json();
    })
    .then((pointer) => {
      if (!pointer || typeof pointer.index !== 'string') throw new Error('pointer');
      clearTimeout(timer);
      // The 404 page has no counterpart: stay, with the link still hidden.
      if (link.hasAttribute('data-login-stay')) return;
      // Never "move" to the page that is already open: it would be loaded again and again.
      const target = new URL(link.href, location.href);
      if (target.origin === location.origin && target.pathname === location.pathname) return;
      location.replace(link.href + location.search + location.hash);
    })
    .catch(() => { clearTimeout(timer); forget(); reveal(); });
})();

// ---- Copy buttons that carry their text (the command shortcode) ----
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-copy-text]');
  if (!button || !navigator.clipboard?.writeText) return;
  navigator.clipboard.writeText(button.dataset.copyText).then(() => {
    const label = button.querySelector('.code-copy-label');
    const original = button.dataset.copyLabel || label?.textContent || '';
    button.dataset.copyLabel = original;
    button.classList.add('is-done');
    if (label && button.dataset.copied) label.textContent = button.dataset.copied;
    setTimeout(() => {
      button.classList.remove('is-done');
      if (label) label.textContent = original;
    }, 1600);
  }).catch(() => { /* the command stays selectable */ });
});

// ---- A folder's page: a folder in the list shows its pages beside the list ----
// Without this script the entry of a folder is a link to the folder's page.
// Here a click chooses the folder instead; its page stays one click away (the
// link in the pane), and a click with a modifier key still opens it. The
// choice is kept in the history entry, so that coming back shows it again.
document.querySelectorAll('[data-folder-browser]').forEach((browser) => {
  const items = [...browser.querySelectorAll('.folder-item--folder')];
  if (!items.length) return;
  const entryOf = (item) => item.querySelector('.folder-entry');
  const choose = (item) => {
    items.forEach((other) => {
      other.classList.toggle('is-open', other === item);
      entryOf(other).setAttribute('aria-expanded', String(other === item));
    });
  };
  const pick = (item) => {
    if (item.classList.contains('is-open')) return;
    choose(item);
    try { history.replaceState({ ...(history.state || {}), leafyFolder: item.dataset.folder }, ''); } catch { /* the choice is not kept */ }
    // On a narrow screen the pages of the folder above have just gone: keep the entry in view.
    const box = entryOf(item).getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) entryOf(item).scrollIntoView({ block: 'nearest' });
  };
  items.forEach((item) => {
    const entry = entryOf(item);
    entry.setAttribute('role', 'button');
    entry.setAttribute('aria-controls', item.dataset.folder);
    entry.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      pick(item);
    });
    entry.addEventListener('keydown', (event) => {
      if (event.key !== ' ') return;
      event.preventDefault();
      pick(item);
    });
  });
  const kept = history.state && history.state.leafyFolder;
  choose(items.find((item) => item.dataset.folder === kept) || items.find((item) => item.classList.contains('is-open')) || items[0]);
});

// ---- Tabs: consecutive .tab-panel elements become one group ----
const revealTab = new WeakMap();
document.querySelectorAll('.prose .tab-panel').forEach((panel) => {
  if (panel.dataset.tabDone) return;
  const group = [];
  for (let node = panel; node?.classList?.contains('tab-panel'); node = node.nextElementSibling) {
    group.push(node);
    node.dataset.tabDone = '1';
  }
  const wrap = document.createElement('div');
  wrap.className = 'tabs';
  const bar = document.createElement('div');
  bar.className = 'tabs-bar';
  bar.setAttribute('role', 'tablist');
  wrap.append(bar);
  panel.before(wrap);

  const show = (index) => {
    group.forEach((entry, position) => { entry.hidden = position !== index; });
    [...bar.children].forEach((button, position) => {
      button.setAttribute('aria-selected', String(position === index));
      button.tabIndex = position === index ? 0 : -1;
    });
  };
  let active = 0;
  group.forEach((entry, index) => {
    if (entry.dataset.tabActive === 'true') active = index;
    wrap.append(entry);
    entry.setAttribute('role', 'tabpanel');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tab-btn';
    button.setAttribute('role', 'tab');
    button.textContent = entry.dataset.tabTitle || `Tab ${index + 1}`;
    button.addEventListener('click', () => show(index));
    revealTab.set(entry, () => show(index));
    bar.append(button);
  });
  bar.addEventListener('keydown', (event) => {
    const index = [...bar.children].indexOf(document.activeElement);
    if (index < 0 || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft')) return;
    const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + group.length) % group.length;
    bar.children[next].focus();
    show(next);
  });
  show(active);
});

// ---- Links to a heading inside a hidden tab or a folded block ----
// Moves this page only: when the page is shown in a frame (the preview of an
// editor), scrollIntoView would also scroll the pages outside the frame.
function scrollPageTo(target) {
  // Boxes that scroll sideways (a wide table, a code block): bring the target
  // into view by the shortest way, as scrollIntoView does ("nearest").
  for (let box = target.parentElement; box && box !== document.body; box = box.parentElement) {
    if (box.scrollWidth <= box.clientWidth) continue;
    const rect = target.getBoundingClientRect();
    const start = rect.left - box.getBoundingClientRect().left - box.clientLeft;
    const end = start + rect.width - box.clientWidth;
    const fits = rect.width <= box.clientWidth;
    if (start < 0 && end <= 0) box.scrollLeft += fits ? start : end;
    else if (end > 0 && start >= 0) box.scrollLeft += fits ? end : start;
  }
  // Same place as a fragment link: below the sticky header (scroll-padding-top).
  const margin = (parseFloat(getComputedStyle(target).scrollMarginTop) || 0) + (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
  window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - margin, behavior: 'auto' });
}
function revealFragment(keepPosition) {
  let id = location.hash.slice(1);
  try { id = decodeURIComponent(id); } catch { return; }
  const target = id ? document.getElementById(id) : null;
  if (!target || !document.getElementById('main-content')?.contains(target)) return;
  const ancestors = [];
  for (let node = target; node && node !== document.body; node = node.parentElement) ancestors.push(node);
  // Outer containers first, so that nested tab groups keep their own state.
  ancestors.reverse().forEach((ancestor) => {
    if (ancestor.tagName === 'DETAILS') ancestor.open = true;
    const showTab = revealTab.get(ancestor);
    if (showTab) showTab();
  });
  // The line of a code block is marked by code-blocks.js.
  if (!keepPosition) scrollPageTo(target);
}
let fragmentFrame = 0;
function queueFragment(keepPosition) {
  cancelAnimationFrame(fragmentFrame);
  fragmentFrame = requestAnimationFrame(() => revealFragment(keepPosition));
}
// On a reload (F5, or the live reload while writing) the browser puts the
// reader back where they were: open what encloses the target, but stay there.
const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
queueFragment(reloaded);
window.addEventListener('load', () => queueFragment(reloaded), { once: true });
window.addEventListener('hashchange', () => queueFragment(false));
document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href]');
  if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
  let url;
  try { url = new URL(link.href, document.baseURI); } catch { return; }
  // Clicking the current hash emits no hashchange.
  if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search && url.hash) queueFragment(false);
});

// ---- Image viewer ----
(() => {
  const viewer = document.getElementById('lightbox');
  if (!viewer) return;
  const image = document.getElementById('lbx-img');
  const caption = document.getElementById('lbx-cap');
  document.addEventListener('click', (event) => {
    const zoom = event.target.closest('[data-lbx]');
    if (zoom) {
      image.src = zoom.dataset.lbx;
      image.alt = zoom.querySelector('img')?.alt || '';
      caption.textContent = zoom.dataset.lbxCap || '';
      if (!viewer.open) viewer.showModal();
      return;
    }
    if (event.target.closest('[data-lbx-close]') || event.target === image || event.target === viewer || event.target.classList?.contains('lbx-fig')) {
      if (viewer.open) viewer.close();
    }
  });
  viewer.addEventListener('close', () => { image.removeAttribute('src'); });
})();

// ---- Dates: "3 days ago" beside the date of a page ----
document.querySelectorAll('time.rel-time').forEach((element) => {
  const date = new Date(element.dateTime);
  if (Number.isNaN(date.getTime()) || !window.Intl?.RelativeTimeFormat) return;
  const days = Math.round((Date.now() - date.getTime()) / 86400000);
  if (days < 0) return;
  const format = new Intl.RelativeTimeFormat(document.documentElement.lang || undefined, { numeric: 'auto' });
  const text = days < 30 ? format.format(-days, 'day')
    : days < 365 ? format.format(-Math.round(days / 30), 'month')
      : format.format(-Math.round(days / 365), 'year');
  const note = document.createElement('span');
  note.className = 'meta-rel';
  note.textContent = ` · ${text}`;
  element.after(note);
});

// ---- News: "NEW" is decided when the page is read, not when it is built.
// _partials/news/meta.html writes the label hidden, with the date it counts
// from and the number of days it stays.
document.querySelectorAll('[data-news-new]').forEach((element) => {
  const since = new Date(element.getAttribute('data-news-new')).getTime();
  const days = Number(element.getAttribute('data-news-days'));
  if (Number.isNaN(since) || !(days > 0)) return;
  if (Date.now() - since < days * 86400000) element.hidden = false;
});
