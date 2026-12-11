const TESTIMONIALS = [
  {
    quote: "“Tôi luôn đặt tiêu chuẩn cao cho tiến độ truyền thông sự kiện. Ekip Trịnh Quốc Kiên Media đáp ứng rất tốt sự chỉn chu từ khâu tiền kỳ, ghi hình tới hậu kỳ nhanh trong ngày.”",
    name: "Anh Phạm Ngọc Quyết",
    role: "Trưởng phòng Truyền thông — An Yên Hospitality",
    initials: "NQ"
  },
  {
    quote: "“Điều chúng tôi đánh giá cao là sự tận tâm và chủ động. Dù ghi hình ngoài trời hay sân khấu thiếu sáng, hình ảnh trả về vẫn trong trẻo, giữ đúng màu sắc nhận diện thương hiệu.”",
    name: "Chị Nguyễn Minh Thư",
    role: "Quản lý Thương hiệu — Mỹ phẩm Cỏ Mây",
    initials: "MT"
  },
  {
    quote: "“Từ bộ ảnh sản phẩm trà sen cho tới video giới thiệu xưởng rang cà phê, mỗi khung hình đều gọn gàng, có chiều sâu và sử dụng được ngay trên website lẫn chiến dịch quảng cáo.”",
    name: "Anh Hoàng Gia Bảo",
    role: "Giám đốc Vận hành — Xưởng Rang Lâm Viên",
    initials: "GB"
  },
  {
    quote: "“Tác phong làm việc nhanh nhẹn nhưng rất lắng nghe. Việc xem trực tiếp trọn bộ album ngay trên web rồi mở thẳng link Google Drive gốc giúp team marketing duyệt bài và tải tư liệu cực kỳ thuận tiện.”",
    name: "Chị Đỗ Hồng Mi",
    role: "Phụ trách Sự kiện — Trăng Non Arts",
    initials: "HM"
  },
  {
    quote: "“Phim doanh nghiệp hoàn chỉnh đúng lịch hẹn dù thời gian sản xuất gấp rút. Đội ngũ chỉnh sửa bản nháp nhiệt tình, có trách nhiệm từ lúc khảo sát đến khi nghiệm thu.”",
    name: "Anh Trần Trung Hiếu",
    role: "CEO — Việt Phát Digital",
    initials: "TH"
  }
];

const OWNER_PASS_KEY = 'tqk_owner_pass_v1';
const OWNER_QUICKEDIT_KEY = 'tqk_owner_quickedit_v1';
const ADMIN_DRAFT_KEY = 'tqk_admin_draft_v1';
const MASONRY_COLS_KEY = 'tqk_masonry_cols_v1';
const FLOAT_MIN_KEY = 'tqk_float_min_v1';

const state = {
  studio: null,
  projects: [],
  inquiries: [],
  inquiriesCount: 0,
  showAllVideos: false,
  videoCat: 'all',
  videoSearch: '',
  showAllAlbums: false,
  albumCat: 'all',
  albumSearch: '',
  adminPasscode: localStorage.getItem(OWNER_PASS_KEY) || sessionStorage.getItem('media_admin_pass') || '',
  isOwner: false,
  ownerQuickEdit: localStorage.getItem(OWNER_QUICKEDIT_KEY) !== '0',
  adminSearch: '',
  adminFilter: 'all',
  formVideos: [],
  formGallery: [],
  formCover: '',
  dragTileIdx: -1,
  floatMinimized: sessionStorage.getItem(FLOAT_MIN_KEY) === '1',
  // Video Cinema Lightbox
  vlbProject: null,
  vlbVideos: [],
  vlbIndex: 0,
  // Album Masonry Detail & Photo Lightbox Pro
  activeAlbum: null,
  activeAlbumPhotos: [],
  masonryCols: 0,
  masonryPreferredCols: Number(localStorage.getItem(MASONRY_COLS_KEY)) || 3,
  masonryRenderedCount: 0,
  masonryLastAlbumId: null,
  masonryObserver: null,
  isDraftPreview: false,
  plbIndex: 0,
  plbZoomed: false,
  plbSlideshowTimer: null
};

function showToast(htmlMsg, kind = 'ok', durationMs = 2900) {
  const stack = document.getElementById('ev-toast-stack');
  if (!stack || !htmlMsg) return;
  while (stack.children.length >= 3) {
    stack.firstElementChild.remove();
  }
  const el = document.createElement('div');
  el.className = `ev-toast ${kind === 'warn' ? 'is-warn' : ''}`;
  el.innerHTML = `<span class="ev-toast-dot"></span><span>${htmlMsg}</span>`;
  el.addEventListener('click', () => el.remove());
  stack.appendChild(el);
  setTimeout(() => {
    if (!el.isConnected) return;
    el.classList.add('is-leaving');
    setTimeout(() => { if (el.isConnected) el.remove(); }, 220);
  }, durationMs);
}

function debounce(fn, waitMs = 100) {
  let timer = null;
  return (...args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}

const REMOTE_API_ORIGIN = 'https://trinh-quoc-kien-media-3cj2.onrender.com';
const IS_STATIC_CDN = /\.github\.io$/i.test(window.location.hostname);
const API_ORIGIN = IS_STATIC_CDN ? REMOTE_API_ORIGIN : '';

function apiUrl(rawPath) {
  const s = String(rawPath || '').trim();
  if (!s || /^https?:\/\//i.test(s)) return s;
  return `${API_ORIGIN}${s.startsWith('/') ? s : '/' + s}`;
}

function ownerUrl(rawPath) {
  const base = apiUrl(rawPath);
  if (!state.adminPasscode) return base;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}owner_key=${encodeURIComponent(state.adminPasscode)}`;
}

function resolveMediaUrl(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s || !IS_STATIC_CDN) return s;
  if (/^(https?:|data:|blob:|\.)/i.test(s)) return s;
  if (s.startsWith('/assets/') || s.startsWith('/uploads/') || s.startsWith('/fonts/')) {
    return `.${s}`;
  }
  return s;
}

if (IS_STATIC_CDN) {
  window.addEventListener('error', (e) => {
    const el = e.target;
    if (!el || (el.tagName !== 'IMG' && el.tagName !== 'VIDEO' && el.tagName !== 'SOURCE')) return;
    const raw = (el.getAttribute('src') || '').trim();
    if (!raw || /^(https?:|data:|blob:)/i.test(raw)) return;
    if ((raw.startsWith('/uploads/') || raw.startsWith('/assets/')) && el.dataset.relFixed !== '1') {
      el.dataset.relFixed = '1';
      el.src = `.${raw}`;
      return;
    }
    if ((raw.startsWith('./uploads/') || raw.startsWith('/uploads/')) && el.dataset.remoteFb !== '1') {
      el.dataset.remoteFb = '1';
      el.src = `${REMOTE_API_ORIGIN}/${raw.replace(/^\.?\//, '')}`;
    }
  }, true);
}

async function preserveScrollDuring(asyncFn) {
  const prevY = window.scrollY;
  const res = await asyncFn();
  requestAnimationFrame(() => {
    if (Math.abs(window.scrollY - prevY) > 4) {
      window.scrollTo({ top: prevY, behavior: 'instant' in window ? 'instant' : 'auto' });
    }
  });
  return res;
}

function isSampleProjectId(id) {
  return /^prj-(?:0[1-9]|1[0-4])$/.test(String(id || '').trim());
}

function persistOwnerPasscode(pass, rememberDevice = true) {
  state.adminPasscode = pass;
  try { sessionStorage.setItem('media_admin_pass', pass); } catch {}
  try {
    if (rememberDevice) localStorage.setItem(OWNER_PASS_KEY, pass);
    else localStorage.removeItem(OWNER_PASS_KEY);
  } catch {}
}

function clearOwnerSession() {
  state.adminPasscode = '';
  state.isOwner = false;
  try { sessionStorage.removeItem('media_admin_pass'); } catch {}
  try { localStorage.removeItem(OWNER_PASS_KEY); } catch {}
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, '&#39;');
}

function normalizeExternalUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s.startsWith('/') || s.startsWith('./') || s.startsWith('data:') || s.startsWith('blob:')) return s;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(s)) return 'https://' + s;
  return s;
}

// Luôn trả về đường dẫn Google Drive gốc giao diện web đầy đủ
function resolveClientTargetUrl(rawUrl) {
  const clean = normalizeExternalUrl(rawUrl);
  if (!clean) return '';
  const rkMatch = clean.match(/[?&]resourcekey=([A-Za-z0-9_-]+)/i);
  const rk = rkMatch ? `?resourcekey=${rkMatch[1]}` : '';
  const embedMatch = clean.match(/drive\.google\.com\/(?:embeddedfolderview|open|folderview)\?[^#]*id=([A-Za-z0-9_-]+)/i);
  if (embedMatch) return `https://drive.google.com/drive/folders/${embedMatch[1]}${rk}`;
  const filePreview = clean.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)\/preview/i);
  if (filePreview) return `https://drive.google.com/file/d/${filePreview[1]}/view${rk}`;
  return clean;
}

function openInNewTab(e) {
  const a = e.currentTarget;
  const url = a.getAttribute('href');
  if (!url || url === '#') return;
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  if (!inIframe) return;
  e.preventDefault();
  const win = window.open(url, '_blank');
  if (win) {
    try { win.opener = null; } catch {}
    return;
  }
  const sub = document.getElementById('ad-drive-sub');
  if (sub) sub.textContent = 'Khung xem trước đang chặn mở tab mới. Trên website thật, nút này sẽ mở thẳng Google Drive.';
}

document.addEventListener('click', (e) => {
  const a = e.target.closest && e.target.closest('#ad-drive-link, #ad-drive-btn-banner, #plb-drive-link, #vlb-drive-btn');
  if (a) openInNewTab({ currentTarget: a, preventDefault: () => e.preventDefault() });
});

// ================= SÁNG / TỐI (THEME) =================
function initTheme() {
  const saved = localStorage.getItem('tqk_theme');
  const theme = saved === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', theme);
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('tqk_theme', next);
}

// ================= NHẬN DIỆN & DỰNG TRÌNH PHÁT VIDEO =================
function isDriveFolderUrl(url) {
  return /drive\.google\.com\/(?:drive\/(?:u\/\d+\/|mobile\/)?)?(?:folders\/|folderview\?)/i.test(String(url || ''));
}

function isDirectVideoFileUrl(url) {
  const u = String(url || '').trim();
  if (!u) return false;
  if (u.startsWith('blob:') || u.startsWith('data:video/')) return true;
  if (/^\/(?:uploads|assets)\/.*\.(?:mp4|webm|mov|m4v)(\?.*)?$/i.test(u)) return true;
  return /\.(?:mp4|webm|mov|m4v)(\?.*)?$/i.test(u);
}

function isPlayableVideoUrl(url) {
  const u = String(url || '').trim();
  if (!u || isDriveFolderUrl(u)) return false;
  if (isDirectVideoFileUrl(u)) return true;
  return /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/)|youtu\.be\/|vimeo\.com\/|drive\.google\.com\/file\/d\/|drive\.google\.com\/open\?[^#]*id=)/i.test(u);
}

function detectVideoKind(url) {
  const u = String(url || '').trim();
  if (isDirectVideoFileUrl(u)) return 'file';
  if (/youtube\.com\/shorts\//i.test(u)) return 'youtube_short';
  if (/(?:youtube\.com\/|youtu\.be\/)/i.test(u)) return 'youtube';
  if (/vimeo\.com\//i.test(u)) return 'vimeo';
  if (/drive\.google\.com\/(?:file\/d\/|open\?[^#]*id=)/i.test(u)) return 'drive_file';
  return 'external';
}

function formatDurationVi(seconds) {
  const sec = Math.max(1, Math.round(Number(seconds) || 0));
  if (sec < 60) return `${String(sec).padStart(2, '0')} giây`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')} phút ${String(s).padStart(2, '0')} giây`;
}

function getProjectVideos(project) {
  if (!project) return [];
  const list = Array.isArray(project.videos) ? project.videos.filter((v) => v && v.url) : [];
  if (list.length) return list;
  const legacyUrl = normalizeExternalUrl(project.mediaUrl);
  if (project.mediaType === 'video' && isPlayableVideoUrl(legacyUrl)) {
    return [{
      id: `vid-legacy-${project.id || '0'}`,
      title: project.title || 'Video dự án',
      kind: detectVideoKind(legacyUrl),
      url: legacyUrl,
      mimeType: 'video/mp4',
      durationText: project.duration || '',
      poster: project.thumbnail || ''
    }];
  }
  return [];
}

function getProjectPhotos(p) {
  const list = Array.isArray(p.gallery) && p.gallery.length ? [...p.gallery] : [];
  if (p.thumbnail && !list.includes(p.thumbnail)) {
    if (p.mediaType !== 'video' || list.length > 0) list.unshift(p.thumbnail);
  }
  if (!list.length && p.mediaType !== 'video') return ['/assets/skincare-photo.jpg'];
  return list;
}

function renderNativeVideoTag(url, posterUrl = '', autoplay = true, muted = false) {
  const cleanUrl = resolveMediaUrl(url);
  const cleanPoster = resolveMediaUrl(posterUrl);
  const posterAttr = cleanPoster ? `poster="${escapeAttr(cleanPoster)}"` : '';
  const autoAttr = autoplay ? 'autoplay' : '';
  const mutedAttr = muted ? 'muted' : '';
  if (/demo_[a-z_]+_film\.mp4$/i.test(String(cleanUrl || ''))) {
    const webmUrl = String(cleanUrl).replace(/\.mp4$/i, '.webm');
    return `
      <video ${posterAttr} ${autoAttr} ${mutedAttr} controls playsinline preload="metadata">
        <source src="${escapeAttr(webmUrl)}" type="video/webm" />
        <source src="${escapeAttr(cleanUrl)}" type="video/mp4" />
      </video>
    `;
  }
  return `<video src="${escapeAttr(cleanUrl)}" ${posterAttr} ${autoAttr} ${mutedAttr} controls playsinline preload="metadata"></video>`;
}

function buildCinemaVideoHtml(url, title, posterUrl = '') {
  const safeTitle = escapeHtml(title || 'Video');
  const stage = document.getElementById('vlb-stage');
  if (stage) {
    stage.classList.remove('is-video-native', 'is-video-embed', 'is-video-short');
  }
  if (!url) {
    return `<div style="color:#d4d4d4;padding:40px;text-align:center;">Chưa có đường dẫn video.</div>`;
  }
  if (isDirectVideoFileUrl(url)) {
    if (stage) stage.classList.add('is-video-native');
    return renderNativeVideoTag(url, posterUrl, true, false);
  }
  const ytShortMatch = url.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/);
  if (ytShortMatch) {
    if (stage) stage.classList.add('is-video-short');
    return `<iframe src="https://www.youtube.com/embed/${ytShortMatch[1]}?autoplay=1&rel=0" title="${safeTitle}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  }
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  if (ytMatch) {
    if (stage) stage.classList.add('is-video-embed');
    return `<iframe src="https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0" title="${safeTitle}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  }
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    if (stage) stage.classList.add('is-video-embed');
    return `<iframe src="https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1" title="${safeTitle}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
  }
  const driveMatch = url.match(/drive\.google\.com\/(?:file\/d\/|open\?[^#]*id=)([A-Za-z0-9_-]+)/);
  if (driveMatch) {
    if (stage) stage.classList.add('is-video-embed');
    return `<iframe src="https://drive.google.com/file/d/${driveMatch[1]}/preview" title="${safeTitle}" allow="autoplay" allowfullscreen></iframe>`;
  }
  if (stage) stage.classList.add('is-video-embed');
  return `
    <div style="color:#f2f2f0;text-align:center;padding:42px;">
      <p style="margin:0 0 16px;">Video lưu trữ tại nền tảng ngoài.</p>
      <a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer" class="ev-btn-accent">Mở xem video &rarr;</a>
    </div>
  `;
}

function stopCinemaPlayback() {
  const stage = document.getElementById('vlb-stage');
  if (!stage) return;
  stage.querySelectorAll('video').forEach((v) => {
    try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
  });
  stage.innerHTML = '';
}

function formatCardMeta(p, isAlbum) {
  const parts = [p.category, p.client, p.location, p.year];
  if (isAlbum) {
    const cnt = getProjectPhotos(p).length;
    parts.push(`${cnt} ảnh`);
  } else if (p.crew || p.duration) {
    parts.push(p.crew || p.duration);
  }
  return parts.filter(Boolean).join(' · ');
}

// ================= NẠP DỮ LIỆU, ĐỒNG BỘ THANH CHỦ SỞ HỮU & HIỂN THỊ TRANG CHỦ =================
function syncHeaderLayoutOffset() {
  const hdr = document.querySelector('.ev-header');
  if (!hdr) return;
  const h = Math.ceil(hdr.getBoundingClientRect().height);
  if (h >= 50) {
    document.documentElement.style.setProperty('--header-total-h', `${h}px`);
    document.documentElement.style.setProperty('--sticky-offset', `${h + 12}px`);
  }
}

function syncOwnerChrome() {
  const bar = document.getElementById('owner-quick-bar');
  const navBtn = document.getElementById('open-admin-btn');
  const footerBtn = document.getElementById('footer-admin-btn');
  const summaryEl = document.getElementById('owner-bar-summary');
  const qeBtn = document.getElementById('owner-toggle-quickedit-btn');
  const secRem = document.getElementById('sec-remember-toggle');
  const secQe = document.getElementById('sec-quickedit-toggle');

  if (bar) bar.classList.toggle('hidden', !state.isOwner);
  document.documentElement.setAttribute('data-owner-on', state.isOwner ? '1' : '0');
  document.documentElement.setAttribute('data-owner-live', (state.isOwner && state.ownerQuickEdit) ? '1' : '0');

  if (navBtn) {
    navBtn.innerHTML = state.isOwner ? '&#9733; Toàn quyền' : 'Quản trị';
    navBtn.classList.toggle('is-owner-active', state.isOwner);
  }
  if (footerBtn) {
    footerBtn.innerHTML = state.isOwner
      ? '&#9733; Mở Trung tâm Chủ sở hữu Toàn quyền &rarr;'
      : 'Đăng nhập trang Quản trị &rarr;';
  }
  if (summaryEl && state.isOwner) {
    const customCnt = state.projects.filter((p) => !isSampleProjectId(p.id)).length;
    const hiddenCnt = state.projects.filter((p) => p.hidden).length;
    const inqCnt = state.inquiries.length || state.inquiriesCount || 0;
    const parts = [
      `${state.projects.length} sản phẩm (${customCnt} của bạn)`,
      hiddenCnt ? `${hiddenCnt} đang ẩn` : '',
      `${inqCnt} báo giá`
    ].filter(Boolean);
    summaryEl.textContent = parts.join(' · ');
  }
  if (qeBtn) {
    qeBtn.textContent = `Sửa trực tiếp: ${state.ownerQuickEdit ? 'BẬT' : 'TẮT'}`;
    qeBtn.classList.toggle('is-on', state.ownerQuickEdit);
  }
  if (secRem) {
    try { secRem.checked = Boolean(localStorage.getItem(OWNER_PASS_KEY)); } catch {}
  }
  if (secQe) secQe.checked = state.ownerQuickEdit;
  syncHeaderLayoutOffset();
  requestAnimationFrame(syncHeaderLayoutOffset);
}

async function execOwnerBulkAction(payload) {
  return preserveScrollDuring(async () => {
    const res = await fetch(ownerUrl('/api/admin/projects-bulk'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-passcode': state.adminPasscode
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(escapeHtml(data.error || 'Không thể thực thi lệnh Chủ sở hữu.'), 'warn');
      throw new Error(data.error || 'Không thể thực thi lệnh Chủ sở hữu.');
    }
    await fetchPortfolio();
    if (!document.getElementById('admin-dashboard-view').classList.contains('hidden')) {
      renderAdminProjects();
    }
    return data;
  });
}

function buildOwnerCardBadgesHtml(p) {
  if (!state.isOwner && !p.pinned) return '';
  const badges = [];
  if (p.pinned) badges.push(`<span class="ev-owner-flag-pill is-pin">&#9733; ĐÃ GHIM</span>`);
  if (state.isOwner && p.hidden) badges.push(`<span class="ev-owner-flag-pill">ĐANG ẨN VỚI KHÁCH</span>`);
  return badges.length ? `<div class="ev-card-owner-flags">${badges.join('')}</div>` : '';
}

function buildOwnerCardDockHtml(p) {
  if (!state.isOwner || !state.ownerQuickEdit) return '';
  return `
    <div class="ev-card-owner-dock" data-owner-dock="${escapeAttr(p.id)}">
      <button type="button" class="ev-card-owner-btn ${p.pinned ? 'is-active' : ''}" data-owner-act="pin" title="Ghim hoặc bỏ ghim đầu trang">&#9733; ${p.pinned ? 'Bỏ ghim' : 'Ghim'}</button>
      <button type="button" class="ev-card-owner-btn" data-owner-act="move-prev" title="Đẩy lên trước">&larr;</button>
      <button type="button" class="ev-card-owner-btn" data-owner-act="move-next" title="Lùi ra sau">&rarr;</button>
      <button type="button" class="ev-card-owner-btn ${p.hidden ? 'is-active' : ''}" data-owner-act="hide" title="Ẩn hoặc hiện với khách">${p.hidden ? 'Hiện' : 'Ẩn'}</button>
      <button type="button" class="ev-card-owner-btn" data-owner-act="edit" title="Chỉnh sửa dự án">Sửa</button>
      <button type="button" class="ev-card-owner-btn is-danger" data-owner-act="delete" title="Xoá dự án">Xoá</button>
    </div>
  `;
}

async function handleOwnerCardAction(btn, projectId) {
  if (btn.disabled) return;
  const act = btn.dataset.ownerAct;
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) return;

  if (act === 'delete') {
    if (btn.dataset.confirming !== '1') {
      btn.dataset.confirming = '1';
      btn.textContent = 'Xoá?';
      setTimeout(() => {
        if (btn.isConnected && btn.dataset.confirming === '1') {
          btn.dataset.confirming = '';
          btn.textContent = 'Xoá';
        }
      }, 3500);
      return;
    }
    btn.disabled = true;
    await preserveScrollDuring(() => deleteProject(projectId));
    showToast(`Đã xoá sản phẩm <strong>${escapeHtml(project.title)}</strong>.`);
    return;
  }

  if (act === 'edit') {
    await openAdminModal();
    switchAdminTab('projects');
    startEditProject(projectId);
    return;
  }

  btn.disabled = true;
  try {
    if (act === 'pin') {
      const nextPin = !project.pinned;
      await execOwnerBulkAction({ action: 'pin_top', id: projectId, pinned: nextPin });
      showToast(nextPin ? `Đã ghim <strong>${escapeHtml(project.title)}</strong> lên đầu trang!` : `Đã bỏ ghim <strong>${escapeHtml(project.title)}</strong>.`);
    } else if (act === 'move-prev') {
      const d = await execOwnerBulkAction({ action: 'move', id: projectId, delta: -1, scope: 'same_type' });
      showToast(d.swapped ? 'Đã đẩy vị trí hiển thị lên trước.' : 'Dự án đã ở vị trí đầu tiên.');
    } else if (act === 'move-next') {
      const d = await execOwnerBulkAction({ action: 'move', id: projectId, delta: 1, scope: 'same_type' });
      showToast(d.swapped ? 'Đã lùi vị trí hiển thị ra sau.' : 'Dự án đã ở vị trí cuối cùng.');
    } else if (act === 'hide') {
      const nextHidden = !project.hidden;
      await execOwnerBulkAction({ action: 'toggle_hidden', id: projectId });
      showToast(nextHidden ? `Đã ẩn tạm <strong>${escapeHtml(project.title)}</strong> với khách.` : `Đã mở công khai <strong>${escapeHtml(project.title)}</strong>!`);
    }
  } finally {
    if (btn.isConnected) btn.disabled = false;
  }
}

let lastPortfolioSig = '';

function applyPortfolioPayload(data, { fromSeed = false, silentBackground = false } = {}) {
  const incomingSig = JSON.stringify({
    s: data.studio || {},
    p: data.projects || [],
    o: fromSeed ? Boolean(state.isOwner) : Boolean(data.isOwner),
    c: typeof data.inquiriesCount === 'number' ? data.inquiriesCount : (state.inquiriesCount || 0)
  });

  if (silentBackground && incomingSig === lastPortfolioSig) {
    return;
  }
  lastPortfolioSig = incomingSig;

  const updateDom = () => {
    state.studio = data.studio;
    state.projects = data.projects || [];
    if (!fromSeed) {
      if (state.adminPasscode && data.isOwner === false) {
        clearOwnerSession();
      } else {
        state.isOwner = Boolean(data.isOwner);
      }
      if (typeof data.inquiriesCount === 'number') {
        state.inquiriesCount = data.inquiriesCount;
      }
    }
    syncOwnerChrome();
    renderStudio();
    renderTestimonialsMarquee();
    renderFeaturedVideos();
    renderFeaturedAlbums();

    if (state.activeAlbum && !state.isDraftPreview && state.activeAlbum.id) {
      const refreshed = state.projects.find((p) => p.id === state.activeAlbum.id);
      if (refreshed) {
        state.activeAlbum = refreshed;
        state.activeAlbumPhotos = getProjectPhotos(refreshed);
        syncAlbumDetailOwnerBar();
        renderFullAlbumMasonry();
      }
    }

    const urlAlbumId = new URLSearchParams(window.location.search).get('album');
    if (urlAlbumId && !state.activeAlbum) {
      const matched = state.projects.find((p) => p.id === urlAlbumId);
      if (matched) presentAlbumDetailProject(matched, false, true);
    }
  };

  if (silentBackground) {
    preserveScrollDuring(async () => updateDom());
  } else {
    updateDom();
  }
}

async function fetchPortfolio() {
  const headers = state.adminPasscode ? { 'x-admin-passcode': state.adminPasscode } : {};
  const url = apiUrl(
    state.adminPasscode
      ? `/api/portfolio?owner_key=${encodeURIComponent(state.adminPasscode)}`
      : '/api/portfolio'
  );

  if (IS_STATIC_CDN && !state.projects.length) {
    try {
      const seedRes = await fetch('./portfolio-seed.json');
      if (seedRes.ok) {
        const seedData = await seedRes.json();
        applyPortfolioPayload(seedData, { fromSeed: true });
        fetch(url, { headers })
          .then((r) => (r.ok ? r.json() : null))
          .then((liveData) => {
            if (liveData && liveData.studio) {
              applyPortfolioPayload(liveData, { silentBackground: true });
            }
          })
          .catch(() => {});
        return;
      }
    } catch {}
  }

  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error('Không tải được dữ liệu sản phẩm.');
  const data = await res.json();
  applyPortfolioPayload(data);
}

function renderStudio() {
  const s = state.studio;
  if (!s) return;
  document.title = `${s.name} — Nhiếp ảnh & Quay dựng | Lưu giữ trọn vẹn từng khoảnh khắc`;
  const brandTitle = s.name.replace(/\s*Media$/i, '') || s.name;
  document.getElementById('studio-name-nav').textContent = brandTitle;
  document.getElementById('studio-name-footer').textContent = brandTitle;
  document.getElementById('studio-tagline').textContent = s.tagline;
  document.getElementById('studio-description').textContent = s.description;

  const activeLogo = resolveMediaUrl(s.logoUrl || '/assets/brand-logo.jpg');
  document.querySelectorAll('.ev-brand-icon img').forEach((img) => {
    img.src = activeLogo;
  });
  const fav = document.querySelector('link[rel="icon"]');
  if (fav && s.logoUrl) fav.href = resolveMediaUrl(s.logoUrl);

  const heroImg = document.querySelector('#hero-showreel-card img');
  if (heroImg) heroImg.src = resolveMediaUrl(s.heroCoverUrl || '/assets/hero-artisan.jpg');

  const videoAndPhotoProjects = state.projects.length;
  document.getElementById('stat-exp').textContent = s.expYears || '8+';
  document.getElementById('stat-projects').textContent = s.projectsCount || `${Math.max(videoAndPhotoProjects, 12)}+`;
  document.getElementById('stat-partners').textContent = s.partnersCount || '120+';

  document.getElementById('contact-phone').textContent = s.phone;
  document.getElementById('contact-phone-inline').textContent = s.phone;
  document.getElementById('contact-email').textContent = s.email;
  document.getElementById('contact-location').textContent = s.location;
  document.getElementById('footer-year').textContent = new Date().getFullYear();

  const rawPhone = String(s.phone || '').replace(/\D/g, '');
  if (rawPhone) {
    const formattedDots = rawPhone.length === 10
      ? `${rawPhone.slice(0, 4)}.${rawPhone.slice(4, 7)}.${rawPhone.slice(7)}`
      : s.phone;
    const waPhone = rawPhone.startsWith('0') ? '84' + rawPhone.slice(1) : rawPhone;
    const callEl = document.getElementById('cta-call');
    const zaloEl = document.getElementById('cta-zalo');
    const waEl = document.getElementById('cta-whatsapp');
    const fCall = document.getElementById('float-call-btn');
    const fCallText = document.getElementById('float-call-text');
    const fZalo = document.getElementById('float-zalo-btn');
    if (callEl) { callEl.href = `tel:${rawPhone}`; callEl.textContent = `Gọi ${s.phone}`; }
    if (zaloEl) zaloEl.href = `https://zalo.me/${rawPhone}`;
    if (waEl) waEl.href = `https://wa.me/${waPhone}`;
    if (fCall) fCall.href = `tel:${rawPhone}`;
    if (fCallText) fCallText.textContent = formattedDots;
    if (fZalo) fZalo.href = `https://zalo.me/${rawPhone}`;
  }

  if (s.facebook) document.getElementById('link-facebook').href = s.facebook;
  if (s.instagram) document.getElementById('link-instagram').href = s.instagram;
  if (s.youtube) document.getElementById('link-youtube').href = s.youtube;
}

function renderTestimonialsMarquee() {
  const track = document.getElementById('testimonials-track');
  if (!track || track.children.length) return;
  const items = [...TESTIMONIALS, ...TESTIMONIALS];
  track.innerHTML = items.map((t) => `
    <article class="ev-quote-card">
      <p class="ev-quote-text">${escapeHtml(t.quote)}</p>
      <div class="ev-quote-author">
        <div class="ev-author-avatar">${escapeHtml(t.initials)}</div>
        <div>
          <strong>${escapeHtml(t.name)}</strong>
          <span>${escapeHtml(t.role)}</span>
        </div>
      </div>
    </article>
  `).join('');
}

function renderCategoryPills(containerId, items, activeCat, onSelect) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const counts = new Map();
  items.forEach((p) => {
    if (p.category) counts.set(p.category, (counts.get(p.category) || 0) + 1);
  });
  const cats = ['all', ...counts.keys()];
  el.innerHTML = cats.map((cat) => {
    const cnt = cat === 'all' ? items.length : (counts.get(cat) || 0);
    return `
      <button type="button" class="ev-filter-chip ${cat === activeCat ? 'active' : ''}" data-cat="${escapeAttr(cat)}">
        ${cat === 'all' ? 'Tất cả' : escapeHtml(cat)} <span style="opacity:0.68;font-weight:500;">(${cnt})</span>
      </button>
    `;
  }).join('');
  el.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => onSelect(btn.dataset.cat));
  });
}

function formatEditorialCardMeta(p) {
  return [p.client, p.location, p.year].filter(Boolean).join(' · ');
}

function renderFeaturedVideos() {
  const grid = document.getElementById('video-grid');
  const empty = document.getElementById('video-empty');
  const allVideos = state.projects.filter((p) => p.mediaType === 'video');

  renderCategoryPills('video-cat-pills', allVideos, state.videoCat, (cat) => {
    state.videoCat = cat;
    renderFeaturedVideos();
  });

  const q = state.videoSearch.trim().toLowerCase();
  const isFiltered = state.videoCat !== 'all' || Boolean(q);
  const filtered = allVideos.filter((p) => {
    if (state.videoCat !== 'all' && p.category !== state.videoCat) return false;
    if (q) {
      const hay = `${p.title} ${p.client} ${p.category} ${p.location || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const displayList = (state.showAllVideos || isFiltered) ? filtered : filtered.slice(0, 6);
  const toggleBtn = document.getElementById('toggle-all-videos-btn');
  if (toggleBtn) {
    if (isFiltered) {
      toggleBtn.innerHTML = `Xoá bộ lọc (${allVideos.length}) &rarr;`;
    } else {
      toggleBtn.innerHTML = state.showAllVideos
        ? 'Thu gọn danh sách &uarr;'
        : `Xem tất cả video (${allVideos.length}) &rarr;`;
    }
  }

  if (!displayList.length) {
    grid.innerHTML = '';
    empty.innerHTML = isFiltered
      ? `Chưa có video nào khớp với bộ lọc hiện tại. <button type="button" class="mini-btn" id="reset-video-filter-btn" style="margin-left:8px;">Xoá bộ lọc</button>`
      : 'Chưa có video nào trong danh sách.';
    empty.classList.remove('hidden');
    document.getElementById('reset-video-filter-btn')?.addEventListener('click', () => {
      state.videoCat = 'all';
      state.videoSearch = '';
      const inp = document.getElementById('video-search-input');
      if (inp) inp.value = '';
      renderFeaturedVideos();
    });
    return;
  }

  empty.classList.add('hidden');
  grid.innerHTML = displayList.map((p) => {
    const videos = getProjectVideos(p);
    const cover = resolveMediaUrl(p.thumbnail || videos[0]?.poster || '/assets/resort-film.jpg');
    const meta = formatEditorialCardMeta(p);
    const badgeRight = p.crew || p.duration || '';
    return `
      <article class="ev-video-card ${p.hidden ? 'is-hidden-project' : ''}" data-video-id="${escapeAttr(p.id)}" tabindex="0" role="button" aria-label="Phát video ${escapeAttr(p.title)}">
        <div class="ev-card-media">
          <img src="${escapeAttr(cover)}" alt="${escapeAttr(p.title)}" loading="lazy" />
          ${p.category ? `<span class="ev-card-badge">${escapeHtml(p.category)}</span>` : ''}
          ${badgeRight ? `<span class="ev-card-count">${escapeHtml(badgeRight)}</span>` : ''}
          ${buildOwnerCardBadgesHtml(p)}
          <div class="ev-play-center" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          </div>
        </div>
        <div class="ev-card-body">
          <h3 class="ev-card-title">${escapeHtml(p.title)}</h3>
          <p class="ev-card-meta">${escapeHtml(meta)}</p>
        </div>
        ${buildOwnerCardDockHtml(p)}
      </article>
    `;
  }).join('');

  grid.querySelectorAll('.ev-video-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      const ownerBtn = e.target.closest('[data-owner-act]');
      if (ownerBtn) {
        e.stopPropagation();
        handleOwnerCardAction(ownerBtn, card.dataset.videoId);
        return;
      }
      if (e.target.closest('.ev-card-owner-dock')) return;
      openVideoLightbox(card.dataset.videoId);
    });
    card.addEventListener('keydown', (e) => {
      if (e.target.closest('.ev-card-owner-dock')) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openVideoLightbox(card.dataset.videoId); }
    });
  });
}

function renderFeaturedAlbums() {
  const grid = document.getElementById('album-grid');
  const empty = document.getElementById('album-empty');
  const allAlbums = state.projects.filter((p) => p.mediaType !== 'video');

  renderCategoryPills('album-cat-pills', allAlbums, state.albumCat, (cat) => {
    state.albumCat = cat;
    renderFeaturedAlbums();
  });

  const q = state.albumSearch.trim().toLowerCase();
  const isFiltered = state.albumCat !== 'all' || Boolean(q);
  const filtered = allAlbums.filter((p) => {
    if (state.albumCat !== 'all' && p.category !== state.albumCat) return false;
    if (q) {
      const hay = `${p.title} ${p.client} ${p.category} ${p.location || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const displayList = (state.showAllAlbums || isFiltered) ? filtered : filtered.slice(0, 8);
  const toggleBtn = document.getElementById('toggle-all-albums-btn');
  if (toggleBtn) {
    if (isFiltered) {
      toggleBtn.innerHTML = `Xoá bộ lọc (${allAlbums.length}) &rarr;`;
    } else {
      toggleBtn.innerHTML = state.showAllAlbums
        ? 'Thu gọn danh sách &uarr;'
        : `Xem tất cả album (${allAlbums.length}) &rarr;`;
    }
  }

  if (!displayList.length) {
    grid.innerHTML = '';
    empty.innerHTML = isFiltered
      ? `Chưa có album nào khớp với bộ lọc hiện tại. <button type="button" class="mini-btn" id="reset-album-filter-btn" style="margin-left:8px;">Xoá bộ lọc</button>`
      : 'Chưa có album nào trong danh sách.';
    empty.classList.remove('hidden');
    document.getElementById('reset-album-filter-btn')?.addEventListener('click', () => {
      state.albumCat = 'all';
      state.albumSearch = '';
      const inp = document.getElementById('album-search-input');
      if (inp) inp.value = '';
      renderFeaturedAlbums();
    });
    return;
  }

  empty.classList.add('hidden');
  grid.innerHTML = displayList.map((p) => {
    const photos = getProjectPhotos(p);
    const cover = resolveMediaUrl(p.thumbnail || photos[0] || '/assets/skincare-photo.jpg');
    const meta = formatEditorialCardMeta(p);
    return `
      <article class="ev-album-card ${p.hidden ? 'is-hidden-project' : ''}" data-album-id="${escapeAttr(p.id)}" tabindex="0" role="button" aria-label="Mở album ${escapeAttr(p.title)}">
        <div class="ev-card-media">
          <img src="${escapeAttr(cover)}" alt="${escapeAttr(p.title)}" loading="lazy" />
          ${p.category ? `<span class="ev-card-badge">${escapeHtml(p.category)}</span>` : ''}
          <span class="ev-card-count">${photos.length} ảnh</span>
          ${buildOwnerCardBadgesHtml(p)}
        </div>
        <div class="ev-card-body">
          <h3 class="ev-card-title">${escapeHtml(p.title)}</h3>
          <p class="ev-card-meta">${escapeHtml(meta)}</p>
        </div>
        ${buildOwnerCardDockHtml(p)}
      </article>
    `;
  }).join('');

  grid.querySelectorAll('.ev-album-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      const ownerBtn = e.target.closest('[data-owner-act]');
      if (ownerBtn) {
        e.stopPropagation();
        handleOwnerCardAction(ownerBtn, card.dataset.albumId);
        return;
      }
      if (e.target.closest('.ev-card-owner-dock')) return;
      openAlbumDetailView(card.dataset.albumId);
    });
    card.addEventListener('keydown', (e) => {
      if (e.target.closest('.ev-card-owner-dock')) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAlbumDetailView(card.dataset.albumId); }
    });
  });
}

// ================= CHẾ ĐỘ 1: VIDEO CINEMA LIGHTBOX (MỞ TẠI CHỖ KHI BẤM VIDEO) =================
function openVideoLightbox(projectId) {
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) return;
  state.vlbProject = project;
  state.vlbVideos = getProjectVideos(project);
  state.vlbIndex = 0;

  document.getElementById('vlb-title').textContent = project.title;
  document.getElementById('vlb-meta').textContent = formatCardMeta(project, false);

  const photosBtn = document.getElementById('vlb-photos-btn');
  const photos = getProjectPhotos(project);
  if (photos.length > 1) {
    photosBtn.classList.remove('hidden');
    photosBtn.textContent = `Xem ${photos.length} ảnh hậu trường đi kèm`;
  } else {
    photosBtn.classList.add('hidden');
  }

  const driveBtn = document.getElementById('vlb-drive-btn');
  const cleanUrl = normalizeExternalUrl(project.mediaUrl);
  const sameAsVid = state.vlbVideos.some((v) => v.url === cleanUrl);
  if (cleanUrl && /^https?:\/\//i.test(cleanUrl) && !sameAsVid) {
    driveBtn.classList.remove('hidden');
    driveBtn.href = resolveClientTargetUrl(cleanUrl);
  } else {
    driveBtn.classList.add('hidden');
  }

  renderCinemaStage();
  openModal('video-lightbox-modal');
}

function openShowreel() {
  if (!state.studio) return;
  state.vlbProject = {
    id: 'showreel',
    title: state.studio.showreelTitle || 'Showreel — Trịnh Quốc Kiên Media',
    category: 'Showreel',
    client: state.studio.name,
    year: '2026',
    mediaUrl: ''
  };
  state.vlbVideos = [{
    id: 'showreel-1',
    title: state.studio.showreelTitle || 'Showreel Tổng Hợp',
    url: state.studio.showreelUrl || '/assets/demo_artisan_film.mp4',
    poster: state.studio.heroCoverUrl || '/assets/hero-artisan.jpg'
  }];
  state.vlbIndex = 0;

  document.getElementById('vlb-title').textContent = state.vlbProject.title;
  document.getElementById('vlb-meta').textContent = state.studio.description;
  document.getElementById('vlb-photos-btn').classList.add('hidden');
  document.getElementById('vlb-drive-btn').classList.add('hidden');

  renderCinemaStage();
  openModal('video-lightbox-modal');
}

function renderCinemaStage() {
  const stage = document.getElementById('vlb-stage');
  const pl = document.getElementById('vlb-playlist');
  const videos = state.vlbVideos;
  if (!videos.length) {
    stage.innerHTML = `<div style="color:#d4d4d4;padding:42px;">Dự án này chưa gắn tệp video.</div>`;
    pl.classList.add('hidden');
    return;
  }

  const activeVid = videos[state.vlbIndex] || videos[0];
  stopCinemaPlayback();
  stage.innerHTML = buildCinemaVideoHtml(activeVid.url, activeVid.title || state.vlbProject.title, activeVid.poster || state.vlbProject.thumbnail || '');

  if (videos.length > 1) {
    pl.classList.remove('hidden');
    pl.innerHTML = videos.map((v, i) => `
      <button type="button" class="ev-cinema-pill ${i === state.vlbIndex ? 'active' : ''}" data-vid-i="${i}">
        &#9654; ${escapeHtml(v.title || `Video ${i + 1}`)}${v.durationText ? ` (${escapeHtml(v.durationText)})` : ''}
      </button>
    `).join('');
    pl.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.vlbIndex = Number(btn.dataset.vidI);
        renderCinemaStage();
      });
    });
  } else {
    pl.classList.add('hidden');
  }
}

// ================= CHẾ ĐỘ 2: TRANG CHI TIẾT ALBUM MASONRY + LIGHTBOX ẢNH PRO (HIỂN THỊ TRỌN BỘ 100% ẢNH) =================
function getMasonryColumnCount() {
  const w = window.innerWidth || 1200;
  if (w <= 540) return 1;
  if (w <= 768) return 2;
  const pref = Number(state.masonryPreferredCols) || 3;
  return [2, 3, 4].includes(pref) ? pref : 3;
}

function syncAlbumDetailDriveControls(project) {
  const cleanUrl = normalizeExternalUrl(project?.mediaUrl);
  const topDrive = document.getElementById('ad-drive-link');
  const banner = document.getElementById('ad-drive-banner');
  const bannerBtn = document.getElementById('ad-drive-btn-banner');
  const isDraft = state.isDraftPreview;
  const cnt = state.activeAlbumPhotos.length;

  if (cleanUrl && /^https?:\/\//i.test(cleanUrl)) {
    const resolved = resolveClientTargetUrl(cleanUrl);
    topDrive.classList.remove('hidden');
    topDrive.href = resolved;
    banner.classList.remove('hidden');
    bannerBtn.classList.remove('hidden');
    bannerBtn.href = resolved;
    document.getElementById('ad-drive-title').textContent = `Đang hiển thị trực tiếp trọn bộ ${cnt} ảnh trong album (giữ nguyên 100% tỷ lệ gốc ngang & dọc).`;
    document.getElementById('ad-drive-sub').textContent = 'Cuộn trang để xem trực tiếp toàn bộ ảnh, bấm vào từng ảnh để xem phóng to hoặc mở thẳng Google Drive để tải tệp gốc.';
  } else {
    topDrive.classList.add('hidden');
    banner.classList.remove('hidden');
    bannerBtn.classList.add('hidden');
    bannerBtn.removeAttribute('href');
    document.getElementById('ad-drive-title').textContent = isDraft
      ? `Đang xem thử trực tiếp toàn bộ ${cnt} ảnh trước khi bấm Lưu sản phẩm.`
      : `Đang hiển thị trực tiếp trọn bộ ${cnt} ảnh trong album (giữ nguyên 100% tỷ lệ gốc ngang & dọc).`;
    document.getElementById('ad-drive-sub').textContent = isDraft
      ? 'Cuộn trang kiểm tra toàn bộ ảnh hoặc bấm vào từng ảnh để phóng to, sau đó nhấn "← Quay lại Quản trị để lưu sản phẩm".'
      : 'Cuộn trang để xem trực tiếp toàn bộ ảnh trong album hoặc bấm vào từng ảnh để xem phóng to toàn màn hình.';
  }
}

function syncAlbumDetailOwnerBar() {
  const bar = document.getElementById('ad-owner-toolbar');
  if (!bar) return;
  const project = state.activeAlbum;
  const show = Boolean(state.isOwner && project && !state.isDraftPreview && project.id);
  bar.classList.toggle('hidden', !show);
  if (show) {
    const hideBtn = document.getElementById('ad-owner-hide-btn');
    if (hideBtn) {
      hideBtn.textContent = project.hidden ? 'Đang ẩn → Mở công khai' : 'Ẩn tạm với khách';
    }
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setVal('ad-qf-title', project.title);
    setVal('ad-qf-client', project.client);
    setVal('ad-qf-category', project.category);
    setVal('ad-qf-location', project.location);
    setVal('ad-qf-drive', project.mediaUrl);
    setVal('ad-qf-summary', project.summary);
  }
}

async function saveActiveAlbumDirectChanges(patch, statusText = 'Đã lưu thay đổi trực tiếp vào Album!') {
  const project = state.activeAlbum;
  if (!project || !project.id || state.isDraftPreview) return;
  const msgEl = document.getElementById('ad-owner-msg');
  if (msgEl) msgEl.textContent = 'Đang cập nhật trực tiếp lên máy chủ...';
  await preserveScrollDuring(async () => {
    const res = await fetch(ownerUrl(`/api/admin/projects/${project.id}`), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-passcode': state.adminPasscode
      },
      body: JSON.stringify(patch)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg = data.error || 'Không thể lưu thay đổi.';
      if (msgEl) msgEl.textContent = errMsg;
      showToast(escapeHtml(errMsg), 'warn');
      return;
    }
    await fetchPortfolio();
    const updated = state.projects.find((p) => p.id === project.id) || data.project;
    if (updated) {
      state.activeAlbum = updated;
      state.activeAlbumPhotos = getProjectPhotos(updated);
      document.getElementById('ad-title').textContent = updated.title || 'Album';
      document.getElementById('ad-meta').textContent = formatCardMeta(updated, true);
      document.getElementById('ad-summary').textContent = updated.summary || '';
      syncAlbumDetailDriveControls(updated);
      syncAlbumDetailOwnerBar();
      renderFullAlbumMasonry();
    }
    if (msgEl) msgEl.innerHTML = statusText;
    showToast(statusText);
  });
}

async function appendFilesToActiveAlbum(fileList) {
  const project = state.activeAlbum;
  if (!project || !project.id || state.isDraftPreview) return;
  const files = Array.from(fileList || []).filter(
    (f) => f && (f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name || ''))
  );
  if (!files.length) return;
  const msgEl = document.getElementById('ad-owner-msg');
  const qPreset = getActiveUploadQualityPreset();
  try {
    const BATCH_SIZE = qPreset.batchSize;
    const batches = [];
    for (let i = 0; i < files.length; i += BATCH_SIZE) batches.push(files.slice(i, i + BATCH_SIZE));
    const results = new Array(batches.length);
    let next = 0;
    let done = 0;
    const workers = Math.min(4, batches.length || 1);
    if (msgEl) msgEl.textContent = `Đang xử lý sắc nét (${qPreset.label}) & tải nối 0 / ${files.length} ảnh mới...`;

    const worker = async () => {
      while (next < batches.length) {
        const idx = next++;
        const chunk = batches[idx];
        const dataUrls = await Promise.all(
          chunk.map((f) => compressImageFile(f, qPreset.maxDim, qPreset.quality, qPreset))
        );
        results[idx] = await uploadBatchWithRetry(dataUrls);
        done = Math.min(files.length, done + chunk.length);
        if (msgEl) msgEl.textContent = `Đang tải nối chuẩn ${qPreset.label}: ${done} / ${files.length} ảnh...`;
      }
    };
    await Promise.all(Array.from({ length: workers }, worker));
    const addedUrls = results.flat().filter(Boolean);
    const mergedGallery = [...getProjectPhotos(project), ...addedUrls];
    await saveActiveAlbumDirectChanges(
      {
        gallery: mergedGallery,
        thumbnail: project.thumbnail || mergedGallery[0],
        duration: `Trọn bộ ${mergedGallery.length} ảnh`
      },
      `Đã thêm trực tiếp <strong>${addedUrls.length}</strong> ảnh mới (Tổng: <strong>${mergedGallery.length}</strong> ảnh)!`
    );
  } catch (err) {
    if (msgEl) msgEl.textContent = err.message || 'Tải nối ảnh thất bại.';
    showToast(escapeHtml(err.message || 'Tải nối ảnh thất bại.'), 'warn');
  } finally {
    const f1 = document.getElementById('ad-owner-add-files');
    const f2 = document.getElementById('ad-owner-add-folder');
    if (f1) f1.value = '';
    if (f2) f2.value = '';
  }
}

function attachMasonryImgLifecycle(img, idx) {
  const markDone = () => img.closest('.ev-masonry-item')?.classList.add('is-loaded');
  if (img.complete && img.naturalWidth > 0) {
    markDone();
    return;
  }
  img.addEventListener('load', markDone, { once: true });
  img.addEventListener('error', () => {
    if (img.dataset.retried === '1') {
      markDone();
      return;
    }
    img.dataset.retried = '1';
    const origSrc = img.getAttribute('src') || '';
    if (!origSrc || origSrc.startsWith('data:') || origSrc.startsWith('blob:')) {
      markDone();
      return;
    }
    setTimeout(() => {
      if (!img.isConnected) return;
      img.addEventListener('load', markDone, { once: true });
      img.addEventListener('error', markDone, { once: true });
      if (IS_STATIC_CDN && (origSrc.startsWith('./uploads/') || origSrc.startsWith('/uploads/'))) {
        img.src = `${REMOTE_API_ORIGIN}/${origSrc.replace(/^\.?\//, '')}`;
      } else {
        const sep = origSrc.includes('?') ? '&' : '?';
        img.src = `${origSrc}${sep}r=1`;
      }
    }, 350 + (idx % 12) * 85);
  }, { once: true });
}

function ensureActiveMasonryUpTo(targetCount) {
  if (typeof window.__ensureMasonryUpTo === 'function') {
    window.__ensureMasonryUpTo(targetCount);
  }
}

function renderFullAlbumMasonry() {
  const photos = state.activeAlbumPhotos || [];
  const project = state.activeAlbum || { title: 'Album' };
  const masonry = document.getElementById('ad-masonry');
  if (!masonry) return;

  if (state.masonryObserver) {
    try { state.masonryObserver.disconnect(); } catch {}
    state.masonryObserver = null;
  }

  const colCount = getMasonryColumnCount();
  state.masonryCols = colCount;
  masonry.classList.remove('cols-2', 'cols-3', 'cols-4');
  masonry.classList.add(`cols-${colCount}`);

  document.querySelectorAll('[data-ms-cols]').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.msCols) === (Number(state.masonryPreferredCols) || 3));
  });

  const totalBadge = document.getElementById('ad-total-badge');
  if (totalBadge) totalBadge.textContent = `Trọn bộ ${photos.length} ảnh sắc nét`;
  const jumpWrap = document.getElementById('ad-jump-wrap');
  const jumpInp = document.getElementById('ad-jump-input');
  if (jumpWrap) jumpWrap.classList.toggle('hidden', photos.length < 16);
  if (jumpInp) jumpInp.max = String(Math.max(1, photos.length));

  const sameAlbumRefresh = Boolean(project?.id && state.masonryLastAlbumId === project.id && state.masonryRenderedCount > 0);
  const initialTarget = sameAlbumRefresh ? Math.max(48, state.masonryRenderedCount) : 48;
  state.masonryLastAlbumId = project?.id || null;
  state.masonryRenderedCount = 0;

  masonry.innerHTML = Array.from({ length: colCount }, () => '<div class="ev-masonry-col"></div>').join('');
  const colEls = Array.from(masonry.querySelectorAll('.ev-masonry-col'));

  let moreWrap = document.getElementById('ad-masonry-more-wrap');
  if (!moreWrap) {
    moreWrap = document.createElement('div');
    moreWrap.id = 'ad-masonry-more-wrap';
    moreWrap.className = 'ev-masonry-more-wrap hidden';
    masonry.insertAdjacentElement('afterend', moreWrap);
  }

  const canLiveCurate = Boolean(state.isOwner && state.ownerQuickEdit && !state.isDraftPreview && project?.id);

  const appendMasonryPhotosUpTo = (targetCount) => {
    const startIdx = state.masonryRenderedCount;
    const endIdx = Math.min(photos.length, Math.max(startIdx, Number(targetCount) || 0));
    if (endIdx > startIdx) {
      for (let idx = startIdx; idx < endIdx; idx++) {
        const imgUrl = photos[idx];
        const displayImgUrl = resolveMediaUrl(imgUrl);
        const eager = idx < colCount * 3;
        const isCover = Boolean(project.thumbnail && imgUrl === project.thumbnail);
        const ownerTools = canLiveCurate
          ? `
            <div class="ev-masonry-owner-tools">
              <button type="button" class="ev-masonry-tool-btn ${isCover ? 'is-cover-active' : ''}" data-ms-cover="${idx}">
                &#9733; ${isCover ? 'Ảnh bìa chính' : 'Đặt làm bìa'}
              </button>
              ${photos.length > 1 ? `<button type="button" class="ev-masonry-tool-btn is-del" data-ms-del="${idx}">&times; Xoá</button>` : ''}
            </div>
          `
          : '';
        const itemHtml = `
          <div class="ev-masonry-item ${isCover && canLiveCurate ? 'is-album-cover' : ''}" data-photo-idx="${idx}" tabindex="0" role="button" aria-label="Phóng to ảnh ${idx + 1} / ${photos.length}">
            ${ownerTools}
            <img src="${escapeAttr(displayImgUrl)}" alt="${escapeAttr(project.title)} — Ảnh ${idx + 1}" loading="${eager ? 'eager' : 'lazy'}" decoding="async" />
            <span class="ev-masonry-idx">#${idx + 1}</span>
          </div>
        `;
        const colEl = colEls[idx % colCount];
        if (colEl) {
          colEl.insertAdjacentHTML('beforeend', itemHtml);
          const addedImg = colEl.lastElementChild?.querySelector('img');
          if (addedImg) attachMasonryImgLifecycle(addedImg, idx);
        }
      }
      state.masonryRenderedCount = endIdx;
    }

    if (state.masonryRenderedCount >= photos.length) {
      moreWrap.classList.add('hidden');
      moreWrap.innerHTML = '';
      if (state.masonryObserver) {
        try { state.masonryObserver.disconnect(); } catch {}
        state.masonryObserver = null;
      }
    } else {
      moreWrap.classList.remove('hidden');
      moreWrap.innerHTML = `
        <span class="ev-masonry-more-status">Đang hiển thị ${state.masonryRenderedCount} / ${photos.length} ảnh — cuộn xuống để tự động mở tiếp</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="ev-outline-pill" id="ad-masonry-more-btn">Hiển thị thêm ảnh ngay (+60)</button>
          <button type="button" class="mini-btn" id="ad-masonry-all-btn">Mở hết ${photos.length} ảnh</button>
        </div>
      `;
      document.getElementById('ad-masonry-more-btn')?.addEventListener('click', () => {
        appendMasonryPhotosUpTo(state.masonryRenderedCount + 60);
      });
      document.getElementById('ad-masonry-all-btn')?.addEventListener('click', () => {
        appendMasonryPhotosUpTo(photos.length);
      });
    }
  };

  window.__ensureMasonryUpTo = appendMasonryPhotosUpTo;
  appendMasonryPhotosUpTo(initialTarget);

  if (state.masonryRenderedCount < photos.length && typeof IntersectionObserver === 'function') {
    state.masonryObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        appendMasonryPhotosUpTo(state.masonryRenderedCount + 48);
      }
    }, { rootMargin: '900px 0px' });
    state.masonryObserver.observe(moreWrap);
  }
}

function presentAlbumDetailProject(project, isDraft = false, skipPushState = false) {
  state.activeAlbum = project;
  state.activeAlbumPhotos = getProjectPhotos(project);
  state.isDraftPreview = Boolean(isDraft);

  if (!isDraft && !skipPushState && project?.id) {
    const query = `?album=${encodeURIComponent(project.id)}`;
    if (window.location.search !== query) {
      try { window.history.pushState({ albumId: project.id }, '', `${window.location.pathname}${query}`); } catch {}
    }
  }

  const homeEl = document.getElementById('home-view');
  const detailEl = document.getElementById('album-detail-view');
  homeEl.classList.add('hidden');
  detailEl.classList.remove('hidden');
  detailEl.classList.remove('is-entering');
  void detailEl.offsetWidth;
  detailEl.classList.add('is-entering');

  const backBtn = document.getElementById('album-back-btn');
  if (backBtn) {
    backBtn.innerHTML = isDraft ? '&larr; Quay lại Quản trị để lưu sản phẩm' : '&larr; Tất cả album';
  }

  // Tô sáng nửa "Ảnh" trên cụm pill Header
  document.getElementById('nav-pill-video').classList.remove('active');
  document.getElementById('nav-pill-photo').classList.add('active');

  document.getElementById('ad-title').textContent = project.title || 'Bản xem thử Album mới';
  document.getElementById('ad-meta').textContent = isDraft
    ? `Xem thử trực tiếp trước khi lưu · ${formatCardMeta(project, true)}`
    : formatCardMeta(project, true);
  document.getElementById('ad-summary').textContent = project.summary || '';

  const cleanUrl = normalizeExternalUrl(project.mediaUrl);
  const topDrive = document.getElementById('ad-drive-link');
  const banner = document.getElementById('ad-drive-banner');
  const bannerBtn = document.getElementById('ad-drive-btn-banner');

  if (cleanUrl && /^https?:\/\//i.test(cleanUrl)) {
    const resolved = resolveClientTargetUrl(cleanUrl);
    topDrive.classList.remove('hidden');
    topDrive.href = resolved;
    banner.classList.remove('hidden');
    bannerBtn.classList.remove('hidden');
    bannerBtn.href = resolved;
    document.getElementById('ad-drive-title').textContent = `Đang hiển thị trực tiếp trọn bộ ${state.activeAlbumPhotos.length} ảnh trong album (giữ nguyên 100% tỷ lệ gốc ngang & dọc).`;
    document.getElementById('ad-drive-sub').textContent = 'Cuộn trang để xem trực tiếp toàn bộ ảnh, bấm vào từng ảnh để xem phóng to hoặc mở thẳng Google Drive để tải tệp gốc.';
  } else {
    topDrive.classList.add('hidden');
    banner.classList.remove('hidden');
    bannerBtn.classList.add('hidden');
    bannerBtn.removeAttribute('href');
    document.getElementById('ad-drive-title').textContent = isDraft
      ? `Đang xem thử trực tiếp toàn bộ ${state.activeAlbumPhotos.length} ảnh trước khi bấm Lưu sản phẩm.`
      : `Đang hiển thị trực tiếp trọn bộ ${state.activeAlbumPhotos.length} ảnh trong album (giữ nguyên 100% tỷ lệ gốc ngang & dọc).`;
    document.getElementById('ad-drive-sub').textContent = isDraft
      ? 'Cuộn trang kiểm tra toàn bộ ảnh hoặc bấm vào từng ảnh để phóng to, sau đó nhấn "← Quay lại Quản trị để lưu sản phẩm".'
      : 'Cuộn trang để xem trực tiếp toàn bộ ảnh trong album hoặc bấm vào từng ảnh để xem phóng to toàn màn hình.';
  }

  syncAlbumDetailOwnerBar();
  renderFullAlbumMasonry();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openAlbumDetailView(projectId) {
  const project = state.projects.find((p) => p.id === projectId);
  if (!project) return;
  presentAlbumDetailProject(project, false, false);
}

function openDraftAlbumPreview() {
  if (!state.formGallery.length) return;
  const draftProj = {
    id: document.getElementById('p-id').value || 'draft-preview',
    title: document.getElementById('p-title').value.trim() || 'Bản xem thử Album mới',
    mediaType: document.getElementById('p-mediaType').value || 'photo',
    category: document.getElementById('p-category').value.trim() || 'Chụp ảnh sự kiện',
    client: document.getElementById('p-client').value.trim() || 'Khách hàng',
    location: document.getElementById('p-location').value.trim() || 'Toàn quốc',
    year: document.getElementById('p-year').value.trim() || '2026',
    duration: document.getElementById('p-duration').value.trim(),
    thumbnail: state.formCover || state.formGallery[0],
    gallery: [...state.formGallery],
    mediaUrl: normalizeExternalUrl(document.getElementById('p-mediaUrl').value),
    summary: document.getElementById('p-summary').value.trim()
  };
  document.getElementById('admin-modal').classList.add('hidden');
  document.body.style.overflow = '';
  presentAlbumDetailProject(draftProj, true, true);
}

function closeAlbumDetailView(scrollToTarget = '#album-tieu-bieu', skipPushState = false) {
  const returnToAdmin = state.isDraftPreview && scrollToTarget === '#album-tieu-bieu';
  if (state.masonryObserver) {
    try { state.masonryObserver.disconnect(); } catch {}
    state.masonryObserver = null;
  }
  state.masonryRenderedCount = 0;
  state.masonryLastAlbumId = null;
  state.activeAlbum = null;
  state.isDraftPreview = false;
  const backBtn = document.getElementById('album-back-btn');
  if (backBtn) backBtn.innerHTML = '&larr; Tất cả album';

  if (!skipPushState && window.location.search.includes('album=')) {
    const hash = (scrollToTarget && scrollToTarget.startsWith('#') && scrollToTarget !== '#top') ? scrollToTarget : '';
    try { window.history.pushState({}, '', `${window.location.pathname}${hash}`); } catch {}
  }

  const homeEl = document.getElementById('home-view');
  const detailEl = document.getElementById('album-detail-view');
  detailEl.classList.add('hidden');
  homeEl.classList.remove('hidden');
  homeEl.classList.remove('is-entering');
  void homeEl.offsetWidth;
  homeEl.classList.add('is-entering');
  const toVideo = scrollToTarget === '#video-tieu-bieu';
  document.getElementById('nav-pill-photo').classList.toggle('active', !toVideo);
  document.getElementById('nav-pill-video').classList.toggle('active', toVideo);

  if (returnToAdmin) {
    openModal('admin-modal');
    return;
  }

  if (scrollToTarget) {
    const el = document.querySelector(scrollToTarget);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

window.addEventListener('popstate', () => {
  const aid = new URLSearchParams(window.location.search).get('album');
  if (aid) {
    const found = state.projects.find((p) => p.id === aid);
    if (found) presentAlbumDetailProject(found, false, true);
  } else if (state.activeAlbum) {
    closeAlbumDetailView('', true);
  }
});

function updateLightboxResolutionMeta(imgEl) {
  const badge = document.getElementById('plb-res-badge');
  const stage = document.getElementById('plb-stage');
  const nw = imgEl?.naturalWidth || 0;
  const nh = imgEl?.naturalHeight || 0;
  if (!nw || !nh) {
    if (badge) badge.classList.add('hidden');
    return;
  }
  const maxSide = Math.max(nw, nh);
  const tier = maxSide >= 3200 ? '4K' : (maxSide >= 2000 ? '2K Retina' : (maxSide >= 1200 ? 'HD' : 'SD'));
  if (badge) {
    badge.textContent = `${nw} × ${nh} · ${tier}`;
    badge.classList.remove('hidden');
  }
  if (stage) {
    const baseFitW = Math.min(window.innerWidth * 0.86, 1380);
    const targetZoomW = Math.round(Math.max(nw * 1.18, baseFitW * 1.72));
    stage.style.setProperty('--plb-zoom-w', `${Math.min(4600, Math.max(1280, targetZoomW))}px`);
  }
}

function setPhotoLightboxZoom(zoomed) {
  state.plbZoomed = Boolean(zoomed);
  const stage = document.getElementById('plb-stage');
  const zoomBtn = document.getElementById('plb-zoom-btn');
  const imgEl = document.getElementById('plb-img');
  if (imgEl && imgEl.naturalWidth) updateLightboxResolutionMeta(imgEl);
  if (stage) {
    stage.classList.toggle('is-zoomed', state.plbZoomed);
    if (state.plbZoomed) {
      requestAnimationFrame(() => {
        stage.scrollLeft = Math.max(0, (stage.scrollWidth - stage.clientWidth) / 2);
        stage.scrollTop = Math.max(0, (stage.scrollHeight - stage.clientHeight) / 2);
      });
    } else {
      stage.scrollLeft = 0;
      stage.scrollTop = 0;
    }
  }
  if (zoomBtn) {
    zoomBtn.classList.toggle('is-active', state.plbZoomed);
    zoomBtn.textContent = state.plbZoomed ? 'Thu vừa khung' : 'Phóng to HD';
  }
}

function stopPhotoSlideshow() {
  if (state.plbSlideshowTimer) {
    clearInterval(state.plbSlideshowTimer);
    state.plbSlideshowTimer = null;
  }
  const btn = document.getElementById('plb-slideshow-btn');
  if (btn) {
    btn.classList.remove('is-active');
    btn.innerHTML = '&#9654; Trình chiếu';
  }
}

function togglePhotoSlideshow() {
  if (state.plbSlideshowTimer) {
    stopPhotoSlideshow();
    return;
  }
  if (state.activeAlbumPhotos.length < 2) return;
  const btn = document.getElementById('plb-slideshow-btn');
  if (btn) {
    btn.classList.add('is-active');
    btn.innerHTML = '&#10074;&#10074; Tạm dừng';
  }
  state.plbSlideshowTimer = setInterval(() => {
    const modal = document.getElementById('photo-lightbox-modal');
    if (!modal || modal.classList.contains('hidden')) {
      stopPhotoSlideshow();
      return;
    }
    stepPhotoLightbox(1);
  }, 3200);
}

function openPhotoLightbox(index, autoPlay = false) {
  if (!state.activeAlbumPhotos.length) return;
  state.plbIndex = Math.max(0, Math.min(state.activeAlbumPhotos.length - 1, Number(index) || 0));
  stopPhotoSlideshow();
  setPhotoLightboxZoom(false);

  const plbDrive = document.getElementById('plb-drive-link');
  const cleanUrl = normalizeExternalUrl(state.activeAlbum?.mediaUrl);
  if (cleanUrl && /^https?:\/\//i.test(cleanUrl)) {
    plbDrive.classList.remove('hidden');
    plbDrive.href = resolveClientTargetUrl(cleanUrl);
  } else {
    plbDrive.classList.add('hidden');
  }
  renderPhotoLightboxStage();
  openModal('photo-lightbox-modal');
  if (autoPlay) togglePhotoSlideshow();
}

function renderPhotoLightboxStage() {
  const photos = state.activeAlbumPhotos;
  const total = photos.length;
  if (!total) return;
  const idx = state.plbIndex;
  const currentUrl = resolveMediaUrl(photos[idx]);

  document.getElementById('plb-counter').textContent = `${idx + 1} / ${total}`;
  const cap = document.getElementById('plb-caption');
  if (cap) cap.textContent = state.activeAlbum?.title ? `· ${state.activeAlbum.title}` : '';
  const badge = document.getElementById('plb-res-badge');
  if (badge) badge.classList.add('hidden');

  const imgEl = document.getElementById('plb-img');
  imgEl.onload = () => updateLightboxResolutionMeta(imgEl);
  imgEl.src = currentUrl;
  if (imgEl.complete && imgEl.naturalWidth > 0) {
    updateLightboxResolutionMeta(imgEl);
  }

  const dlBtn = document.getElementById('plb-download-btn');
  if (dlBtn) {
    dlBtn.href = currentUrl;
    const slug = String(state.activeAlbum?.title || 'album').trim().replace(/\s+/g, '-').toLowerCase();
    dlBtn.setAttribute('download', `${slug}-anh-${String(idx + 1).padStart(3, '0')}.jpg`);
  }

  // Tải trước thông minh 2 ảnh tiếp theo & 1 ảnh trước để chuyển ảnh 0ms không chớp
  [1, 2, -1].forEach((offset) => {
    if (total <= 1) return;
    const nIdx = (idx + offset + total) % total;
    const pre = new Image();
    pre.src = resolveMediaUrl(photos[nIdx]);
  });

  // Dải Filmstrip ảo hoá (tối đa 25 ảnh quanh khung hiện tại -> mượt 120fps dù album 500+ ảnh)
  const strip = document.getElementById('plb-filmstrip');
  if (strip) {
    if (total <= 1) {
      strip.classList.add('hidden');
      strip.innerHTML = '';
    } else {
      strip.classList.remove('hidden');
      const half = 12;
      let start = Math.max(0, idx - half);
      let end = Math.min(total - 1, start + half * 2);
      start = Math.max(0, end - half * 2);
      const thumbs = [];
      for (let i = start; i <= end; i++) {
        thumbs.push(`
          <button type="button" class="ev-film-thumb ${i === idx ? 'is-current' : ''}" data-film-idx="${i}" title="Ảnh #${i + 1}">
            <img src="${escapeAttr(resolveMediaUrl(photos[i]))}" alt="" loading="lazy" decoding="async" />
          </button>
        `);
      }
      strip.innerHTML = thumbs.join('');
    }
  }
}

function stepPhotoLightbox(delta) {
  if (!state.activeAlbumPhotos.length) return;
  if (state.plbZoomed) setPhotoLightboxZoom(false);
  state.plbIndex = (state.plbIndex + delta + state.activeAlbumPhotos.length) % state.activeAlbumPhotos.length;
  renderPhotoLightboxStage();
}

// ================= MODAL CHUNG =================
function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('hidden');
  if (id === 'photo-lightbox-modal') {
    stopPhotoSlideshow();
    setPhotoLightboxZoom(false);
  }
  if (id === 'video-lightbox-modal') {
    stopCinemaPlayback();
    state.vlbProject = null;
  }
  if (id === 'admin-modal') {
    document.querySelectorAll('#p-video-list video').forEach((v) => {
      try { v.pause(); } catch {}
    });
  }
  const anyOpen = ['video-lightbox-modal', 'photo-lightbox-modal', 'admin-modal'].some(
    (mId) => !document.getElementById(mId).classList.contains('hidden')
  );
  if (!anyOpen) document.body.style.overflow = '';
}

// ================= FORM BÁO GIÁ KHÁCH HÀNG =================
async function handleQuoteSubmit(e) {
  e.preventDefault();
  const btn = document.getElementById('quote-submit-btn');
  const feedback = document.getElementById('quote-feedback');
  const form = e.target;

  btn.disabled = true;
  feedback.textContent = 'Đang gửi yêu cầu...';

  try {
    const payload = {
      name: form.name.value,
      contact: form.contact.value,
      service: form.service.value,
      budget: form.budget.value,
      message: form.message.value
    };
    const res = await fetch(apiUrl('/api/inquiries'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Không thể gửi yêu cầu.');
    form.reset();
    feedback.textContent = 'Đã gửi thành công! Chúng tôi sẽ liên hệ báo giá trong ngày.';
    showToast('Đã gửi yêu cầu báo giá thành công! Trịnh Quốc Kiên Media sẽ liên hệ sớm nhất.');
    state.inquiriesCount = (state.inquiriesCount || 0) + 1;
    syncOwnerChrome();
  } catch (err) {
    feedback.textContent = err.message;
    showToast(escapeHtml(err.message), 'warn');
  } finally {
    btn.disabled = false;
  }
}

// ================= QUẢN TRỊ: UPLOAD VIDEO TRỰC TIẾP & TRỌN BỘ ALBUM ẢNH KHÔNG GIỚI HẠN =================
async function openAdminModal() {
  openModal('admin-modal');
  if (state.adminPasscode) {
    await enterAdminDashboard();
  } else {
    showAdminLogin();
  }
}

function showAdminLogin() {
  document.getElementById('admin-login-view').classList.remove('hidden');
  document.getElementById('admin-dashboard-view').classList.add('hidden');
}

function readAdminDraft() {
  try {
    const raw = localStorage.getItem(ADMIN_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function clearAdminDraft() {
  try { localStorage.removeItem(ADMIN_DRAFT_KEY); } catch {}
}

function saveAdminDraft(extraUrls = []) {
  try {
    const editId = document.getElementById('p-id')?.value || '';
    if (editId) return;
    const mergedGallery = [...state.formGallery, ...(Array.isArray(extraUrls) ? extraUrls : [])]
      .filter((u) => typeof u === 'string' && u && !u.startsWith('blob:'));
    const title = document.getElementById('p-title')?.value || '';
    const mediaType = document.getElementById('p-mediaType')?.value || 'photo';
    const category = document.getElementById('p-category')?.value || '';
    const client = document.getElementById('p-client')?.value || '';
    const location = document.getElementById('p-location')?.value || '';
    const year = document.getElementById('p-year')?.value || '2026';
    const duration = document.getElementById('p-duration')?.value || '';
    const role = document.getElementById('p-role')?.value || '';
    const mediaUrl = document.getElementById('p-mediaUrl')?.value || '';
    const summary = document.getElementById('p-summary')?.value || '';
    const hasContent = Boolean(
      title.trim() || client.trim() || mediaUrl.trim() || summary.trim() ||
      mergedGallery.length || state.formVideos.length
    );
    if (!hasContent) {
      clearAdminDraft();
      return;
    }
    const payload = {
      title,
      mediaType,
      category,
      client,
      location,
      year,
      duration,
      role,
      mediaUrl,
      summary,
      formGallery: mergedGallery,
      formCover: (state.formCover && !state.formCover.startsWith('blob:')) ? state.formCover : (mergedGallery[0] || ''),
      formVideos: state.formVideos,
      savedAt: Date.now()
    };
    localStorage.setItem(ADMIN_DRAFT_KEY, JSON.stringify(payload));
  } catch {}
}

function restoreAdminDraftIfAny() {
  const editId = document.getElementById('p-id')?.value || '';
  if (editId || state.formGallery.length || state.formVideos.length) return;
  const draft = readAdminDraft();
  if (!draft) return;
  const draftGal = Array.isArray(draft.formGallery) ? draft.formGallery.filter((u) => typeof u === 'string' && u && !u.startsWith('blob:')) : [];
  const draftVids = Array.isArray(draft.formVideos) ? draft.formVideos : [];
  const hasDraft = Boolean((draft.title && draft.title.trim()) || draftGal.length || draftVids.length);
  if (!hasDraft) return;

  const setVal = (id, val) => { const el = document.getElementById(id); if (el && val !== undefined) el.value = val; };
  setVal('p-title', draft.title || '');
  setVal('p-mediaType', draft.mediaType || 'photo');
  setVal('p-category', draft.category || '');
  setVal('p-client', draft.client || '');
  setVal('p-location', draft.location || '');
  setVal('p-year', draft.year || '2026');
  setVal('p-duration', draft.duration || '');
  setVal('p-role', draft.role || '');
  setVal('p-mediaUrl', draft.mediaUrl || '');
  setVal('p-summary', draft.summary || '');

  state.formVideos = draftVids;
  state.formGallery = draftGal;
  state.formCover = draft.formCover || draftGal[0] || '';
  updateAdminFormTypeUI();
  renderFormVideoManager();
  renderFormGalleryManager();

  const prog = document.getElementById('p-upload-progress');
  const msg = document.getElementById('project-form-msg');
  const notice = `Đã khôi phục bản nháp chưa lưu (${draftGal.length} ảnh) — bấm "Lưu sản phẩm" bên dưới để hoàn tất!`;
  if (prog) prog.textContent = notice;
  if (msg && draft.title) msg.textContent = `Đang có bản nháp "${draft.title}" chưa lưu chính thức.`;
}

function syncDeployBundleLinks(hasDeployBundles) {
  const portalBtn = document.getElementById('deploy-open-portal-btn');
  const fullBtn = document.getElementById('deploy-dl-full-btn');
  const webBtn = document.getElementById('deploy-dl-web-btn');
  const backupBtn = document.getElementById('deploy-dl-backup-btn');
  if (portalBtn) {
    portalBtn.href = state.adminPasscode ? ownerUrl('/tai-ve') : '/tai-ve';
    if (typeof hasDeployBundles === 'boolean') portalBtn.classList.toggle('hidden', !hasDeployBundles);
  }
  if (fullBtn) {
    fullBtn.href = state.adminPasscode ? ownerUrl('/api/admin/deploy-bundle?kind=full') : '#';
    if (typeof hasDeployBundles === 'boolean') fullBtn.classList.toggle('hidden', !hasDeployBundles);
  }
  if (webBtn) {
    webBtn.href = state.adminPasscode ? ownerUrl('/api/admin/deploy-bundle?kind=web') : '#';
    if (typeof hasDeployBundles === 'boolean') webBtn.classList.toggle('hidden', !hasDeployBundles);
  }
  if (backupBtn) {
    backupBtn.href = state.adminPasscode ? ownerUrl('/api/admin/deploy-bundle?kind=backup') : '#';
  }
}

async function refreshSystemHealth(showToastFeedback = false) {
  if (!state.adminPasscode) return;
  syncDeployBundleLinks();
  const pill = document.getElementById('health-status-pill');
  const t0 = performance.now();
  try {
    let res = await fetch(ownerUrl('/api/admin/health'), {
      headers: { 'x-admin-passcode': state.adminPasscode }
    });
    if (!res.ok && res.status !== 401) {
      await new Promise((r) => setTimeout(r, 320));
      res = await fetch(ownerUrl('/api/admin/health'), {
        headers: { 'x-admin-passcode': state.adminPasscode }
      });
    }
    const pingMs = Math.max(1, Math.round(performance.now() - t0));
    if (!res.ok) return;
    const h = await res.json();
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setTxt('hm-projects', `${h.projectsCount} (${h.customProjectsCount} của bạn)`);
    setTxt('hm-photos', `${h.totalPhotosCount} ảnh`);
    setTxt('hm-videos', `${h.totalVideosCount} video`);
    setTxt('hm-storage', `${h.uploadsTotalMB} MB (${h.uploadsFileCount} tệp)`);
    const modeNote = document.getElementById('admin-storage-mode-note');
    if (modeNote && h.storageMode) {
      modeNote.textContent = h.storageMode === 'PERSISTENT_VOLUME'
        ? 'Chế độ lưu trữ: Ổ đĩa bền vững Cloud (Persistent Volume) — an toàn khi triển khai lại. Hỗ trợ sao lưu di động kèm ảnh gốc.'
        : 'Chế độ lưu trữ: Cục bộ sẵn sàng đóng gói. Tải gói ZIP để đẩy lên GitHub và triển khai Render/Railway, hoặc tải sao lưu kèm ảnh gốc.';
    }
    syncDeployBundleLinks(Boolean(h.hasDeployBundles));
    if (pill) pill.innerHTML = `&#9679; Hoạt động mượt &middot; Phản hồi ${pingMs}ms`;
    if (showToastFeedback) {
      showToast(`Đã đồng bộ hệ thống (${h.totalPhotosCount} ảnh · ${h.uploadsTotalMB} MB · Phản hồi ${pingMs}ms)!`);
    }
  } catch {
    if (pill) pill.textContent = 'Đang đồng bộ kết nối...';
  }
}

function switchAdminTab(target) {
  document.querySelectorAll('.admin-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.adminTab === target);
  });
  document.querySelectorAll('.admin-pane').forEach((pane) => {
    pane.classList.toggle('hidden', pane.id !== `pane-${target}`);
  });
  if (target === 'security') {
    refreshSystemHealth(false);
  }
}

async function enterAdminDashboard() {
  try {
    let res = await fetch(ownerUrl('/api/admin/inquiries'), {
      headers: { 'x-admin-passcode': state.adminPasscode }
    });
    if (!res.ok && res.status !== 401) {
      await new Promise((r) => setTimeout(r, 320));
      res = await fetch(ownerUrl('/api/admin/inquiries'), {
        headers: { 'x-admin-passcode': state.adminPasscode }
      });
    }
    if (res.status === 401) {
      clearOwnerSession();
      syncOwnerChrome();
      showAdminLogin();
      return;
    }
    if (res.ok) {
      const data = await res.json();
      state.inquiries = data.inquiries || [];
      state.inquiriesCount = state.inquiries.length;
    } else if (!state.isOwner) {
      showAdminLogin();
      return;
    }
    state.isOwner = true;
    await fetchPortfolio().catch(() => {});
    document.getElementById('admin-login-view').classList.add('hidden');
    document.getElementById('admin-dashboard-view').classList.remove('hidden');
    updateAdminFormTypeUI();
    renderFormVideoManager();
    renderFormGalleryManager();
    restoreAdminDraftIfAny();
    renderAdminProjects();
    renderAdminInquiries();
    fillStudioForm();
    syncOwnerChrome();
    syncDeployBundleLinks();
    refreshSystemHealth(false);
  } catch {
    if (state.isOwner) {
      document.getElementById('admin-login-view').classList.add('hidden');
      document.getElementById('admin-dashboard-view').classList.remove('hidden');
      renderAdminProjects();
      renderAdminInquiries();
      fillStudioForm();
      syncDeployBundleLinks();
    } else {
      showAdminLogin();
    }
  }
}

function updateAdminFormTypeUI() {
  const mediaType = document.getElementById('p-mediaType').value;
  const videoBox = document.getElementById('p-video-upload-box');
  const galLabel = document.getElementById('p-gallery-box-label');
  const isVideo = mediaType === 'video' || state.formVideos.length > 0;
  if (videoBox) videoBox.classList.toggle('hidden', !isVideo);
  if (galLabel) {
    galLabel.textContent = mediaType === 'video'
      ? 'Ảnh bìa & Bộ ảnh hậu trường đi kèm (Tuỳ chọn — tự lấy khung hình đầu video nếu để trống)'
      : 'Trọn bộ ảnh Album — Khách xem trực tiếp toàn bộ trên trang (Không giới hạn số lượng) *';
  }
}

const UPLOAD_QUALITY_PRESETS = {
  '2k': { key: '2k', maxDim: 2560, quality: 0.92, batchSize: 5, keepOriginalUnderBytes: 4.5 * 1024 * 1024, label: '2K Retina' },
  '4k': { key: '4k', maxDim: 3840, quality: 0.95, batchSize: 3, keepOriginalUnderBytes: 9 * 1024 * 1024, label: '4K Studio' },
  'original': { key: 'original', maxDim: 8192, quality: 0.97, batchSize: 2, keepOriginalUnderBytes: 25 * 1024 * 1024, isOriginal: true, label: 'Ảnh gốc 100%' },
  'hd': { key: 'hd', maxDim: 1920, quality: 0.88, batchSize: 8, keepOriginalUnderBytes: 2 * 1024 * 1024, label: 'Full HD' }
};

function getActiveUploadQualityPreset() {
  let saved = '2k';
  try {
    saved = localStorage.getItem('tqk_upload_quality_preset') || '2k';
  } catch {}
  const sel = document.getElementById('p-upload-quality') || document.getElementById('ad-owner-quality');
  const key = (sel && UPLOAD_QUALITY_PRESETS[sel.value]) ? sel.value : (UPLOAD_QUALITY_PRESETS[saved] ? saved : '2k');
  return UPLOAD_QUALITY_PRESETS[key];
}

function syncUploadQualitySelectors(nextKey) {
  const validKey = UPLOAD_QUALITY_PRESETS[nextKey] ? nextKey : '2k';
  try {
    localStorage.setItem('tqk_upload_quality_preset', validKey);
  } catch {}
  ['p-upload-quality', 'ad-owner-quality'].forEach((id) => {
    const el = document.getElementById(id);
    if (el && el.value !== validKey) el.value = validKey;
  });
}

function detectSupportedRawMime(file) {
  const t = String(file?.type || '').toLowerCase();
  if (t === 'image/jpeg' || t === 'image/jpg') return 'image/jpeg';
  if (t === 'image/png') return 'image/png';
  if (t === 'image/webp') return 'image/webp';
  const name = String(file?.name || '').toLowerCase();
  if (/\.jpe?g$/.test(name)) return 'image/jpeg';
  if (/\.png$/.test(name)) return 'image/png';
  if (/\.webp$/.test(name)) return 'image/webp';
  return '';
}

function readFileAsDataUrl(file, forcedMime = '') {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Không đọc được tệp ${file?.name || 'ảnh'}`));
    reader.onload = () => {
      let res = String(reader.result || '');
      if (forcedMime && res.startsWith('data:application/octet-stream;base64,')) {
        res = `data:${forcedMime};base64,${res.split(',')[1]}`;
      }
      resolve(res);
    };
    reader.readAsDataURL(file);
  });
}

function drawHighQualityMultiStep(source, srcW, srcH, dstW, dstH) {
  let curSource = source;
  let curW = srcW;
  let curH = srcH;

  // Giảm kích thước từng bậc 50% với imageSmoothingQuality='high' (chống răng cưa & vỡ chi tiết tóc/vải/kiến trúc)
  while (curW * 0.5 > dstW * 1.15 && curH * 0.5 > dstH * 1.15) {
    const stepW = Math.max(dstW, Math.round(curW * 0.5));
    const stepH = Math.max(dstH, Math.round(curH * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = stepW;
    stepCanvas.height = stepH;
    const sctx = stepCanvas.getContext('2d');
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(curSource, 0, 0, stepW, stepH);
    curSource = stepCanvas;
    curW = stepW;
    curH = stepH;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = dstW;
  outCanvas.height = dstH;
  const ctx = outCanvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(curSource, 0, 0, dstW, dstH);
  return outCanvas;
}

async function compressImageFile(file, maxDim = 2560, quality = 0.92, opts = {}) {
  const rawMime = detectSupportedRawMime(file);
  const keepUnder = Number(opts.keepOriginalUnderBytes) || (4.5 * 1024 * 1024);

  // Chế độ giữ nguyên tệp gốc 100% không qua nén lại Canvas
  if (opts.isOriginal && rawMime && file.size <= 25 * 1024 * 1024) {
    return readFileAsDataUrl(file, rawMime);
  }

  const outMime = (opts.preserveAlpha && (rawMime === 'image/png' || rawMime === 'image/webp'))
    ? rawMime
    : (rawMime === 'image/webp' ? 'image/webp' : 'image/jpeg');

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const srcW = bitmap.width;
        const srcH = bitmap.height;
        // Nếu ảnh gốc đã vừa độ phân giải chuẩn và dung lượng hợp lý -> giữ nguyên 100% bit gốc, không nén lại lần 2
        if (rawMime && srcW <= maxDim && srcH <= maxDim && file.size <= keepUnder) {
          return await readFileAsDataUrl(file, rawMime);
        }
        let width = srcW;
        let height = srcH;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = drawHighQualityMultiStep(bitmap, srcW, srcH, width, height);
        return outMime === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL(outMime, quality);
      } finally {
        try { bitmap.close(); } catch {}
      }
    } catch {
      // Fallback sang Image element nếu createImageBitmap lỗi
    }
  }
  return new Promise((resolve, reject) => {
    const tmpUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(tmpUrl);
      reject(new Error(`Tệp ảnh ${file.name} không hợp lệ`));
    };
    img.onload = async () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (rawMime && srcW <= maxDim && srcH <= maxDim && file.size <= keepUnder) {
          resolve(await readFileAsDataUrl(file, rawMime));
          return;
        }
        let width = srcW;
        let height = srcH;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = drawHighQualityMultiStep(img, srcW, srcH, width, height);
        resolve(outMime === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL(outMime, quality));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(tmpUrl);
      }
    };
    img.src = tmpUrl;
  });
}

function captureVideoElementPosterDataUrl(videoEl, maxDim = 1920) {
  const srcW = videoEl.videoWidth || 1920;
  const srcH = videoEl.videoHeight || 1080;
  let w = srcW;
  let h = srcH;
  if (w > maxDim || h > maxDim) {
    if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
    else { w = Math.round((w * maxDim) / h); h = maxDim; }
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(videoEl, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.92);
}

function inspectVideoFile(file) {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    let settled = false;

    const finish = (meta) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      v.removeAttribute('src');
      try { v.load(); } catch {}
      resolve(meta);
    };

    const timer = setTimeout(() => finish({ duration: 0, posterDataUrl: '' }), 6500);
    v.onloadedmetadata = () => {
      const targetTime = (v.duration && Number.isFinite(v.duration))
        ? Math.min(1.0, Math.max(0.08, v.duration * 0.15))
        : 0.1;
      try { v.currentTime = targetTime; } catch { finish({ duration: v.duration || 0, posterDataUrl: '' }); }
    };
    v.onseeked = () => {
      try { finish({ duration: v.duration || 0, posterDataUrl: captureVideoElementPosterDataUrl(v, 1280) }); }
      catch { finish({ duration: v.duration || 0, posterDataUrl: '' }); }
    };
    v.onerror = () => finish({ duration: 0, posterDataUrl: '' });
    v.src = objectUrl;
  });
}

async function uploadImageDataUrl(dataUrl) {
  const res = await fetch(ownerUrl('/api/admin/upload'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-passcode': state.adminPasscode },
    body: JSON.stringify({ dataUrl })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Tải ảnh thất bại.');
  return data.url;
}

function uploadVideoFileWithProgress(file, onProgress) {
  return new Promise((resolve, reject) => {
    const extMatch = (file.name || '').match(/\.([a-z0-9]+)$/i);
    let ext = extMatch ? extMatch[1].toLowerCase() : 'mp4';
    if (ext === 'qt') ext = 'mov';
    if (!['mp4', 'webm', 'mov', 'm4v'].includes(ext)) ext = 'mp4';

    const xhr = new XMLHttpRequest();
    xhr.open('POST', ownerUrl('/api/admin/upload-video'));
    xhr.setRequestHeader('x-admin-passcode', state.adminPasscode);
    xhr.setRequestHeader('x-file-ext', ext);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && data.url) resolve(data.url);
        else reject(new Error(data.error || 'Tải tệp video thất bại.'));
      } catch {
        reject(new Error('Phản hồi máy chủ không hợp lệ.'));
      }
    };
    xhr.onerror = () => reject(new Error('Lỗi kết nối khi tải video.'));
    xhr.send(file);
  });
}

function describeVideoSource(v) {
  const k = v.kind || detectVideoKind(v.url);
  if (k === 'file') return 'Tệp video phát trực tiếp (.MP4 / .MOV / .WebM)';
  if (k === 'youtube_short') return 'Video dọc YouTube Shorts';
  if (k === 'youtube') return 'Video nhúng YouTube';
  if (k === 'vimeo') return 'Video nhúng Vimeo';
  if (k === 'drive_file') return 'Tệp video nhúng Google Drive';
  return 'Liên kết video ngoài';
}

function renderFormVideoManager() {
  const list = document.getElementById('p-video-list');
  const countLabel = document.getElementById('p-video-count-label');
  const clearBtn = document.getElementById('p-clear-videos-btn');
  if (!list || !countLabel || !clearBtn) return;

  const total = state.formVideos.length;
  updateAdminFormTypeUI();

  if (!total) {
    countLabel.textContent = 'Chưa có video nào (tải tệp từ máy hoặc dán link video)';
    clearBtn.classList.add('hidden');
    list.innerHTML = '';
    return;
  }

  countLabel.textContent = `Đã có ${total} video sẵn sàng phát trực tiếp`;
  clearBtn.classList.remove('hidden');

  list.innerHTML = state.formVideos.map((v, idx) => {
    const isDirect = isDirectVideoFileUrl(v.url);
    return `
      <div class="admin-video-card">
        <div class="admin-video-preview">
          ${isDirect
            ? renderNativeVideoTag(v.url, v.poster || '', false, true)
            : `<div class="admin-video-platform">${escapeHtml(describeVideoSource(v))}</div>`
          }
        </div>
        <div class="admin-video-meta">
          <input type="text" class="admin-video-title-input" data-vid-title="${idx}" value="${escapeAttr(v.title || `Video ${idx + 1}`)}" />
          <div class="admin-video-sub">${escapeHtml(describeVideoSource(v))}${v.durationText ? ` · ${escapeHtml(v.durationText)}` : ''}</div>
          <div class="admin-video-actions">
            ${isDirect ? `<button type="button" class="mini-btn" data-vid-capture="${idx}">Chụp khung hình làm ảnh bìa</button>` : ''}
            <button type="button" class="mini-btn" data-vid-move="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>&uarr;</button>
            <button type="button" class="mini-btn" data-vid-move="${idx}" data-dir="1" ${idx === total - 1 ? 'disabled' : ''}>&darr;</button>
            <button type="button" class="mini-btn danger" data-vid-del="${idx}">Xoá</button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  list.querySelectorAll('[data-vid-title]').forEach((inp) => {
    inp.addEventListener('input', () => {
      const i = Number(inp.dataset.vidTitle);
      if (state.formVideos[i]) state.formVideos[i].title = inp.value;
    });
  });
  list.querySelectorAll('[data-vid-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.formVideos.splice(Number(btn.dataset.vidDel), 1);
      renderFormVideoManager();
    });
  });
  list.querySelectorAll('[data-vid-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.vidMove);
      const t = i + Number(btn.dataset.dir);
      if (t < 0 || t >= state.formVideos.length) return;
      const tmp = state.formVideos[i]; state.formVideos[i] = state.formVideos[t]; state.formVideos[t] = tmp;
      renderFormVideoManager();
    });
  });
  list.querySelectorAll('[data-vid-capture]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const i = Number(btn.dataset.vidCapture);
      const videoEl = btn.closest('.admin-video-card')?.querySelector('video');
      const prog = document.getElementById('p-video-progress');
      if (!videoEl || !videoEl.videoWidth) {
        prog.textContent = 'Hãy chờ video tải xong khung hình rồi nhấn chụp.';
        return;
      }
      try {
        prog.textContent = 'Đang chụp khung hình Full HD làm ảnh bìa...';
        const dataUrl = captureVideoElementPosterDataUrl(videoEl, 1920);
        const uploadedUrl = await uploadImageDataUrl(dataUrl);
        state.formVideos[i].poster = uploadedUrl;
        state.formCover = uploadedUrl;
        if (!state.formGallery.includes(uploadedUrl)) state.formGallery.unshift(uploadedUrl);
        renderFormVideoManager();
        renderFormGalleryManager();
        prog.textContent = 'Đã cập nhật ảnh bìa từ khung hình!';
      } catch (err) {
        prog.textContent = err.message || 'Không chụp được khung hình.';
      }
    });
  });
}

async function handleVideoFilesUpload(fileList) {
  const files = Array.from(fileList || []).filter((f) =>
    f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/i.test(f.name || '')
  );
  if (!files.length) return;

  const prog = document.getElementById('p-video-progress');
  const saveBtn = document.getElementById('save-project-btn');
  saveBtn.disabled = true;

  try {
    let added = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      prog.textContent = `Đang đọc khung hình video ${i + 1} / ${files.length}...`;
      const meta = await inspectVideoFile(file);

      let posterUrl = '';
      if (meta.posterDataUrl) posterUrl = await uploadImageDataUrl(meta.posterDataUrl);

      const uploadedVideoUrl = await uploadVideoFileWithProgress(file, (pct) => {
        prog.textContent = `Đang tải video ${i + 1} / ${files.length}: ${pct}%...`;
      });

      const cleanBaseTitle = (file.name || '').replace(/\.[^.]+$/, '') || `Video ${state.formVideos.length + 1}`;
      const durationText = meta.duration ? formatDurationVi(meta.duration) : '';

      state.formVideos.push({
        id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: cleanBaseTitle,
        kind: 'file',
        url: uploadedVideoUrl,
        mimeType: file.type || 'video/mp4',
        durationText,
        poster: posterUrl
      });

      if (posterUrl) {
        if (!state.formCover) state.formCover = posterUrl;
        if (!state.formGallery.includes(posterUrl)) state.formGallery.push(posterUrl);
      }
      const durInput = document.getElementById('p-duration');
      if (durInput && !durInput.value.trim() && durationText) durInput.value = durationText;
      added++;
    }
    renderFormVideoManager();
    renderFormGalleryManager();
    prog.textContent = `Đã tải xong ${added} video — sẵn sàng xem trực tiếp!`;
  } catch (err) {
    prog.textContent = err.message || 'Có lỗi khi tải video lên.';
  } finally {
    saveBtn.disabled = false;
    document.getElementById('p-video-files').value = '';
  }
}

function renderFormGalleryManager() {
  const grid = document.getElementById('p-gallery-grid');
  const countLabel = document.getElementById('p-gallery-count-label');
  const clearBtn = document.getElementById('p-clear-gallery-btn');
  const previewBtn = document.getElementById('p-preview-draft-btn');
  const reverseBtn = document.getElementById('p-reverse-gallery-btn');
  const total = state.formGallery.length;

  if (!total) {
    const isVideo = document.getElementById('p-mediaType').value === 'video';
    countLabel.textContent = isVideo
      ? 'Chưa thêm ảnh hậu trường (tự dùng khung hình từ video làm bìa)'
      : 'Chưa có ảnh nào trong album (tải không giới hạn số lượng)';
    clearBtn.classList.add('hidden');
    if (previewBtn) previewBtn.classList.add('hidden');
    if (reverseBtn) reverseBtn.classList.add('hidden');
    grid.innerHTML = '';
    document.getElementById('p-thumbnail').value = state.formCover || '';
    return;
  }

  if (!state.formCover || !state.formGallery.includes(state.formCover)) {
    state.formCover = state.formGallery[0];
  }
  document.getElementById('p-thumbnail').value = state.formCover;

  countLabel.textContent = `Đã có trọn bộ ${total} ảnh (chọn "Ảnh bìa" hoặc kéo-thả từng ô để đổi vị trí)`;
  clearBtn.classList.remove('hidden');
  if (previewBtn) previewBtn.classList.remove('hidden');
  if (reverseBtn) reverseBtn.classList.toggle('hidden', total < 2);

  grid.innerHTML = state.formGallery.map((url, idx) => {
    const isCover = url === state.formCover;
    return `
      <div class="admin-gallery-tile ${isCover ? 'is-cover' : ''}" draggable="true" data-tile-idx="${idx}">
        <span class="tile-num">#${idx + 1}</span>
        <button type="button" class="tile-del-btn" data-del-idx="${idx}">&times;</button>
        <img src="${escapeAttr(resolveMediaUrl(url))}" alt="Ảnh ${idx + 1}" loading="${idx < 18 ? 'eager' : 'lazy'}" decoding="async" draggable="false" />
        <div class="tile-footer">
          <button type="button" class="tile-cover-btn" data-cover-idx="${idx}">${isCover ? 'Ảnh bìa' : 'Đặt làm bìa'}</button>
          <div class="tile-move-group">
            <button type="button" class="tile-move-btn" data-move-idx="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>&larr;</button>
            <button type="button" class="tile-move-btn" data-move-idx="${idx}" data-dir="1" ${idx === total - 1 ? 'disabled' : ''}>&rarr;</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

async function extractDroppedImageFiles(dataTransfer) {
  const isImgFile = (f) => Boolean(f && (f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name || '')));
  const items = Array.from(dataTransfer?.items || []);
  const entries = items
    .map((it) => (typeof it.webkitGetAsEntry === 'function' ? it.webkitGetAsEntry() : null))
    .filter(Boolean);

  if (!entries.length || !entries.some((en) => en.isDirectory)) {
    return Array.from(dataTransfer?.files || []).filter(isImgFile);
  }

  const outFiles = [];
  const walkEntry = async (entry) => {
    if (entry.isFile) {
      const file = await new Promise((res) => entry.file(res, () => res(null)));
      if (isImgFile(file)) outFiles.push(file);
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      while (true) {
        const batch = await new Promise((res) => reader.readEntries(res, () => res([])));
        if (!batch || !batch.length) break;
        for (const child of batch) await walkEntry(child);
      }
    }
  };

  for (const en of entries) await walkEntry(en);
  outFiles.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true }));
  return outFiles;
}

async function uploadBatchWithRetry(dataUrls) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(ownerUrl('/api/admin/upload-batch'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-passcode': state.adminPasscode },
        body: JSON.stringify({ dataUrls })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Tải loạt ảnh thất bại.');
      if (Array.isArray(data.urls) && data.urls.length) return data.urls;
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 400));
    }
  }
  // Fallback tải từng ảnh lẻ nếu gửi theo lô qua proxy bị nghẽn
  const singleUrls = [];
  for (const dataUrl of dataUrls) {
    try {
      const u = await uploadImageDataUrl(dataUrl);
      if (u) singleUrls.push(u);
    } catch (err) {
      lastErr = err;
    }
  }
  if (!singleUrls.length) throw lastErr || new Error('Tải loạt ảnh thất bại.');
  return singleUrls;
}

async function handleBatchFilesUpload(fileList) {
  const files = Array.from(fileList || []).filter(
    (f) => f && (f.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(f.name || ''))
  );
  if (!files.length) return;

  const progress = document.getElementById('p-upload-progress');
  const saveBtn = document.getElementById('save-project-btn');
  const barWrap = document.getElementById('p-upload-bar-wrap');
  const barFill = document.getElementById('p-upload-bar');

  // Hiển thị ngay ảnh xem trước tạm (< 50ms) để quản trị thấy ảnh tức thì
  const tempBlobUrls = files.map((f) => URL.createObjectURL(f));
  const initialExistingCount = state.formGallery.length;
  state.formGallery.push(...tempBlobUrls);
  if (!state.formCover && state.formGallery.length) state.formCover = state.formGallery[0];
  renderFormGalleryManager();

  const qPreset = getActiveUploadQualityPreset();
  if (barWrap && barFill) {
    barWrap.classList.remove('hidden');
    barFill.style.width = '2%';
  }
  progress.textContent = `Đang xử lý sắc nét chuẩn ${qPreset.label} & tải song song 0 / ${files.length} ảnh...`;

  saveBtn.disabled = true;

  try {
    const BATCH_SIZE = qPreset.batchSize;
    const batches = [];
    for (let start = 0; start < files.length; start += BATCH_SIZE) {
      batches.push(files.slice(start, start + BATCH_SIZE));
    }

    const batchResults = new Array(batches.length);
    let nextIdx = 0;
    let doneFiles = 0;
    const CONCURRENCY = Math.min(4, batches.length || 1);

    const runWorker = async () => {
      while (nextIdx < batches.length) {
        const myIdx = nextIdx++;
        const chunk = batches[myIdx];
        const dataUrls = await Promise.all(
          chunk.map((f) => compressImageFile(f, qPreset.maxDim, qPreset.quality, qPreset))
        );
        const urls = await uploadBatchWithRetry(dataUrls);
        batchResults[myIdx] = urls;
        doneFiles = Math.min(files.length, doneFiles + chunk.length);
        const pct = Math.max(4, Math.min(99, Math.round((doneFiles / files.length) * 100)));
        if (barFill) barFill.style.width = `${pct}%`;
        progress.textContent = `Đang tải lên (${qPreset.label}): ${doneFiles} / ${files.length} ảnh (${pct}%)...`;

        // Cập nhật nháp các ảnh đã lên máy chủ ngay sau mỗi lô để F5 không mất
        const readySoFar = [];
        for (let j = 0; j < batchResults.length; j++) {
          if (Array.isArray(batchResults[j])) readySoFar.push(...batchResults[j]);
        }
        const persistedExisting = state.formGallery.slice(0, initialExistingCount);
        const prevStateGallery = state.formGallery;
        state.formGallery = [...persistedExisting, ...readySoFar];
        saveAdminDraft();
        state.formGallery = prevStateGallery;
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, runWorker));

    const uploadedUrls = batchResults.flat().filter(Boolean);
    const hadBlobCover = tempBlobUrls.includes(state.formCover);
    state.formGallery.splice(initialExistingCount, tempBlobUrls.length, ...uploadedUrls);
    if ((hadBlobCover || !state.formCover) && uploadedUrls.length) {
      state.formCover = uploadedUrls[0];
    }

    const durInp = document.getElementById('p-duration');
    if (durInp && (!durInp.value.trim() || /^Trọn bộ \d+ ảnh$/i.test(durInp.value.trim()))) {
      durInp.value = `Trọn bộ ${state.formGallery.length} ảnh`;
    }

    renderFormGalleryManager();
    saveAdminDraft();

    if (barFill) barFill.style.width = '100%';
    progress.textContent = `Đã tải thành công trọn bộ ${uploadedUrls.length} ảnh (Tổng: ${state.formGallery.length} ảnh)! Bấm "Lưu sản phẩm" bên dưới để hoàn tất.`;
    if (barWrap) {
      setTimeout(() => {
        if (barWrap.isConnected) barWrap.classList.add('hidden');
      }, 1200);
    }
  } catch (err) {
    state.formGallery = state.formGallery.filter((u) => typeof u === 'string' && !u.startsWith('blob:'));
    if (state.formCover && state.formCover.startsWith('blob:')) state.formCover = state.formGallery[0] || '';
    renderFormGalleryManager();
    progress.textContent = err.message || 'Có lỗi khi tải ảnh.';
    if (barWrap) barWrap.classList.add('hidden');
  } finally {
    tempBlobUrls.forEach((u) => { try { URL.revokeObjectURL(u); } catch {} });
    saveBtn.disabled = false;
    const fInp = document.getElementById('p-gallery-files');
    const dInp = document.getElementById('p-gallery-folder');
    if (fInp) fInp.value = '';
    if (dInp) dInp.value = '';
  }
}

function renderAdminProjects() {
  document.getElementById('admin-project-count').textContent = state.projects.length;
  const list = document.getElementById('admin-project-list');
  const q = (state.adminSearch || '').trim().toLowerCase();
  const f = state.adminFilter || 'all';

  const filtered = state.projects.filter((p) => {
    if (f === 'custom' && isSampleProjectId(p.id)) return false;
    if (f === 'photo' && p.mediaType === 'video') return false;
    if (f === 'video' && p.mediaType !== 'video') return false;
    if (f === 'pinned' && !p.pinned) return false;
    if (f === 'hidden' && !p.hidden) return false;
    if (q) {
      const hay = `${p.title} ${p.client || ''} ${p.category || ''} ${p.location || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    list.innerHTML = `<p style="color:var(--text-soft);font-size:0.86rem;margin:8px 0;">Không có sản phẩm nào khớp với bộ lọc hiện tại.</p>`;
    return;
  }

  list.innerHTML = filtered.map((p) => {
    const pCnt = getProjectPhotos(p).length;
    const vCnt = getProjectVideos(p).length;
    const countMeta = p.mediaType === 'video'
      ? `${vCnt} video${pCnt ? ` · ${pCnt} ảnh kèm` : ''}`
      : `${pCnt} ảnh`;
    const isSample = isSampleProjectId(p.id);
    const flags = [
      p.pinned ? '★ Đang ghim' : '',
      p.hidden ? 'Đang ẩn' : '',
      isSample ? 'Mẫu' : 'Của tôi'
    ].filter(Boolean).join(' · ');

    return `
      <div class="admin-item ${p.pinned ? 'is-pinned' : ''} ${p.hidden ? 'is-hidden' : ''}">
        <img src="${escapeAttr(resolveMediaUrl(p.thumbnail || '/assets/skincare-photo.jpg'))}" alt="" loading="lazy" />
        <div style="min-width:0;">
          <div class="admin-item-title">${p.pinned ? '&#9733; ' : ''}${escapeHtml(p.title)}</div>
          <div class="admin-item-sub">${p.mediaType === 'video' ? 'Video' : 'Album ảnh'} · ${countMeta} · ${escapeHtml(p.year)}${flags ? ` · <strong>${escapeHtml(flags)}</strong>` : ''}</div>
        </div>
        <div class="admin-item-actions">
          <button type="button" class="mini-btn ${p.pinned ? 'accent-mini' : ''}" data-pin-id="${escapeAttr(p.id)}" title="${p.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}">&#9733;</button>
          <button type="button" class="mini-btn" data-move-proj="${escapeAttr(p.id)}" data-dir="-1" title="Đẩy lên trên">&uarr;</button>
          <button type="button" class="mini-btn" data-move-proj="${escapeAttr(p.id)}" data-dir="1" title="Lùi xuống dưới">&darr;</button>
          <button type="button" class="mini-btn" data-hide-id="${escapeAttr(p.id)}">${p.hidden ? 'Hiện' : 'Ẩn'}</button>
          <button type="button" class="mini-btn" data-dup-id="${escapeAttr(p.id)}" title="Nhân bản dự án">Nhân bản</button>
          <button type="button" class="mini-btn" data-edit-id="${escapeAttr(p.id)}">Sửa</button>
          <button type="button" class="mini-btn danger" data-delete-id="${escapeAttr(p.id)}">Xoá</button>
        </div>
      </div>
    `;
  }).join('');

  list.querySelectorAll('[data-pin-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const target = state.projects.find((item) => item.id === btn.dataset.pinId);
      if (!target) return;
      await execOwnerBulkAction({ action: 'pin_top', id: target.id, pinned: !target.pinned });
    });
  });
  list.querySelectorAll('[data-move-proj]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await execOwnerBulkAction({ action: 'move', id: btn.dataset.moveProj, delta: Number(btn.dataset.dir), scope: 'all' });
    });
  });
  list.querySelectorAll('[data-hide-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await execOwnerBulkAction({ action: 'toggle_hidden', id: btn.dataset.hideId });
    });
  });
  list.querySelectorAll('[data-dup-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await execOwnerBulkAction({ action: 'duplicate', id: btn.dataset.dupId });
    });
  });
  list.querySelectorAll('[data-edit-id]').forEach((btn) => {
    btn.addEventListener('click', () => startEditProject(btn.dataset.editId));
  });
  list.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (btn.dataset.confirming !== '1') {
        btn.dataset.confirming = '1';
        btn.textContent = 'Xoá thật?';
        setTimeout(() => {
          if (btn.isConnected && btn.dataset.confirming === '1') {
            btn.dataset.confirming = '';
            btn.textContent = 'Xoá';
          }
        }, 3500);
        return;
      }
      await deleteProject(btn.dataset.deleteId);
    });
  });
}

function startEditProject(id) {
  const p = state.projects.find((item) => item.id === id);
  if (!p) return;
  document.getElementById('project-form-heading').textContent = `Chỉnh sửa: ${p.title}`;
  document.getElementById('p-id').value = p.id;
  document.getElementById('p-title').value = p.title;
  document.getElementById('p-mediaType').value = p.mediaType;
  document.getElementById('p-category').value = p.category;
  document.getElementById('p-client').value = p.client || '';
  document.getElementById('p-location').value = p.location || '';
  document.getElementById('p-year').value = p.year || '2026';
  document.getElementById('p-duration').value = p.duration || '';
  document.getElementById('p-role').value = p.role || '';
  document.getElementById('p-mediaUrl').value = p.mediaUrl || '';
  document.getElementById('p-summary').value = p.summary || '';
  const pinChk = document.getElementById('p-pinned');
  const hidChk = document.getElementById('p-hidden');
  if (pinChk) pinChk.checked = Boolean(p.pinned);
  if (hidChk) hidChk.checked = Boolean(p.hidden);

  state.formVideos = getProjectVideos(p).map((v) => ({ ...v }));
  state.formGallery = getProjectPhotos(p);
  state.formCover = p.thumbnail || state.formVideos[0]?.poster || state.formGallery[0] || '';
  renderFormVideoManager();
  renderFormGalleryManager();

  document.getElementById('cancel-edit-btn').classList.remove('hidden');
  document.getElementById('project-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetProjectForm() {
  document.getElementById('project-form').reset();
  document.getElementById('p-id').value = '';
  document.getElementById('p-thumbnail').value = '';
  document.getElementById('p-upload-progress').textContent = '';
  document.getElementById('p-video-progress').textContent = '';
  document.getElementById('project-form-msg').textContent = '';
  document.getElementById('project-form-heading').textContent = 'Thêm sản phẩm mới';
  document.getElementById('cancel-edit-btn').classList.add('hidden');
  const pinChk = document.getElementById('p-pinned');
  const hidChk = document.getElementById('p-hidden');
  if (pinChk) pinChk.checked = false;
  if (hidChk) hidChk.checked = false;
  const barWrap = document.getElementById('p-upload-bar-wrap');
  if (barWrap) barWrap.classList.add('hidden');
  state.formVideos = [];
  state.formGallery = [];
  state.formCover = '';
  clearAdminDraft();
  renderFormVideoManager();
  renderFormGalleryManager();
}

async function deleteProject(id) {
  const res = await fetch(ownerUrl(`/api/admin/projects/${id}`), {
    method: 'DELETE',
    headers: { 'x-admin-passcode': state.adminPasscode }
  });
  if (res.ok) {
    await fetchPortfolio();
    if (!document.getElementById('admin-dashboard-view').classList.contains('hidden')) {
      renderAdminProjects();
      refreshSystemHealth(false);
    }
  }
}

function renderAdminInquiries() {
  document.getElementById('admin-inquiry-count').textContent = state.inquiries.length;
  state.inquiriesCount = state.inquiries.length;
  syncOwnerChrome();
  const container = document.getElementById('admin-inquiry-list');
  if (!state.inquiries.length) {
    container.innerHTML = `<p style="color:var(--text-soft);">Chưa có yêu cầu báo giá nào từ khách hàng.</p>`;
    return;
  }
  const statuses = ['Mới', 'Đang tư vấn', 'Đã liên hệ', 'Đã báo giá', 'Đã chốt', 'Huỷ'];
  container.innerHTML = state.inquiries.map((inq) => {
    const digits = String(inq.contact || '').replace(/\D/g, '');
    const quickCall = digits.length >= 9
      ? `<a href="https://zalo.me/${escapeAttr(digits)}" target="_blank" rel="noopener noreferrer" class="mini-btn">Mở Zalo</a>`
      : '';
    return `
      <article class="inquiry-card">
        <div class="inquiry-top">
          <div>
            <strong>${escapeHtml(inq.name)}</strong>
            ${inq.createdAt ? `<span style="font-size:0.76rem;color:var(--text-soft);margin-left:8px;">${escapeHtml(new Date(inq.createdAt).toLocaleString('vi-VN'))}</span>` : ''}
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            ${quickCall}
            <select class="inquiry-status-select" data-inq-id="${escapeAttr(inq.id)}">
              ${statuses.map((st) => `<option value="${st}" ${inq.status === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
            <button type="button" class="mini-btn danger" data-del-inq="${escapeAttr(inq.id)}">Xoá</button>
          </div>
        </div>
        <div class="inquiry-meta">
          Liên hệ: <strong>${escapeHtml(inq.contact)}</strong> · Dịch vụ: ${escapeHtml(inq.service)} · Ngân sách: ${escapeHtml(inq.budget)}
        </div>
        <p style="margin:4px 0 0;">${escapeHtml(inq.message)}</p>
        <input type="text" class="inquiry-owner-note" data-inq-note="${escapeAttr(inq.id)}" value="${escapeAttr(inq.note || '')}" placeholder="Ghi chú nội bộ của Chủ sở hữu (lịch hẹn, báo giá đã gửi...)" />
      </article>
    `;
  }).join('');

  container.querySelectorAll('.inquiry-status-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const target = state.inquiries.find((i) => i.id === sel.dataset.inqId);
      if (target) target.status = sel.value;
      await fetch(ownerUrl(`/api/admin/inquiries/${sel.dataset.inqId}`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-admin-passcode': state.adminPasscode },
        body: JSON.stringify({ status: sel.value })
      });
      showToast(`Đã đổi trạng thái báo giá sang <strong>${escapeHtml(sel.value)}</strong>.`);
    });
  });

  container.querySelectorAll('[data-inq-note]').forEach((inp) => {
    inp.addEventListener('change', async () => {
      const target = state.inquiries.find((i) => i.id === inp.dataset.inqNote);
      if (target) target.note = inp.value;
      await fetch(ownerUrl(`/api/admin/inquiries/${inp.dataset.inqNote}`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-admin-passcode': state.adminPasscode },
        body: JSON.stringify({ note: inp.value })
      });
      showToast('Đã lưu ghi chú nội bộ cho yêu cầu báo giá.');
    });
  });

  container.querySelectorAll('[data-del-inq]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (btn.dataset.confirming !== '1') {
        btn.dataset.confirming = '1';
        btn.textContent = 'Xoá?';
        setTimeout(() => {
          if (btn.isConnected && btn.dataset.confirming === '1') {
            btn.dataset.confirming = '';
            btn.textContent = 'Xoá';
          }
        }, 3500);
        return;
      }
      const res = await fetch(ownerUrl(`/api/admin/inquiries/${btn.dataset.delInq}`), {
        method: 'DELETE',
        headers: { 'x-admin-passcode': state.adminPasscode }
      });
      if (res.ok) {
        state.inquiries = state.inquiries.filter((i) => i.id !== btn.dataset.delInq);
        renderAdminInquiries();
        showToast('Đã xoá yêu cầu báo giá.');
      }
    });
  });
}

function fillStudioForm() {
  if (!state.studio) return;
  const s = state.studio;
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  setVal('s-name', s.name);
  setVal('s-phone', s.phone);
  setVal('s-tagline', s.tagline);
  setVal('s-description', s.description);
  setVal('s-email', s.email);
  setVal('s-location', s.location);
  setVal('s-showreelTitle', s.showreelTitle);
  setVal('s-showreelUrl', s.showreelUrl);
  setVal('s-expYears', s.expYears || '8+');
  setVal('s-projectsCount', s.projectsCount || '500+');
  setVal('s-partnersCount', s.partnersCount || '120+');
  setVal('s-facebook', s.facebook);
  setVal('s-youtube', s.youtube);
  setVal('s-instagram', s.instagram);
  setVal('s-logoUrl', s.logoUrl || '/assets/brand-logo.jpg');
  setVal('s-heroCoverUrl', s.heroCoverUrl || '/assets/hero-artisan.jpg');
  const lp = document.getElementById('s-logo-preview');
  const hp = document.getElementById('s-hero-preview');
  if (lp) lp.src = resolveMediaUrl(s.logoUrl || '/assets/brand-logo.jpg');
  if (hp) hp.src = resolveMediaUrl(s.heroCoverUrl || '/assets/hero-artisan.jpg');
}

function bindEvents() {
  // Chuyển giao diện Sáng / Tối
  document.getElementById('theme-toggle-btn').addEventListener('click', toggleTheme);
  document.getElementById('footer-theme-btn').addEventListener('click', toggleTheme);

  // Logo & Trang chủ
  document.getElementById('brand-home-link').addEventListener('click', (e) => {
    if (state.activeAlbum) { e.preventDefault(); closeAlbumDetailView('#top'); }
  });
  document.querySelector('[data-nav="home"]').addEventListener('click', (e) => {
    if (state.activeAlbum) { e.preventDefault(); closeAlbumDetailView('#top'); }
  });

  // Cụm viên thuốc Video | Ảnh trên Header
  document.getElementById('nav-pill-video').addEventListener('click', () => {
    closeAlbumDetailView('#video-tieu-bieu');
    document.getElementById('nav-pill-video').classList.add('active');
    document.getElementById('nav-pill-photo').classList.remove('active');
  });
  document.getElementById('nav-pill-photo').addEventListener('click', () => {
    closeAlbumDetailView('#album-tieu-bieu');
    document.getElementById('nav-pill-photo').classList.add('active');
    document.getElementById('nav-pill-video').classList.remove('active');
  });

  // Trình đơn di động
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-nav-drawer');
  mobileBtn.addEventListener('click', () => mobileDrawer.classList.toggle('hidden'));
  mobileDrawer.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      mobileDrawer.classList.add('hidden');
      if (state.activeAlbum) closeAlbumDetailView(a.getAttribute('href'));
    });
  });
  document.getElementById('mobile-admin-btn').addEventListener('click', () => {
    mobileDrawer.classList.add('hidden');
    openAdminModal();
  });

  // Chọn dịch vụ từ dropdown hoặc thẻ Dịch vụ -> điền sẵn vào form Báo giá
  document.querySelectorAll('[data-pick-service]').forEach((el) => {
    el.addEventListener('click', () => {
      const targetService = el.dataset.pickService;
      if (state.activeAlbum) closeAlbumDetailView('#bao-gia');
      const sel = document.getElementById('q-service');
      if (sel && targetService) {
        const match = Array.from(sel.options).find((o) => o.value === targetService || o.text === targetService);
        if (match) sel.value = match.value;
      }
    });
  });

  // Nút "Xem tất cả video" / "Xem tất cả album" + ô tìm kiếm (thanh lọc luôn mở)
  document.getElementById('toggle-all-videos-btn').addEventListener('click', () => {
    if (state.videoCat !== 'all' || state.videoSearch.trim()) {
      state.videoCat = 'all';
      state.videoSearch = '';
      document.getElementById('video-search-input').value = '';
      state.showAllVideos = false;
    } else {
      state.showAllVideos = !state.showAllVideos;
    }
    renderFeaturedVideos();
  });
  const debouncedRenderVideos = debounce(() => renderFeaturedVideos(), 90);
  const debouncedRenderAlbums = debounce(() => renderFeaturedAlbums(), 90);
  const debouncedRenderAdminProjects = debounce(() => renderAdminProjects(), 90);

  document.getElementById('video-search-input').addEventListener('input', (e) => {
    state.videoSearch = e.target.value;
    debouncedRenderVideos();
  });

  document.getElementById('toggle-all-albums-btn').addEventListener('click', () => {
    if (state.albumCat !== 'all' || state.albumSearch.trim()) {
      state.albumCat = 'all';
      state.albumSearch = '';
      document.getElementById('album-search-input').value = '';
      state.showAllAlbums = false;
    } else {
      state.showAllAlbums = !state.showAllAlbums;
    }
    renderFeaturedAlbums();
  });
  document.getElementById('album-search-input').addEventListener('input', (e) => {
    state.albumSearch = e.target.value;
    debouncedRenderAlbums();
  });

  // Ô tìm kiếm nhanh ở Footer
  document.getElementById('footer-search-input').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const kw = e.target.value.trim();
    closeAlbumDetailView('#album-tieu-bieu');
    state.showAllVideos = true;
    state.showAllAlbums = true;
    state.videoSearch = kw;
    state.albumSearch = kw;
    document.getElementById('video-search-input').value = kw;
    document.getElementById('album-search-input').value = kw;
    renderFeaturedVideos();
    renderFeaturedAlbums();
  });

  // Trang chi tiết Album & Lightbox Pro (uỷ quyền sự kiện cho hàng trăm ảnh)
  document.getElementById('album-back-btn').addEventListener('click', () => closeAlbumDetailView('#album-tieu-bieu'));
  document.getElementById('ad-slideshow-btn')?.addEventListener('click', () => {
    if (state.activeAlbumPhotos.length) openPhotoLightbox(0, true);
  });
  document.getElementById('ad-share-btn')?.addEventListener('click', async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      showToast('Đã sao chép đường dẫn chia sẻ trực tiếp của Album!');
    } catch {
      showToast(`Đường dẫn Album: ${escapeHtml(shareUrl)}`);
    }
  });
  document.getElementById('ad-book-btn').addEventListener('click', () => {
    const title = state.activeAlbum?.title || '';
    closeAlbumDetailView('#bao-gia');
    const msgBox = document.getElementById('q-message');
    if (msgBox && title && !msgBox.value) msgBox.value = `Tôi muốn tư vấn chụp gói tương tự dự án "${title}".`;
  });

  // Chọn 2 / 3 / 4 cột & Nhảy nhanh tới ảnh số #
  document.querySelectorAll('[data-ms-cols]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cols = Number(btn.dataset.msCols) || 3;
      state.masonryPreferredCols = cols;
      try { localStorage.setItem(MASONRY_COLS_KEY, String(cols)); } catch {}
      preserveScrollDuring(async () => renderFullAlbumMasonry());
    });
  });

  const triggerJumpToPhoto = () => {
    const inp = document.getElementById('ad-jump-input');
    const total = state.activeAlbumPhotos.length;
    if (!inp || !total) return;
    const num = Math.max(1, Math.min(total, Number(inp.value) || 1));
    inp.value = String(num);
    if (typeof ensureActiveMasonryUpTo === 'function') {
      ensureActiveMasonryUpTo(num);
    }
    const tile = document.querySelector(`.ev-masonry-item[data-photo-idx="${num - 1}"]`);
    if (tile) tile.scrollIntoView({ behavior: 'smooth', block: 'center' });
    openPhotoLightbox(num - 1);
  };
  document.getElementById('ad-jump-btn')?.addEventListener('click', triggerJumpToPhoto);
  document.getElementById('ad-jump-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); triggerJumpToPhoto(); }
  });

  const adMasonryEl = document.getElementById('ad-masonry');
  if (adMasonryEl) {
    adMasonryEl.addEventListener('click', async (e) => {
      const coverBtn = e.target.closest('[data-ms-cover]');
      if (coverBtn) {
        e.stopPropagation();
        const idx = Number(coverBtn.dataset.msCover);
        const chosen = state.activeAlbumPhotos[idx];
        if (chosen) {
          await saveActiveAlbumDirectChanges(
            { thumbnail: chosen },
            `Đã đặt ảnh <strong>#${idx + 1}</strong> làm ảnh bìa chính của album!`
          );
        }
        return;
      }
      const delBtn = e.target.closest('[data-ms-del]');
      if (delBtn) {
        e.stopPropagation();
        const wrap = delBtn.closest('.ev-masonry-owner-tools');
        if (delBtn.dataset.confirming !== '1') {
          delBtn.dataset.confirming = '1';
          delBtn.textContent = 'Xoá thật?';
          if (wrap) wrap.classList.add('is-confirming');
          setTimeout(() => {
            if (delBtn.isConnected && delBtn.dataset.confirming === '1') {
              delBtn.dataset.confirming = '';
              delBtn.innerHTML = '&times; Xoá';
              if (wrap) wrap.classList.remove('is-confirming');
            }
          }, 3500);
          return;
        }
        const idx = Number(delBtn.dataset.msDel);
        const nextPhotos = [...state.activeAlbumPhotos];
        const [removedUrl] = nextPhotos.splice(idx, 1);
        if (!nextPhotos.length) return;
        const nextThumb = (state.activeAlbum?.thumbnail === removedUrl) ? nextPhotos[0] : (state.activeAlbum?.thumbnail || nextPhotos[0]);
        await saveActiveAlbumDirectChanges(
          {
            gallery: nextPhotos,
            thumbnail: nextThumb,
            duration: `Trọn bộ ${nextPhotos.length} ảnh`
          },
          `Đã xoá ảnh #${idx + 1} — còn lại <strong>${nextPhotos.length}</strong> ảnh trong album.`
        );
        return;
      }
      const item = e.target.closest('.ev-masonry-item');
      if (item && item.dataset.photoIdx !== undefined) {
        openPhotoLightbox(Number(item.dataset.photoIdx));
      }
    });
    adMasonryEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target.closest('.ev-masonry-owner-tools')) return;
      const item = e.target.closest('.ev-masonry-item');
      if (item && item.dataset.photoIdx !== undefined) {
        e.preventDefault();
        openPhotoLightbox(Number(item.dataset.photoIdx));
      }
    });
  }

  // Thanh điều hành trực tiếp & Khung sửa nhanh tại chỗ trong trang chi tiết Album
  document.getElementById('ad-owner-add-files')?.addEventListener('change', (e) => appendFilesToActiveAlbum(e.target.files));
  document.getElementById('ad-owner-add-folder')?.addEventListener('change', (e) => appendFilesToActiveAlbum(e.target.files));
  document.getElementById('ad-owner-reverse-btn')?.addEventListener('click', async () => {
    if (!state.activeAlbumPhotos.length) return;
    const rev = [...state.activeAlbumPhotos].reverse();
    await saveActiveAlbumDirectChanges({ gallery: rev }, 'Đã đảo ngược thứ tự toàn bộ ảnh trong album!');
  });
  document.getElementById('ad-owner-hide-btn')?.addEventListener('click', async () => {
    if (!state.activeAlbum?.id) return;
    await execOwnerBulkAction({ action: 'toggle_hidden', id: state.activeAlbum.id });
    const msgEl = document.getElementById('ad-owner-msg');
    const nowHidden = Boolean(state.activeAlbum?.hidden);
    const txt = nowHidden
      ? 'Album đang ở chế độ <strong>Ẩn riêng tư</strong> (chỉ Chủ sở hữu nhìn thấy).'
      : 'Album đã được <strong>Mở công khai</strong> cho khách truy cập!';
    if (msgEl) msgEl.innerHTML = txt;
    showToast(txt);
  });
  document.getElementById('ad-owner-quickedit-btn')?.addEventListener('click', () => {
    const qf = document.getElementById('ad-owner-quickform');
    if (!qf) return;
    syncAlbumDetailOwnerBar();
    qf.classList.toggle('hidden');
    if (!qf.classList.contains('hidden')) document.getElementById('ad-qf-title')?.focus();
  });
  document.getElementById('ad-qf-cancel-btn')?.addEventListener('click', () => {
    document.getElementById('ad-owner-quickform')?.classList.add('hidden');
  });
  document.getElementById('ad-owner-quickform')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('ad-qf-title')?.value.trim();
    if (!title) return;
    await saveActiveAlbumDirectChanges({
      title,
      client: document.getElementById('ad-qf-client')?.value.trim() || 'Khách hàng',
      category: document.getElementById('ad-qf-category')?.value.trim() || 'Chụp ảnh sự kiện',
      location: document.getElementById('ad-qf-location')?.value.trim() || 'Toàn quốc',
      mediaUrl: normalizeExternalUrl(document.getElementById('ad-qf-drive')?.value || ''),
      summary: document.getElementById('ad-qf-summary')?.value.trim() || ''
    }, 'Đã lưu thông tin &amp; đường dẫn Google Drive ngay tại chỗ!');
    document.getElementById('ad-owner-quickform')?.classList.add('hidden');
  });
  document.getElementById('ad-owner-edit-btn')?.addEventListener('click', async () => {
    const aid = state.activeAlbum?.id;
    if (!aid) return;
    await openAdminModal();
    switchAdminTab('projects');
    startEditProject(aid);
  });

  window.addEventListener('resize', () => {
    if (!state.activeAlbum) return;
    const nextCols = getMasonryColumnCount();
    if (nextCols !== state.masonryCols) renderFullAlbumMasonry();
  });

  document.getElementById('open-showreel-btn').addEventListener('click', openShowreel);
  const heroShowreelCard = document.getElementById('hero-showreel-card');
  if (heroShowreelCard) {
    heroShowreelCard.addEventListener('click', openShowreel);
    heroShowreelCard.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openShowreel(); }
    });
  }
  document.getElementById('vlb-photos-btn').addEventListener('click', () => {
    const prj = state.vlbProject;
    closeModal('video-lightbox-modal');
    if (prj) openAlbumDetailView(prj.id);
  });
  document.getElementById('vlb-quote-btn').addEventListener('click', () => closeModal('video-lightbox-modal'));

  document.getElementById('plb-prev').addEventListener('click', () => stepPhotoLightbox(-1));
  document.getElementById('plb-next').addEventListener('click', () => stepPhotoLightbox(1));
  document.getElementById('plb-slideshow-btn')?.addEventListener('click', togglePhotoSlideshow);
  document.getElementById('plb-zoom-btn')?.addEventListener('click', () => setPhotoLightboxZoom(!state.plbZoomed));
  document.getElementById('plb-stage')?.addEventListener('click', (e) => {
    if (e.target.id === 'plb-img') setPhotoLightboxZoom(!state.plbZoomed);
  });
  document.getElementById('plb-filmstrip')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-film-idx]');
    if (!btn) return;
    state.plbIndex = Number(btn.dataset.filmIdx) || 0;
    if (state.plbZoomed) setPhotoLightboxZoom(false);
    renderPhotoLightboxStage();
  });

  // Vuốt cảm ứng trái / phải trên điện thoại trong Photo Lightbox Pro
  let touchStartX = 0;
  let touchStartY = 0;
  const plbModalEl = document.getElementById('photo-lightbox-modal');
  plbModalEl?.addEventListener('touchstart', (e) => {
    if (state.plbZoomed || !e.touches?.length) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }, { passive: true });
  plbModalEl?.addEventListener('touchend', (e) => {
    if (state.plbZoomed || !touchStartX || !e.changedTouches?.length) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    touchStartX = 0;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      stepPhotoLightbox(dx < 0 ? 1 : -1);
    }
  }, { passive: true });

  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.closeModal));
  });

  document.addEventListener('keydown', (e) => {
    const plbOpen = !document.getElementById('photo-lightbox-modal').classList.contains('hidden');
    if (e.key === 'Escape') {
      closeModal('photo-lightbox-modal');
      closeModal('video-lightbox-modal');
      closeModal('admin-modal');
    } else if (plbOpen && e.key === 'ArrowLeft') {
      stepPhotoLightbox(-1);
    } else if (plbOpen && e.key === 'ArrowRight') {
      stepPhotoLightbox(1);
    } else if (plbOpen && e.key === ' ') {
      e.preventDefault();
      togglePhotoSlideshow();
    }
  });

  // Thanh điều hành Chủ Sở Hữu Toàn Quyền (#owner-quick-bar)
  const setOwnerQuickEdit = (enabled) => {
    state.ownerQuickEdit = Boolean(enabled);
    try { localStorage.setItem(OWNER_QUICKEDIT_KEY, state.ownerQuickEdit ? '1' : '0'); } catch {}
    syncOwnerChrome();
    preserveScrollDuring(async () => {
      renderFeaturedAlbums();
      renderFeaturedVideos();
      if (state.activeAlbum) renderFullAlbumMasonry();
    });
    showToast(`Sửa trực tiếp trên trang: <strong>${state.ownerQuickEdit ? 'ĐÃ BẬT' : 'ĐÃ TẮT'}</strong>`);
  };

  const performOwnerLogout = async () => {
    clearOwnerSession();
    syncOwnerChrome();
    showAdminLogin();
    await fetchPortfolio();
    showToast('Đã khoá phiên Chủ sở hữu — đang hiển thị như khách truy cập.');
  };

  document.getElementById('owner-new-project-btn')?.addEventListener('click', async () => {
    await openAdminModal();
    switchAdminTab('projects');
    resetProjectForm();
    document.getElementById('p-title')?.focus();
  });
  document.getElementById('owner-toggle-quickedit-btn')?.addEventListener('click', () => {
    setOwnerQuickEdit(!state.ownerQuickEdit);
  });
  document.getElementById('owner-open-panel-btn')?.addEventListener('click', openAdminModal);
  document.getElementById('owner-logout-quick-btn')?.addEventListener('click', performOwnerLogout);

  // Quản trị Tối cao
  document.getElementById('open-admin-btn').addEventListener('click', openAdminModal);
  document.getElementById('footer-admin-btn').addEventListener('click', openAdminModal);
  document.getElementById('quote-form').addEventListener('submit', handleQuoteSubmit);

  const attemptOwnerLogin = async (pass) => {
    const errEl = document.getElementById('admin-login-error');
    if (errEl) errEl.textContent = '';
    let res = await fetch(apiUrl('/api/admin/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: pass })
    }).catch(() => null);
    if (!res || res.status === 403 || res.status === 405) {
      res = await fetch(apiUrl(`/api/admin/login?owner_key=${encodeURIComponent(pass)}`), {
        headers: { 'x-admin-passcode': pass }
      }).catch(() => null);
    }
    if (!res || !res.ok) {
      if (errEl) errEl.textContent = 'Mật khẩu Chủ sở hữu chưa đúng. Mặc định: media2026';
      return false;
    }
    const remember = document.getElementById('admin-remember-device')?.checked !== false;
    persistOwnerPasscode(pass, remember);
    const inp = document.getElementById('admin-passcode-input');
    if (inp) inp.value = '';
    await enterAdminDashboard();
    showToast('Đã kích hoạt <strong>Quyền Chủ Sở Hữu Tối Cao (Super Admin)</strong>!');
    return true;
  };

  document.getElementById('admin-login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pass = document.getElementById('admin-passcode-input').value.trim();
    if (pass) await attemptOwnerLogin(pass);
  });

  document.getElementById('admin-quick-default-btn')?.addEventListener('click', async () => {
    await attemptOwnerLogin('media2026');
  });

  document.getElementById('admin-logout-btn').addEventListener('click', performOwnerLogout);

  document.querySelectorAll('.admin-tab').forEach((tab) => {
    tab.addEventListener('click', () => switchAdminTab(tab.dataset.adminTab));
  });

  // Lọc nhanh & Lệnh hàng loạt Chủ sở hữu trong danh sách dự án
  document.getElementById('admin-project-search')?.addEventListener('input', (e) => {
    state.adminSearch = e.target.value;
    debouncedRenderAdminProjects();
  });
  document.getElementById('admin-project-filter')?.addEventListener('change', (e) => {
    state.adminFilter = e.target.value;
    renderAdminProjects();
  });
  document.getElementById('admin-unhide-all-btn')?.addEventListener('click', async () => {
    const note = document.getElementById('admin-server-storage-note');
    const data = await execOwnerBulkAction({ action: 'unhide_all' });
    if (note) note.innerHTML = `Đã mở hiển thị công khai tất cả dự án (${data.count || 0} dự án vừa bỏ ẩn).`;
  });
  document.getElementById('admin-clear-samples-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (btn.dataset.confirming !== '1') {
      btn.dataset.confirming = '1';
      btn.textContent = 'Bấm lại: Xoá 14 mẫu';
      setTimeout(() => {
        if (btn.isConnected && btn.dataset.confirming === '1') {
          btn.dataset.confirming = '';
          btn.textContent = 'Dọn sạch dự án mẫu';
        }
      }, 4000);
      return;
    }
    btn.dataset.confirming = '';
    btn.textContent = 'Dọn sạch dự án mẫu';
    const data = await execOwnerBulkAction({ action: 'clear_samples' });
    const note = document.getElementById('admin-server-storage-note');
    if (note) {
      note.innerHTML = `Đã dọn sạch <strong>${data.removed || 0}</strong> dự án mẫu — giữ nguyên an toàn <strong>${data.total}</strong> dự án của bạn!`;
    }
  });

  document.getElementById('p-mediaType').addEventListener('change', () => {
    updateAdminFormTypeUI();
    renderFormGalleryManager();
  });

  document.getElementById('p-video-files').addEventListener('change', (e) => handleVideoFilesUpload(e.target.files));
  const vdz = document.getElementById('p-video-upload-box');
  vdz.addEventListener('dragover', (e) => { e.preventDefault(); vdz.classList.add('drag-over'); });
  vdz.addEventListener('dragleave', () => vdz.classList.remove('drag-over'));
  vdz.addEventListener('drop', (e) => {
    e.preventDefault(); vdz.classList.remove('drag-over');
    if (e.dataTransfer?.files?.length) handleVideoFilesUpload(e.dataTransfer.files);
  });

  document.getElementById('p-add-video-url-btn').addEventListener('click', () => {
    const input = document.getElementById('p-add-video-url');
    const prog = document.getElementById('p-video-progress');
    const url = normalizeExternalUrl(input.value);
    if (!url) return;
    if (isDriveFolderUrl(url)) {
      prog.textContent = 'Đường dẫn thư mục Google Drive dùng cho ô bên dưới. Để phát video trực tiếp, chọn tệp từ máy hoặc dán link YouTube, Vimeo, drive.google.com/file/d/...';
      return;
    }
    if (!isPlayableVideoUrl(url)) {
      prog.textContent = 'Hãy dán link YouTube, Vimeo, tệp video Drive (/file/d/...) hoặc link .mp4/.mov/.webm.';
      return;
    }
    const title = document.getElementById('p-title').value.trim();
    state.formVideos.push({
      id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: title ? `${title} — Video ${state.formVideos.length + 1}` : `Video ${state.formVideos.length + 1}`,
      kind: detectVideoKind(url),
      url,
      mimeType: 'video/mp4',
      durationText: '',
      poster: state.formCover || ''
    });
    input.value = '';
    prog.textContent = 'Đã thêm video vào danh sách phát!';
    renderFormVideoManager();
  });

  document.getElementById('p-clear-videos-btn').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    if (btn.dataset.confirming !== '1') {
      btn.dataset.confirming = '1';
      btn.textContent = 'Bấm lại để xoá hết';
      setTimeout(() => {
        if (btn.isConnected && btn.dataset.confirming === '1') {
          btn.dataset.confirming = '';
          btn.textContent = 'Xoá hết video';
        }
      }, 3500);
      return;
    }
    btn.dataset.confirming = '';
    btn.textContent = 'Xoá hết video';
    state.formVideos = [];
    renderFormVideoManager();
  });

  document.getElementById('p-gallery-files').addEventListener('change', (e) => handleBatchFilesUpload(e.target.files));
  const folderInputEl = document.getElementById('p-gallery-folder');
  if (folderInputEl) {
    folderInputEl.addEventListener('change', (e) => handleBatchFilesUpload(e.target.files));
  }
  const adminGalGrid = document.getElementById('p-gallery-grid');
  if (adminGalGrid) {
    adminGalGrid.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-del-idx]');
      if (delBtn) {
        const removed = state.formGallery.splice(Number(delBtn.dataset.delIdx), 1)[0];
        if (removed === state.formCover) state.formCover = state.formGallery[0] || '';
        renderFormGalleryManager();
        saveAdminDraft();
        return;
      }
      const covBtn = e.target.closest('[data-cover-idx]');
      if (covBtn) {
        const targetIdx = Number(covBtn.dataset.coverIdx);
        const nextCover = state.formGallery[targetIdx];
        if (nextCover && nextCover !== state.formCover) {
          state.formCover = nextCover;
          document.getElementById('p-thumbnail').value = state.formCover;
          // Cập nhật trực tiếp O(1) trên DOM không dựng lại hàng trăm thẻ ảnh
          adminGalGrid.querySelectorAll('.admin-gallery-tile').forEach((tile, idx) => {
            const isCov = idx === targetIdx;
            tile.classList.toggle('is-cover', isCov);
            const cBtn = tile.querySelector('.tile-cover-btn');
            if (cBtn) cBtn.textContent = isCov ? 'Ảnh bìa' : 'Đặt làm bìa';
          });
          saveAdminDraft();
          showToast(`Đã chọn ảnh <strong>#${targetIdx + 1}</strong> làm ảnh bìa dự án.`);
        }
        return;
      }
      const mvBtn = e.target.closest('[data-move-idx]');
      if (mvBtn) {
        const i = Number(mvBtn.dataset.moveIdx);
        const t = i + Number(mvBtn.dataset.dir);
        if (t < 0 || t >= state.formGallery.length) return;
        const tmp = state.formGallery[i]; state.formGallery[i] = state.formGallery[t]; state.formGallery[t] = tmp;
        renderFormGalleryManager();
        saveAdminDraft();
      }
    });

    // Kéo-thả sắp xếp thứ tự ảnh trực tiếp trong lưới Quản trị
    adminGalGrid.addEventListener('dragstart', (e) => {
      const tile = e.target.closest('.admin-gallery-tile');
      if (!tile) return;
      state.dragTileIdx = Number(tile.dataset.tileIdx);
      tile.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', String(state.dragTileIdx)); } catch {}
      }
    });
    adminGalGrid.addEventListener('dragover', (e) => {
      if (state.dragTileIdx < 0) return;
      const tile = e.target.closest('.admin-gallery-tile');
      if (!tile) return;
      e.preventDefault();
      e.stopPropagation();
      adminGalGrid.querySelectorAll('.is-drop-target').forEach((el) => {
        if (el !== tile) el.classList.remove('is-drop-target');
      });
      if (Number(tile.dataset.tileIdx) !== state.dragTileIdx) {
        tile.classList.add('is-drop-target');
      }
    });
    adminGalGrid.addEventListener('drop', (e) => {
      if (state.dragTileIdx < 0) return;
      const tile = e.target.closest('.admin-gallery-tile');
      if (!tile) return;
      e.preventDefault();
      e.stopPropagation();
      const fromIdx = state.dragTileIdx;
      const toIdx = Number(tile.dataset.tileIdx);
      state.dragTileIdx = -1;
      adminGalGrid.querySelectorAll('.is-dragging, .is-drop-target').forEach((el) => {
        el.classList.remove('is-dragging', 'is-drop-target');
      });
      if (Number.isInteger(fromIdx) && Number.isInteger(toIdx) && fromIdx !== toIdx &&
          fromIdx >= 0 && toIdx >= 0 && fromIdx < state.formGallery.length && toIdx < state.formGallery.length) {
        const [moved] = state.formGallery.splice(fromIdx, 1);
        state.formGallery.splice(toIdx, 0, moved);
        renderFormGalleryManager();
        saveAdminDraft();
      }
    });
    adminGalGrid.addEventListener('dragend', () => {
      state.dragTileIdx = -1;
      adminGalGrid.querySelectorAll('.is-dragging, .is-drop-target').forEach((el) => {
        el.classList.remove('is-dragging', 'is-drop-target');
      });
    });
  }
  document.getElementById('p-reverse-gallery-btn')?.addEventListener('click', () => {
    if (state.formGallery.length < 2) return;
    state.formGallery.reverse();
    renderFormGalleryManager();
    saveAdminDraft();
    showToast('Đã đảo ngược thứ tự ảnh trong bộ sưu tập.');
  });
  const previewDraftBtn = document.getElementById('p-preview-draft-btn');
  if (previewDraftBtn) {
    previewDraftBtn.addEventListener('click', openDraftAlbumPreview);
  }
  const projectFormEl = document.getElementById('project-form');
  if (projectFormEl) {
    const debouncedSaveDraft = debounce(() => saveAdminDraft(), 180);
    projectFormEl.addEventListener('input', debouncedSaveDraft);
    projectFormEl.addEventListener('change', () => saveAdminDraft());
  }
  const dropzone = document.getElementById('p-dropzone');
  dropzone.addEventListener('dragover', (e) => {
    if (state.dragTileIdx >= 0) return;
    e.preventDefault();
    dropzone.classList.add('drag-over');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
  dropzone.addEventListener('drop', async (e) => {
    if (state.dragTileIdx >= 0) return;
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    const droppedFiles = await extractDroppedImageFiles(e.dataTransfer);
    if (droppedFiles.length) handleBatchFilesUpload(droppedFiles);
  });

  document.getElementById('p-add-url-btn').addEventListener('click', () => {
    const inp = document.getElementById('p-add-url-input');
    const url = normalizeExternalUrl(inp.value);
    if (!url) return;
    state.formGallery.push(url);
    if (!state.formCover) state.formCover = url;
    inp.value = '';
    renderFormGalleryManager();
    saveAdminDraft();
  });

  document.getElementById('p-clear-gallery-btn').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    if (btn.dataset.confirming !== '1') {
      btn.dataset.confirming = '1';
      btn.textContent = 'Bấm lại để xoá hết';
      setTimeout(() => {
        if (btn.isConnected && btn.dataset.confirming === '1') {
          btn.dataset.confirming = '';
          btn.textContent = 'Xoá tất cả ảnh';
        }
      }, 3500);
      return;
    }
    btn.dataset.confirming = '';
    btn.textContent = 'Xoá tất cả ảnh';
    state.formGallery = [];
    state.formCover = '';
    renderFormGalleryManager();
    saveAdminDraft();
  });

  document.getElementById('project-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('p-id').value;
    const msg = document.getElementById('project-form-msg');
    const mediaType = document.getElementById('p-mediaType').value;
    const mediaUrl = normalizeExternalUrl(document.getElementById('p-mediaUrl').value);

    const videosToSave = [...state.formVideos];
    if (mediaType === 'video' && !videosToSave.length) {
      if (isPlayableVideoUrl(mediaUrl)) {
        videosToSave.push({
          id: `vid-${Date.now()}`,
          title: document.getElementById('p-title').value.trim() || 'Video chính',
          kind: detectVideoKind(mediaUrl),
          url: mediaUrl,
          mimeType: 'video/mp4',
          durationText: document.getElementById('p-duration').value.trim(),
          poster: state.formCover || ''
        });
      } else {
        msg.textContent = 'Vui lòng tải lên ít nhất 1 tệp video từ máy hoặc dán link video hợp lệ.';
        showToast('Vui lòng chọn ít nhất 1 tệp video hoặc dán link video hợp lệ.', 'warn');
        return;
      }
    }

    const fallbackThumb = mediaType === 'photo' ? '/assets/skincare-photo.jpg' : '/assets/resort-film.jpg';
    const gallery = state.formGallery.length
      ? [...state.formGallery]
      : (mediaType === 'video' ? [] : [fallbackThumb]);
    const thumbnail = (state.formCover && (gallery.includes(state.formCover) || videosToSave.some((v) => v.poster === state.formCover)))
      ? state.formCover
      : (videosToSave[0]?.poster || gallery[0] || fallbackThumb);

    const payload = {
      title: document.getElementById('p-title').value,
      mediaType,
      category: document.getElementById('p-category').value,
      client: document.getElementById('p-client').value,
      location: document.getElementById('p-location').value,
      year: document.getElementById('p-year').value,
      duration: document.getElementById('p-duration').value || videosToSave[0]?.durationText || (gallery.length ? `Trọn bộ ${gallery.length} ảnh` : ''),
      role: document.getElementById('p-role').value,
      mediaUrl,
      videos: videosToSave,
      thumbnail,
      gallery,
      pinned: Boolean(document.getElementById('p-pinned')?.checked),
      hidden: Boolean(document.getElementById('p-hidden')?.checked),
      summary: document.getElementById('p-summary').value
    };

    const url = ownerUrl(id ? `/api/admin/projects/${id}` : '/api/admin/projects');
    const method = id ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-admin-passcode': state.adminPasscode },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      resetProjectForm();
      await fetchPortfolio();
      renderAdminProjects();
      refreshSystemHealth(false);
      const okText = id ? 'Đã cập nhật sản phẩm thành công!' : 'Đã đăng sản phẩm mới thành công!';
      msg.textContent = okText;
      showToast(okText);
    } else {
      const data = await res.json().catch(() => ({}));
      msg.textContent = data.error || 'Không thể lưu sản phẩm.';
      showToast(escapeHtml(msg.textContent), 'warn');
    }
  });

  document.getElementById('cancel-edit-btn').addEventListener('click', resetProjectForm);

  // Xuất CSV & Xoá hàng loạt Báo giá khách gửi
  document.getElementById('admin-export-inquiries-btn')?.addEventListener('click', async () => {
    const headers = ['ID', 'Họ tên', 'Liên hệ', 'Dịch vụ', 'Ngân sách', 'Trạng thái', 'Nội dung', 'Ghi chú Chủ sở hữu', 'Thời gian'];
    const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      headers.map(escCsv).join(','),
      ...state.inquiries.map((i) => [
        i.id, i.name, i.contact, i.service, i.budget, i.status, i.message, i.note || '', i.createdAt || ''
      ].map(escCsv).join(','))
    ];
    const csvText = '\uFEFF' + rows.join('\n');
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bao-gia-khach-hang-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    try { await navigator.clipboard?.writeText(csvText); } catch {}
    showToast(`Đã xuất danh sách <strong>${state.inquiries.length}</strong> yêu cầu báo giá (.CSV).`);
  });

  document.getElementById('admin-clear-inquiries-btn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    if (btn.dataset.confirming !== '1') {
      btn.dataset.confirming = '1';
      btn.textContent = 'Bấm lại: Xoá hết';
      setTimeout(() => {
        if (btn.isConnected && btn.dataset.confirming === '1') {
          btn.dataset.confirming = '';
          btn.textContent = 'Xoá toàn bộ báo giá';
        }
      }, 3500);
      return;
    }
    btn.dataset.confirming = '';
    btn.textContent = 'Xoá toàn bộ báo giá';
    const res = await fetch(ownerUrl('/api/admin/inquiries'), {
      method: 'DELETE',
      headers: { 'x-admin-passcode': state.adminPasscode }
    });
    if (res.ok) {
      state.inquiries = [];
      renderAdminInquiries();
      showToast('Đã dọn sạch toàn bộ danh sách báo giá.');
    }
  });

  // Sao lưu & Khôi phục Toàn hệ thống (Gộp thêm hoặc Ghi đè 100%)
  const buildFullBackupPayload = () => ({
    version: 2,
    role: 'OWNER_ROOT',
    exportedAt: new Date().toISOString(),
    studio: state.studio,
    projects: state.projects,
    inquiries: state.inquiries
  });

  const copyServerText = async (jsonStr, msgHtml) => {
    const panel = document.getElementById('admin-copy-panel');
    const pastePanel = document.getElementById('admin-paste-panel');
    const out = document.getElementById('admin-copy-output');
    const note = document.getElementById('admin-server-storage-note');
    if (pastePanel) pastePanel.classList.add('hidden');
    if (panel && out) {
      panel.classList.remove('hidden');
      out.value = jsonStr;
      out.focus();
      out.select();
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(jsonStr);
      } else {
        document.execCommand('copy');
      }
    } catch {
      try { document.execCommand('copy'); } catch {}
    }
    if (note) note.innerHTML = msgHtml;
    showToast('Đã sao chép mã sao lưu JSON toàn hệ thống!');
  };

  const importProjectsTextToServer = async (rawText) => {
    const note = document.getElementById('admin-server-storage-note');
    const mode = document.getElementById('admin-import-mode')?.value === 'overwrite' ? 'overwrite' : 'merge';
    const parsed = JSON.parse(rawText);
    const list = Array.isArray(parsed)
      ? parsed
      : (Array.isArray(parsed.projects) ? parsed.projects : (Array.isArray(parsed.customProjects) ? parsed.customProjects : []));
    if (!list.length && !parsed.studio) throw new Error('Mã JSON chưa có danh sách dự án hoặc cấu hình hợp lệ.');
    if (note) {
      note.textContent = mode === 'overwrite'
        ? `Đang ghi đè khôi phục nguyên trạng ${list.length} dự án lên máy chủ...`
        : `Đang gộp thêm dữ liệu từ ${list.length} dự án vào máy chủ...`;
    }
    const res = await fetch(ownerUrl('/api/admin/import'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-passcode': state.adminPasscode },
      body: JSON.stringify({
        mode,
        projects: list,
        studio: parsed.studio,
        inquiries: parsed.inquiries,
        restoreStudio: mode === 'overwrite'
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Khôi phục thất bại.');
    await enterAdminDashboard();
    const summaryHtml = mode === 'overwrite'
      ? `Đã khôi phục nguyên trạng 100% hệ thống (Tổng: <strong>${data.total}</strong> sản phẩm).`
      : (data.importedCount > 0
        ? `Đã gộp thêm <strong>${data.importedCount}</strong> dự án mới lên đầu danh sách (Tổng: ${data.total}).`
        : `Mọi dự án trong dữ liệu vừa nạp đều đã có sẵn (Tổng: ${data.total}).`);
    if (note) note.innerHTML = summaryHtml;
    showToast(summaryHtml);
  };

  document.getElementById('admin-copy-json-btn').addEventListener('click', () => {
    const payload = buildFullBackupPayload();
    copyServerText(
      JSON.stringify(payload, null, 2),
      `Đã sao chép mã JSON toàn hệ thống (<strong>${state.projects.length}</strong> sản phẩm &amp; cấu hình thương hiệu) vào bộ nhớ tạm.`
    );
  });

  document.getElementById('admin-export-json-btn').addEventListener('click', () => {
    const payload = buildFullBackupPayload();
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trinh-quoc-kien-media-full-root-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    let inIframe = false;
    try { inIframe = window.self !== window.top; } catch { inIframe = true; }
    if (inIframe) {
      copyServerText(jsonStr, 'Khung xem trước đang chặn tải tệp trực tiếp xuống máy — mã sao lưu toàn hệ thống đã được sao chép sẵn bên dưới.');
    } else {
      const note = document.getElementById('admin-server-storage-note');
      const okMsg = `Đã tải xuống tệp sao lưu toàn hệ thống (${state.projects.length} sản phẩm).`;
      if (note) note.textContent = okMsg;
      showToast(okMsg);
    }
  });

  document.getElementById('admin-import-json-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    const note = document.getElementById('admin-server-storage-note');
    if (!file) return;
    try {
      await importProjectsTextToServer(await file.text());
    } catch (err) {
      const errMsg = err.message || 'Tệp sao lưu JSON không hợp lệ.';
      if (note) note.textContent = errMsg;
      showToast(escapeHtml(errMsg), 'warn');
    } finally {
      e.target.value = '';
    }
  });

  document.getElementById('admin-toggle-paste-btn').addEventListener('click', () => {
    const copyPanel = document.getElementById('admin-copy-panel');
    const pastePanel = document.getElementById('admin-paste-panel');
    if (copyPanel) copyPanel.classList.add('hidden');
    if (pastePanel) {
      pastePanel.classList.toggle('hidden');
      if (!pastePanel.classList.contains('hidden')) document.getElementById('admin-paste-input')?.focus();
    }
  });

  document.getElementById('admin-apply-paste-btn').addEventListener('click', async () => {
    const inp = document.getElementById('admin-paste-input');
    const note = document.getElementById('admin-server-storage-note');
    const raw = (inp?.value || '').trim();
    if (!raw) {
      if (note) note.textContent = 'Hãy dán (Ctrl+V) mã JSON vào khung trước khi bấm Áp dụng khôi phục.';
      return;
    }
    try {
      await importProjectsTextToServer(raw);
      inp.value = '';
      document.getElementById('admin-paste-panel')?.classList.add('hidden');
    } catch (err) {
      const errMsg = err.message || 'Mã JSON không hợp lệ.';
      if (note) note.textContent = errMsg;
      showToast(escapeHtml(errMsg), 'warn');
    }
  });

  // Đồng bộ chuẩn độ nét ảnh tải lên (2K Retina / 4K Studio / Ảnh gốc 100% / Full HD)
  syncUploadQualitySelectors(getActiveUploadQualityPreset().key);
  ['p-upload-quality', 'ad-owner-quality'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', (e) => {
      syncUploadQualitySelectors(e.target.value);
      const picked = getActiveUploadQualityPreset();
      showToast(`Đã chuyển chuẩn tải ảnh sang <strong>${escapeHtml(picked.label)}</strong>.`);
    });
  });

  // Tab 3: Tải Logo mới & Ảnh bìa Showreel trực tiếp + Lưu toàn bộ Thương hiệu
  document.getElementById('s-logo-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const msg = document.getElementById('studio-form-msg');
    try {
      if (msg) msg.textContent = 'Đang tải Logo sắc nét cao...';
      const dataUrl = await compressImageFile(file, 1024, 0.95, { preserveAlpha: true, keepOriginalUnderBytes: 2 * 1024 * 1024 });
      const uploaded = await uploadImageDataUrl(dataUrl);
      document.getElementById('s-logoUrl').value = uploaded;
      document.getElementById('s-logo-preview').src = uploaded;
      if (msg) msg.textContent = 'Đã tải Logo sắc nét — bấm "Lưu toàn bộ Thương hiệu & Giao diện" để áp dụng!';
      showToast('Đã tải Logo mới sắc nét — hãy bấm Lưu Thương hiệu để áp dụng.');
    } catch (err) {
      if (msg) msg.textContent = err.message || 'Tải Logo thất bại.';
    } finally {
      e.target.value = '';
    }
  });
  document.getElementById('s-reset-logo-btn')?.addEventListener('click', () => {
    document.getElementById('s-logoUrl').value = '/assets/brand-logo.jpg';
    document.getElementById('s-logo-preview').src = resolveMediaUrl('/assets/brand-logo.jpg');
  });

  document.getElementById('s-hero-file')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const msg = document.getElementById('studio-form-msg');
    try {
      if (msg) msg.textContent = 'Đang tải ảnh bìa Showreel 2K Retina...';
      const dataUrl = await compressImageFile(file, 2560, 0.94, { keepOriginalUnderBytes: 6 * 1024 * 1024 });
      const uploaded = await uploadImageDataUrl(dataUrl);
      document.getElementById('s-heroCoverUrl').value = uploaded;
      document.getElementById('s-hero-preview').src = resolveMediaUrl(uploaded);
      if (msg) msg.textContent = 'Đã tải ảnh bìa Showreel — bấm "Lưu toàn bộ Thương hiệu & Giao diện" để áp dụng!';
      showToast('Đã tải ảnh bìa Showreel mới — hãy bấm Lưu Thương hiệu để áp dụng.');
    } catch (err) {
      if (msg) msg.textContent = err.message || 'Tải ảnh bìa thất bại.';
    } finally {
      e.target.value = '';
    }
  });
  document.getElementById('s-reset-hero-btn')?.addEventListener('click', () => {
    document.getElementById('s-heroCoverUrl').value = '/assets/hero-artisan.jpg';
    document.getElementById('s-hero-preview').src = resolveMediaUrl('/assets/hero-artisan.jpg');
  });

  document.getElementById('studio-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('studio-form-msg');
    const payload = {
      name: document.getElementById('s-name').value,
      phone: document.getElementById('s-phone').value,
      tagline: document.getElementById('s-tagline').value,
      description: document.getElementById('s-description').value,
      email: document.getElementById('s-email').value,
      location: document.getElementById('s-location').value,
      showreelTitle: document.getElementById('s-showreelTitle')?.value || '',
      showreelUrl: document.getElementById('s-showreelUrl').value,
      expYears: document.getElementById('s-expYears')?.value || '8+',
      projectsCount: document.getElementById('s-projectsCount')?.value || '500+',
      partnersCount: document.getElementById('s-partnersCount')?.value || '120+',
      facebook: document.getElementById('s-facebook')?.value || '',
      youtube: document.getElementById('s-youtube')?.value || '',
      instagram: document.getElementById('s-instagram')?.value || '',
      logoUrl: document.getElementById('s-logoUrl')?.value || '/assets/brand-logo.jpg',
      heroCoverUrl: document.getElementById('s-heroCoverUrl')?.value || '/assets/hero-artisan.jpg'
    };
    const res = await fetch(ownerUrl('/api/admin/studio'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-admin-passcode': state.adminPasscode },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      await fetchPortfolio();
      msg.textContent = 'Đã cập nhật toàn bộ Thương hiệu & Giao diện thành công!';
      showToast('Đã cập nhật toàn bộ Thương hiệu &amp; Giao diện trang chủ!');
    } else {
      msg.textContent = 'Cập nhật thất bại.';
      showToast('Cập nhật Thương hiệu thất bại.', 'warn');
    }
  });

  // Tab 4: Chẩn đoán Hệ thống, Bảo mật & Toàn quyền Root
  document.getElementById('admin-refresh-health-btn')?.addEventListener('click', async () => {
    await fetchPortfolio();
    await refreshSystemHealth(true);
  });
  document.getElementById('sec-remember-toggle')?.addEventListener('change', (e) => {
    if (state.adminPasscode) {
      persistOwnerPasscode(state.adminPasscode, e.target.checked);
      showToast(e.target.checked ? 'Đã bật ghi nhớ phiên Chủ sở hữu vĩnh viễn trên thiết bị này.' : 'Chỉ giữ phiên Chủ sở hữu trong tab hiện tại.');
    }
  });
  document.getElementById('sec-quickedit-toggle')?.addEventListener('change', (e) => {
    setOwnerQuickEdit(e.target.checked);
  });
  document.getElementById('security-pass-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const p1 = document.getElementById('sec-new-pass').value.trim();
    const p2 = document.getElementById('sec-confirm-pass').value.trim();
    const msg = document.getElementById('security-pass-msg');
    if (p1.length < 4) {
      msg.textContent = 'Mật khẩu mới cần tối thiểu 4 ký tự.';
      return;
    }
    if (p1 !== p2) {
      msg.textContent = 'Xác nhận mật khẩu chưa khớp.';
      return;
    }
    const res = await fetch(ownerUrl('/api/admin/security'), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-admin-passcode': state.adminPasscode },
      body: JSON.stringify({ newPasscode: p1 })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      msg.textContent = data.error || 'Không thể đổi mật khẩu.';
      showToast(escapeHtml(msg.textContent), 'warn');
      return;
    }
    const remember = document.getElementById('sec-remember-toggle')?.checked !== false;
    persistOwnerPasscode(p1, remember);
    syncDeployBundleLinks();
    document.getElementById('sec-new-pass').value = '';
    document.getElementById('sec-confirm-pass').value = '';
    msg.textContent = 'Đã cập nhật mật khẩu Chủ Sở Hữu Tối Cao thành công!';
    showToast('Đã cập nhật mật khẩu Chủ Sở Hữu Toàn Quyền thành công!');
  });

  // Cụm nút nổi góc dưới-phải: Cuộn nhanh lên đầu trang & Thu gọn / Mở rộng
  const floatWrap = document.getElementById('float-cta-wrap');
  const floatMinBtn = document.getElementById('float-minimize-btn');
  const syncFloatMinimized = () => {
    if (!floatWrap || !floatMinBtn) return;
    floatWrap.classList.toggle('is-minimized', state.floatMinimized);
    floatMinBtn.innerHTML = state.floatMinimized ? '&#9742;' : '&#8211;';
    floatMinBtn.title = state.floatMinimized ? 'Mở lại nút gọi & Zalo nhanh' : 'Thu gọn nút liên hệ nổi';
  };
  syncFloatMinimized();
  floatMinBtn?.addEventListener('click', () => {
    state.floatMinimized = !state.floatMinimized;
    try { sessionStorage.setItem(FLOAT_MIN_KEY, state.floatMinimized ? '1' : '0'); } catch {}
    syncFloatMinimized();
  });
  document.getElementById('back-to-top-btn')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

function setupScrollProgressAndSpy() {
  const progressBar = document.getElementById('scroll-progress-bar');
  const topBtn = document.getElementById('back-to-top-btn');
  const navLinks = Array.from(document.querySelectorAll('.ev-nav > a.ev-nav-link[href^="#"]'));
  const sectionTargets = [
    { id: 'top', href: '#top' },
    { id: 'album-tieu-bieu', href: '#album-tieu-bieu' },
    { id: 'video-tieu-bieu', href: '#album-tieu-bieu' },
    { id: 'dich-vu', href: '#dich-vu' },
    { id: 'quy-trinh', href: '#quy-trinh' },
    { id: 'gioi-thieu', href: '#gioi-thieu' },
    { id: 'bao-gia', href: '#bao-gia' }
  ];

  let ticking = false;
  const updateOnScroll = () => {
    ticking = false;
    const y = window.scrollY || 0;
    const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = Math.max(0, Math.min(1, y / docH));
    if (progressBar) progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    if (topBtn) topBtn.classList.toggle('hidden', y < 380);

    if (state.activeAlbum) {
      navLinks.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === '#album-tieu-bieu'));
      return;
    }

    let activeHref = '#top';
    const probeY = y + 170;
    for (const item of sectionTargets) {
      if (item.id === 'top') continue;
      const sec = document.getElementById(item.id);
      if (sec && sec.offsetTop <= probeY) {
        activeHref = item.href;
      }
    }
    navLinks.forEach((a) => {
      a.classList.toggle('is-current', a.getAttribute('href') === activeHref);
    });
  };

  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateOnScroll);
    }
  }, { passive: true });
  updateOnScroll();
}

function setupScrollReveal() {
  const els = document.querySelectorAll('.reveal-sec');
  if (!els.length) return;
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('reveal-visible'));
    return;
  }
  const vh = window.innerHeight || 900;
  els.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < vh * 1.05) el.classList.add('reveal-visible');
    else el.classList.add('reveal-pending');
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.remove('reveal-pending');
        entry.target.classList.add('reveal-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
  els.forEach((el) => {
    if (el.classList.contains('reveal-pending')) io.observe(el);
  });
  setTimeout(() => {
    els.forEach((el) => {
      el.classList.remove('reveal-pending');
      el.classList.add('reveal-visible');
    });
  }, 1400);
}

document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  bindEvents();
  setupScrollReveal();
  setupScrollProgressAndSpy();
  syncHeaderLayoutOffset();
  const hdrEl = document.querySelector('.ev-header');
  if (hdrEl && typeof ResizeObserver === 'function') {
    new ResizeObserver(() => syncHeaderLayoutOffset()).observe(hdrEl);
  } else {
    window.addEventListener('resize', syncHeaderLayoutOffset);
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const ownerKey = (params.get('owner') || '').trim();
    if (ownerKey) {
      persistOwnerPasscode(ownerKey, true);
    }
    await fetchPortfolio();
    if (ownerKey) {
      params.delete('owner');
      const rest = params.toString();
      const cleanUrl = `${window.location.pathname}${rest ? '?' + rest : ''}${window.location.hash || ''}`;
      try { window.history.replaceState({}, '', cleanUrl); } catch {}
    }
    if (params.get('admin') === '1') {
      await openAdminModal();
    }
  } catch (err) {
    console.error(err);
  }
  setInterval(() => {
    if (document.visibilityState === 'visible') {
      fetch(apiUrl('/healthz'), { cache: 'no-store' }).catch(() => {});
    }
  }, 10 * 60 * 1000);
});
