/* F.Plus BI — Pending Daily Standalone View (V3 Enterprise BI) */
(function () {
  "use strict";

  const _esc = (s) =>
    typeof window.esc === "function"
      ? window.esc(s)
      : String(s == null ? "" : s)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");

  const _fmtInt = (n) =>
    typeof window.fmtInt === "function"
      ? window.fmtInt(n)
      : n == null || isNaN(n)
      ? "—"
      : Math.round(Number(n)).toLocaleString("vi-VN");

  const _fmtDec = (n, d = 1) =>
    typeof window.fmtDec === "function"
      ? window.fmtDec(n, d)
      : n == null || isNaN(n)
      ? "—"
      : Number(n).toLocaleString("vi-VN", {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        });

  const _fmtPct = (n, d = 1) =>
    typeof window.fmtPct === "function"
      ? window.fmtPct(n, d)
      : n == null || isNaN(n)
      ? "—"
      : _fmtDec(n, d) + "%";

  const _toast = (msg, ok = true) => {
    if (typeof window.showToast === "function") window.showToast(msg, ok);
  };

  function fmtDDMMYYYY(iso) {
    if (!iso || iso.length < 10) return "--/--/----";
    return iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4);
  }

  function jsStr(v) {
    return _esc(
      "'" +
        String(v == null ? "" : v)
          .replace(/\\/g, "\\\\")
          .replace(/'/g, "\\'") +
        "'"
    );
  }

  function createEmptyFilters() {
    return {
      tram: "ALL",
      trang_thai: "ALL",
      nguoi_test_in: "ALL",
      noi_xu_ly: "ALL",
      khung: "ALL",
      q: "",
    };
  }

  const P_STATE = {
    filters: createEmptyFilters(),
    data: null,
    sortKey: "so_ngay",
    sortDir: "desc",
    showLimit: 100,
    container: null,
    loading: false,
  };

  const STAFF_STATE = {
    initialized: false,
    ctxTram: "",
    ctxNhanSu: "",
    filters: createEmptyFilters(),
    sortKey: "so_ngay",
    sortDir: "desc",
    showLimit: 100,
  };

  function getViewContext() {
    if (typeof window.getFPlusViewContext === "function") {
      return window.getFPlusViewContext();
    }
    return { mode: "manager", tram: "ALL", nhan_su: "" };
  }

  function isStaffMode() {
    return getViewContext().mode === "staff";
  }

  function getActiveState() {
    return isStaffMode() ? STAFF_STATE : P_STATE;
  }

  function isPendingNumericSortKey(key) {
    return key === "so_ngay" || key === "khung";
  }

  function sortTicketsList(list, sortKey, sortDir) {
    if (!list || list.length <= 1) return list || [];
    const key = sortKey || "so_ngay";
    const dir = sortDir === "asc" ? 1 : -1;
    const isNum = isPendingNumericSortKey(key);

    const getVal = (tk) => {
      if (key === "so_ngay" || key === "khung") {
        return tk.so_ngay != null ? Number(tk.so_ngay) : null;
      }
      if (key === "noi_xu_ly") {
        return tk.noi_xu_ly_loai === "Tại trạm"
          ? "Tại trạm"
          : "NCC: " + (tk.ncc_short || tk.nha_cung_cap_full || "");
      }
      const v = tk[key];
      if (v == null) return null;
      const s = String(v).trim();
      if (!s || s === "—") return null;
      return s;
    };

    const sorted = list.slice();
    sorted.sort((a, b) => {
      const va = getVal(a);
      const vb = getVal(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      let cmp = 0;
      if (isNum) {
        cmp = Number(va) - Number(vb);
      } else {
        cmp = String(va).localeCompare(String(vb), "vi", {
          numeric: true,
          sensitivity: "base",
        });
      }
      if (cmp !== 0) return cmp * dir;
      return (
        Number(b.so_ngay || 0) - Number(a.so_ngay || 0) ||
        String(a.so_tiep_nhan || "").localeCompare(
          String(b.so_tiep_nhan || ""),
          "vi",
          { numeric: true }
        )
      );
    });
    return sorted;
  }

  function renderSortTh(key, labelHtml, cls, stateObj) {
    const active = stateObj.sortKey === key;
    const allCls = [
      cls || "",
      "th-sort",
      active ? (stateObj.sortDir === "asc" ? "sort-asc" : "sort-desc") : "",
    ]
      .filter(Boolean)
      .join(" ");
    const ind = active ? (stateObj.sortDir === "asc" ? "▲" : "▼") : "⇅";
    return `<th class="${allCls}" onclick="window.FPlusPendingView.sortBy(${jsStr(key)})">${labelHtml}<span class="sort-ind">${ind}</span></th>`;
  }

  function sortBy(key) {
    if (!key) return;
    const st = getActiveState();
    if (st.sortKey === key) {
      st.sortDir = st.sortDir === "asc" ? "desc" : "asc";
    } else {
      st.sortKey = key;
      st.sortDir = isPendingNumericSortKey(key) ? "desc" : "asc";
    }
    renderActiveView();
  }

  function foldText(s) {
    return String(s == null ? "" : s)
      .replace(/đ/g, "d")
      .replace(/Đ/g, "d")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function ensureStyles() {
    if (document.getElementById("pending-view-styles")) return;
    const style = document.createElement("style");
    style.id = "pending-view-styles";
    style.textContent = `
      .pv-toolbar {
        display: flex; flex-wrap: wrap; align-items: center; gap: 8px; max-width: 100%;
      }
      .pv-toolbar .select-box {
        min-width: 0; max-width: 100%;
      }
      .pv-toolbar .select-box select {
        max-width: 165px; min-width: 0;
      }
      .pv-toolbar-right {
        margin-left: auto; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
      }
      .pv-search {
        height: 29px; padding: 0 9px; border: 1px solid #94A3B8; border-radius: 6px;
        font-size: 11.8px; color: #0F172A; background: #FFFFFF;
        min-width: 180px; flex: 1 1 200px; max-width: 100%; box-sizing: border-box;
        font-family: inherit; outline: none;
      }
      .pv-search:focus { border-color: #2563EB; box-shadow: 0 0 0 2px rgba(37,99,235,0.14); }
      .pv-split {
        display: grid;
        grid-template-columns: minmax(0, 380px) minmax(0, 1fr);
        gap: 16px;
        align-items: start;
      }
      @media (max-width: 1120px) {
        .pv-split { grid-template-columns: 1fr; }
      }
      .pv-cell-click { cursor: pointer; transition: background 0.1s; }
      .pv-cell-click:hover { background: #DBEAFE !important; }
      .pv-cell-active { outline: 2px solid #2563EB; outline-offset: -2px; background: #BFDBFE !important; }
      .pv-kpi-active { outline: 2px solid #2563EB; outline-offset: -2px; }
      .pv-ncc-tag {
        display: inline-block; padding: 1px 6px; margin: 1px 3px 1px 0;
        border-radius: 4px; font-size: 10.6px; font-weight: 700;
        background: #EBF4FC; border: 1px solid #BFDBFE; color: #0F2A44;
        font-family: "SF Mono", ui-monospace, Menlo, monospace;
      }
      .pv-daybar-wrap {
        display: inline-flex; align-items: center; gap: 6px; min-width: 0; white-space: nowrap;
      }
      .pv-daybar-dot {
        display: none; width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0;
      }
      .pv-daybar-track {
        width: 46px; height: 7px; background: #E8EEF4; border-radius: 999px; overflow: hidden; flex-shrink: 0;
      }
      .pv-daybar-fill { height: 100%; border-radius: 999px; }
      .pv-wrap-cell {
        white-space: normal !important;
        word-break: normal !important;
        overflow-wrap: break-word !important;
        line-height: 1.35;
        min-width: 180px;
      }
      .pv-col-staff {
        white-space: normal;
        word-break: normal;
        overflow-wrap: break-word;
        min-width: 82px;
      }
      .pv-col-status,
      .pv-status-pill,
      .pv-col-days {
        white-space: nowrap;
      }
      @media (max-width: 1280px) {
        .pv-daybar-track { display: none; }
        .pv-daybar-dot { display: inline-block; }
        .pv-daybar-wrap { gap: 4px; }
        #pvDetailCard table.bi-grid {
          font-size: 11px;
        }
        #pvDetailCard table.bi-grid th,
        #pvDetailCard table.bi-grid td {
          padding: 5px 3px;
        }
        #pvDetailCard table.bi-grid thead tr.sub-row th {
          font-size: 11px;
          padding: 5px 3px;
        }
        #pvDetailCard table.bi-grid thead tr.sub-row th:first-child,
        #pvDetailCard table.bi-grid thead tr.sub-row th.th-left {
          padding-left: 4px;
        }
        #pvDetailCard table.bi-grid .status-pill {
          padding: 2px 5px;
          font-size: 10.5px;
          line-height: 1.25;
        }
        #pvDetailCard .pv-wrap-cell {
          width: 19%;
          max-width: 220px;
          min-width: 140px;
          line-height: 1.3;
        }
        #pvDetailCard .pv-col-staff {
          min-width: 72px;
        }
        #pvDetailCard .pv-col-status {
          white-space: normal;
          max-width: 145px;
        }
        #pvDetailCard .pv-status-pill {
          white-space: normal;
          text-align: left;
          display: inline-block;
        }
        #pvDetailCard th.pv-col-days {
          white-space: normal;
          min-width: 74px;
          max-width: 88px;
        }
        #pvDetailCard .sort-ind {
          margin-left: 2px;
        }
      }
      .pv-chip {
        display: inline-flex; align-items: center; gap: 5px;
        padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700;
        background: #EBF4FC; color: #0F2A44; border: 1px solid #BFDBFE;
        max-width: 100%; word-break: break-word;
      }
      .pv-chip button {
        border: none; background: transparent; color: #0F2A44; font-weight: 800;
        cursor: pointer; padding: 0 2px; font-size: 12px; line-height: 1; flex-shrink: 0;
      }
      .sp-red { background: #FDF2F2; color: #C2413A; border: 1px solid #F5CECC; }
      .sp-purple { background: #F3E8FF; color: #6B21A8; border: 1px solid #D8B4FE; }
      .sp-cyan { background: #CFFAFE; color: #155E75; border: 1px solid #67E8F9; }
      .pv-pill-btn {
        height: 29px; padding: 0 11px; border-radius: 999px;
        border: 1px solid #94A3B8; background: #F8FAFC; color: #334155;
        font-size: 11.8px; font-weight: 700; cursor: pointer; font-family: inherit;
        display: inline-flex; align-items: center; gap: 5px; transition: all 0.12s;
        max-width: 100%;
      }
      .pv-pill-btn:hover { background: #E2E8F0; }
      .pv-pill-btn.act-blue { background: #1677C8; color: #FFFFFF; border-color: #1677C8; }
      .pv-pill-btn.act-red { background: #C2413A; color: #FFFFFF; border-color: #C2413A; }
      .pv-pill-btn.act-amber { background: #D97706; color: #FFFFFF; border-color: #D97706; }
      .pv-pill-btn.act-green { background: #1B8C57; color: #FFFFFF; border-color: #1B8C57; }
      .pv-pill-btn.act-unassigned { background: #0F2A44; color: #FFFFFF; border-color: #0F2A44; }
      @media (max-width: 1024px) {
        .pv-toolbar .select-box select { max-width: 150px; }
        .pv-toolbar-right { margin-left: 0; }
      }
      @media (max-width: 768px) {
        .pv-toolbar .select-box { flex: 1 1 calc(50% - 8px); }
        .pv-toolbar .select-box select { max-width: 100%; flex: 1 1 auto; }
        .pv-search { min-width: 0; flex: 1 1 100%; width: 100%; }
        .pv-toolbar-right { margin-left: 0; width: 100%; }
        .pv-wrap-cell,
        #pvDetailCard .pv-wrap-cell { min-width: 0; max-width: none; width: auto; }
        #pvDetailCard .pv-col-status { max-width: none; }
      }
      @media (max-width: 480px) {
        .pv-toolbar .select-box { flex: 1 1 100%; width: 100%; }
        .pv-daybar-track { width: 38px; }
      }
    `;
    document.head.appendChild(style);
  }

  function buildQueryString(filters) {
    const p = new URLSearchParams();
    const f = filters || P_STATE.filters;
    if (f.tram && f.tram !== "ALL") p.set("tram", f.tram);
    if (f.trang_thai && f.trang_thai !== "ALL") p.set("trang_thai", f.trang_thai);
    if (f.nguoi_test_in && f.nguoi_test_in !== "ALL") p.set("nguoi_test_in", f.nguoi_test_in);
    if (f.noi_xu_ly && f.noi_xu_ly !== "ALL") p.set("noi_xu_ly", f.noi_xu_ly);
    if (f.khung && f.khung !== "ALL") p.set("khung", f.khung);
    if (f.q && f.q.trim()) p.set("q", f.q.trim());
    return p.toString();
  }

  function hasActiveFilters(filters) {
    const f = filters || getActiveState().filters;
    return (
      f.tram !== "ALL" ||
      f.trang_thai !== "ALL" ||
      f.nguoi_test_in !== "ALL" ||
      f.noi_xu_ly !== "ALL" ||
      f.khung !== "ALL" ||
      Boolean(f.q && f.q.trim())
    );
  }

  function statusPillClass(st) {
    switch (st) {
      case "Chờ trả":
        return "sp-green";
      case "KH ok giá, chưa sửa xong":
        return "sp-blue";
      case "Chuyển NCC chờ NCC BG":
        return "sp-purple";
      case "BG chờ phản hồi":
        return "sp-cyan";
      case "Chưa phân máy":
        return "sp-amber";
      case "Chưa xử lý":
        return "sp-red";
      default:
        return "sp-slate";
    }
  }

  function _sem() {
    return window.FPlusSemantic || null;
  }

  function khungPillClass(code) {
    const sem = _sem();
    if (sem) return sem.pendingAgeTier(code).spCls;
    if (code === "LE5") return "sp-green";
    if (code === "D5_7") return "sp-amber";
    return "sp-red";
  }

  function khungColor(code) {
    const sem = _sem();
    if (sem) return sem.pendingAgeTier(code).bar;
    if (code === "LE5") return "#1B8C57";
    if (code === "D5_7") return "#D97706";
    return "#C2413A";
  }

  function _fmtZeroDash(val) {
    const sem = _sem();
    if (sem && typeof sem.fmtZeroDash === "function") {
      return sem.fmtZeroDash(val, _fmtInt);
    }
    if (val == null || Number(val) === 0) return '<span class="zero-dash">—</span>';
    return _fmtInt(val);
  }

  function renderDonut(pct, strokeColor) {
    const val = Math.max(0, Math.min(100, Number(pct || 0)));
    const r = 26;
    const circ = 2 * Math.PI * r;
    const dash = (val / 100) * circ;
    return `
      <svg width="68" height="68" viewBox="0 0 68 68" aria-label="${_esc(_fmtPct(val))}">
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="#E8EEF4" stroke-width="7.5"/>
        <circle cx="34" cy="34" r="${r}" fill="none" stroke="${strokeColor}" stroke-width="7.5"
          stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}"
          stroke-linecap="round" transform="rotate(-90 34 34)"/>
        <text x="34" y="38.5" text-anchor="middle" font-size="13.5" font-weight="800"
          fill="#0F2A44" font-family="SF Mono, ui-monospace, Menlo, monospace">${_esc(_fmtDec(val, 0))}%</text>
      </svg>
    `;
  }

  function filterTicketsClient(allTickets, filters) {
    const f = filters || P_STATE.filters;
    const qFold = foldText(f.q).trim();
    return (allTickets || []).filter((tk) => {
      if (f.tram && f.tram !== "ALL" && tk.tram !== f.tram) return false;
      if (f.trang_thai && f.trang_thai !== "ALL" && tk.trang_thai !== f.trang_thai) return false;
      if (f.nguoi_test_in && f.nguoi_test_in !== "ALL" && tk.nhan_su !== f.nguoi_test_in) return false;
      if (f.noi_xu_ly && f.noi_xu_ly !== "ALL") {
        if (f.noi_xu_ly === "TAI_TRAM") {
          if (tk.noi_xu_ly_loai !== "Tại trạm") return false;
        } else if (f.noi_xu_ly === "CHUYEN_NCC") {
          if (tk.noi_xu_ly_loai !== "Chuyển NCC") return false;
        } else if (f.noi_xu_ly.indexOf("NCC:") === 0) {
          const targetCode = f.noi_xu_ly.slice(4);
          if (tk.noi_xu_ly_loai !== "Chuyển NCC" || tk.ncc_short !== targetCode) return false;
        }
      }
      if (f.khung && f.khung !== "ALL" && tk.khung_code !== f.khung) return false;
      if (qFold) {
        const hay = foldText(
          (tk.so_tiep_nhan || "") +
            " " +
            (tk.ten_thiet_bi || "") +
            " " +
            (tk.nhan_su || "") +
            " " +
            (tk.ncc_short || "") +
            " " +
            (tk.nha_cung_cap_full || "") +
            " " +
            (tk.trang_thai || "") +
            " " +
            (tk.tram || "")
        );
        if (hay.indexOf(qFold) === -1) return false;
      }
      return true;
    });
  }

  function computeSummaryFromTickets(tickets) {
    const list = tickets || [];
    const total = list.length;
    let taiTram = 0;
    let chuyenNcc = 0;
    let le5 = 0;
    let d57 = 0;
    let gt7 = 0;
    let sumDays = 0;
    let maxDays = 0;

    for (let i = 0; i < list.length; i++) {
      const tk = list[i];
      if (tk.noi_xu_ly_loai === "Tại trạm") taiTram++;
      else chuyenNcc++;
      if (tk.khung_code === "LE5") le5++;
      else if (tk.khung_code === "D5_7") d57++;
      else gt7++;
      const d = Number(tk.so_ngay || 0);
      sumDays += d;
      if (d > maxDays) maxDays = d;
    }

    return {
      total: total,
      tai_tram: taiTram,
      chuyen_ncc: chuyenNcc,
      le5: le5,
      d5_7: d57,
      gt7: gt7,
      pct_le5: total > 0 ? (le5 * 100) / total : 0,
      pct_5_7: total > 0 ? (d57 * 100) / total : 0,
      pct_gt7: total > 0 ? (gt7 * 100) / total : 0,
      avg_days: total > 0 ? sumDays / total : 0,
      max_days: maxDays,
    };
  }

  function scrollToDetailCard() {
    const el = document.getElementById("pvDetailCard");
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function renderKpiCards(s, activeKhung) {
    const sem = _sem();
    const le5Tone = sem ? sem.pendingAgeTier("LE5") : { topCls: "top-navy", kbCls: "kb-green", bar: "#1B8C57" };
    const d57Tone = sem ? sem.pendingAgeTier("D5_7") : { topCls: "top-navy", kbCls: "kb-amber", bar: "#D97706" };
    const gt7Tone = sem
      ? sem.overdueCountTier(s.gt7 || 0)
      : (s.gt7 || 0) > 0
      ? { tone: "neg", topCls: "top-navy", kbCls: "kb-red", txt: "#C2413A", bar: "#C2413A" }
      : { tone: "pos", topCls: "top-navy", kbCls: "kb-green", txt: "#1B8C57", bar: "#1B8C57" };
    const gt7Alert = gt7Tone.tone === "neg";
    return `
      <div class="kpi-grid">
        <div class="kpi-card top-navy">
          <div class="kpi-left">
            <div class="kpi-lbl">Tổng máy Pending</div>
            <div class="kpi-num">${_fmtInt(s.total)} <span style="font-size:13px;font-weight:700;color:#64748B;">máy</span></div>
            <span class="kpi-badge kb-slate">Tại trạm: ${_fmtInt(s.tai_tram)} · Chuyển NCC: ${_fmtInt(s.chuyen_ncc)}</span>
            <div class="kpi-sub">TB nằm trạm: <strong class="mono">${_fmtDec(s.avg_days, 1)}</strong> ngày · Lâu nhất: <strong class="mono">${_fmtInt(s.max_days)}</strong> ngày</div>
          </div>
        </div>

        <div class="kpi-card top-navy ${activeKhung === "LE5" ? "pv-kpi-active" : ""}" style="cursor:pointer;" onclick="window.FPlusPendingView.toggleCellFilter({khung:'LE5'})">
          <div class="kpi-left">
            <div class="kpi-lbl">Khung =&lt;5 ngày (Trong hạn)</div>
            <div class="kpi-num">${_fmtInt(s.le5)} <span style="font-size:13px;font-weight:700;color:#64748B;">máy</span></div>
            <span class="kpi-badge ${le5Tone.kbCls}">Đúng nhịp xử lý</span>
            <div class="kpi-sub">Tỷ trọng: <strong class="mono">${_fmtPct(s.pct_le5)}</strong> tổng Pending</div>
          </div>
          <div class="kpi-viz">${renderDonut(s.pct_le5, "#1677C8")}</div>
        </div>

        <div class="kpi-card top-navy ${activeKhung === "D5_7" ? "pv-kpi-active" : ""}" style="cursor:pointer;" onclick="window.FPlusPendingView.toggleCellFilter({khung:'D5_7'})">
          <div class="kpi-left">
            <div class="kpi-lbl">Khung 5=&lt;7 ngày (Sát hạn)</div>
            <div class="kpi-num">${_fmtInt(s.d5_7)} <span style="font-size:13px;font-weight:700;color:#64748B;">máy</span></div>
            <span class="kpi-badge ${d57Tone.kbCls}">Cần đẩy nhanh</span>
            <div class="kpi-sub">Tỷ trọng: <strong class="mono">${_fmtPct(s.pct_5_7)}</strong> tổng Pending</div>
          </div>
          <div class="kpi-viz">${renderDonut(s.pct_5_7, "#1677C8")}</div>
        </div>

        <div class="kpi-card top-navy ${activeKhung === "GT7" ? "pv-kpi-active" : ""}" style="cursor:pointer;" onclick="window.FPlusPendingView.toggleCellFilter({khung:'GT7'})">
          <div class="kpi-left">
            <div class="kpi-lbl">Khung &gt;7 ngày (Quá hạn)</div>
            <div class="kpi-num" style="color:${gt7Tone.txt};">${_fmtInt(s.gt7)} <span style="font-size:13px;font-weight:700;color:#64748B;">máy</span></div>
            <span class="kpi-badge ${gt7Tone.kbCls}">${gt7Alert ? "Ưu tiên xử lý ngay" : "0 máy quá hạn"}</span>
            <div class="kpi-sub">Tỷ trọng: <strong class="mono">${_fmtPct(s.pct_gt7)}</strong> tổng Pending</div>
          </div>
          <div class="kpi-viz">${renderDonut(s.pct_gt7, "#1677C8")}</div>
        </div>
      </div>
    `;
  }

  function renderStackedChart(stations) {
    if (!stations || !stations.length) {
      return `<div style="padding:18px;text-align:center;color:#64748B;">Không có dữ liệu trạm.</div>`;
    }
    const maxTotal = Math.max(1, ...stations.map((r) => r.total || 0));
    const svgW = 1040;
    const labelW = 128;
    const barMaxW = 700;
    const rightColX = labelW + barMaxW + 16;
    const rowH = 38;
    const svgH = stations.length * rowH + 16;

    const rowsSvg = stations
      .map((r, idx) => {
        const y = 8 + idx * rowH;
        const tot = r.total || 0;
        const wLe5 = tot > 0 ? Math.round((r.le5 / maxTotal) * barMaxW) : 0;
        const w57 = tot > 0 ? Math.round((r.d5_7 / maxTotal) * barMaxW) : 0;
        const wGt7 = tot > 0 ? Math.round((r.gt7 / maxTotal) * barMaxW) : 0;
        const active = P_STATE.filters.tram === r.tram;
        const bgRow = active
          ? `<rect x="0" y="${y - 2}" width="${svgW}" height="${rowH - 2}" rx="4" fill="#EBF4FC"/>`
          : "";

        let xCur = labelW;
        let segs = "";
        if (wLe5 > 0) {
          segs += `<rect x="${xCur}" y="${y + 5}" width="${wLe5}" height="24" rx="3" fill="#1B8C57"><title>${_esc(r.tram)} · =<5 ngày: ${r.le5}</title></rect>`;
          if (wLe5 >= 28 && r.le5 > 0) {
            segs += `<text x="${xCur + wLe5 / 2}" y="${y + 21.5}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#FFFFFF" font-family="SF Mono, ui-monospace, Menlo, monospace">${_fmtInt(r.le5)}</text>`;
          }
          xCur += wLe5;
        }
        if (w57 > 0) {
          segs += `<rect x="${xCur}" y="${y + 5}" width="${w57}" height="24" rx="3" fill="#D97706"><title>${_esc(r.tram)} · 5=<7 ngày: ${r.d5_7}</title></rect>`;
          if (w57 >= 28 && r.d5_7 > 0) {
            segs += `<text x="${xCur + w57 / 2}" y="${y + 21.5}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#FFFFFF" font-family="SF Mono, ui-monospace, Menlo, monospace">${_fmtInt(r.d5_7)}</text>`;
          }
          xCur += w57;
        }
        if (wGt7 > 0) {
          segs += `<rect x="${xCur}" y="${y + 5}" width="${wGt7}" height="24" rx="3" fill="#C2413A"><title>${_esc(r.tram)} · >7 ngày: ${r.gt7}</title></rect>`;
          if (wGt7 >= 28 && r.gt7 > 0) {
            segs += `<text x="${xCur + wGt7 / 2}" y="${y + 21.5}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#FFFFFF" font-family="SF Mono, ui-monospace, Menlo, monospace">${_fmtInt(r.gt7)}</text>`;
          }
          xCur += wGt7;
        }
        if (tot === 0) {
          segs += `<rect x="${labelW}" y="${y + 13}" width="6" height="8" rx="2" fill="#E8EEF4"/>`;
        }

        const noteTxt =
          r.gt7 === 0 && tot > 0
            ? `<text x="${rightColX}" y="${y + 21.5}" font-size="13" font-weight="700" fill="#1B8C57" font-family="SF Mono, ui-monospace, Menlo, monospace">${_fmtInt(tot)} · 0 quá hạn</text>`
            : r.gt7 > 0
            ? `<text x="${rightColX}" y="${y + 21.5}" font-size="13" font-weight="700" fill="#C2413A" font-family="SF Mono, ui-monospace, Menlo, monospace">${_fmtInt(tot)} (${_fmtInt(r.gt7)} &gt;7n)</text>`
            : `<text x="${rightColX}" y="${y + 21.5}" font-size="13" font-weight="600" fill="#94A3B8" font-family="SF Mono, ui-monospace, Menlo, monospace">—</text>`;

        return `
          <g style="cursor:pointer;" onclick="window.FPlusPendingView.toggleCellFilter({tram:${jsStr(r.tram)}})">
            ${bgRow}
            <text x="${labelW - 12}" y="${y + 21.5}" text-anchor="end" font-size="13.5" font-weight="${active ? "800" : "700"}" fill="${active ? "#1677C8" : "#0F2A44"}">${_esc(r.short_name || r.tram)}</text>
            ${segs}
            ${noteTxt}
          </g>
        `;
      })
      .join("");

    return `<svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%; height:auto; display:block;">${rowsSvg}</svg>`;
  }

  function renderActiveChips(filters) {
    const f = filters || getActiveState().filters;
    const chips = [];
    if (f.tram !== "ALL") chips.push({ k: "tram", lbl: `Trạm: ${f.tram}` });
    if (f.trang_thai !== "ALL") chips.push({ k: "trang_thai", lbl: `Trạng thái: ${f.trang_thai}` });
    if (f.nguoi_test_in !== "ALL") chips.push({ k: "nguoi_test_in", lbl: `Nhân sự (Test-in): ${f.nguoi_test_in}` });
    if (f.noi_xu_ly !== "ALL") {
      const lbl =
        f.noi_xu_ly === "TAI_TRAM"
          ? "Tại trạm"
          : f.noi_xu_ly === "CHUYEN_NCC"
          ? "Chuyển NCC (tất cả)"
          : f.noi_xu_ly;
      chips.push({ k: "noi_xu_ly", lbl: `Nơi xử lý: ${lbl}` });
    }
    if (f.khung !== "ALL") {
      const kMap = { LE5: "=<5 ngày", D5_7: "5=<7 ngày", GT7: ">7 ngày" };
      chips.push({ k: "khung", lbl: `Khung: ${kMap[f.khung] || f.khung}` });
    }
    if (f.q && f.q.trim()) chips.push({ k: "q", lbl: `Tìm: "${f.q.trim()}"` });
    if (!chips.length) return "";
    return chips
      .map(
        (c) =>
          `<span class="pv-chip">${_esc(c.lbl)}<button type="button" title="Bỏ lọc" onclick="window.FPlusPendingView.setFilter(${jsStr(c.k)}, ${c.k === "q" ? "''" : "'ALL'"})">×</button></span>`
      )
      .join(" ");
  }

  function renderLocalFilterBar(allTickets, opts, filters, config) {
    const f = filters;
    const cfg = config || {};

    const tramList = opts.tram || [];
    const tramOptsHtml =
      `<option value="ALL">Tất cả (${tramList.length} trạm)</option>` +
      tramList
        .map(
          (o) =>
            `<option value="${_esc(o)}" ${f.tram === o ? "selected" : ""}>${_esc(o)}</option>`
        )
        .join("");

    // Dynamically derive staff options from allTickets (narrowed to selected tram if tram !== "ALL")
    const staffSet = new Set();
    (allTickets || []).forEach((tk) => {
      if (f.tram === "ALL" || tk.tram === f.tram) {
        if (tk.nhan_su) staffSet.add(tk.nhan_su);
      }
    });
    if (f.nguoi_test_in && f.nguoi_test_in !== "ALL") {
      staffSet.add(f.nguoi_test_in);
    }
    const staffList = Array.from(staffSet).sort((a, b) => {
      if (a === "Chưa test-in") return 1;
      if (b === "Chưa test-in") return -1;
      return foldText(a).localeCompare(foldText(b), "vi");
    });
    const staffOptsHtml =
      `<option value="ALL">Tất cả nhân sự</option>` +
      staffList
        .map(
          (o) =>
            `<option value="${_esc(o)}" ${f.nguoi_test_in === o ? "selected" : ""}>${_esc(o)}</option>`
        )
        .join("");

    const noiOptsHtml =
      `<option value="ALL">Tất cả nơi xử lý</option>` +
      (opts.noi_xu_ly || [])
        .map(
          (o) =>
            `<option value="${_esc(o.value)}" ${f.noi_xu_ly === o.value ? "selected" : ""}>${_esc(o.label)}</option>`
        )
        .join("");

    const stOptsHtml =
      `<option value="ALL">Tất cả trạng thái</option>` +
      (opts.trang_thai || [])
        .map(
          (o) =>
            `<option value="${_esc(o)}" ${f.trang_thai === o ? "selected" : ""}>${_esc(o)}</option>`
        )
        .join("");

    const khungOptions = [
      { v: "ALL", l: "Tất cả khung" },
      { v: "LE5", l: "=<5 ngày" },
      { v: "D5_7", l: "5=<7 ngày" },
      { v: "GT7", l: ">7 ngày" },
    ];
    const khungOptsHtml = khungOptions
      .map(
        (o) =>
          `<option value="${o.v}" ${f.khung === o.v ? "selected" : ""}>${_esc(o.l)}</option>`
      )
      .join("");

    const qs = buildQueryString(f);
    const exportFilteredHref = "/api/export-pending" + (qs ? "?" + qs : "");

    return `
      <div class="card-body" style="padding:10px 14px;border-bottom:1px solid #CBD5E1;background:#F8FAFC;">
        <div class="pv-toolbar">
          <div class="select-box">
            <span class="lbl">Trạm:</span>
            <select onchange="window.FPlusPendingView.setFilter('tram', this.value)">${tramOptsHtml}</select>
          </div>
          <div class="select-box">
            <span class="lbl">Nhân sự (Test-in):</span>
            <select onchange="window.FPlusPendingView.setFilter('nguoi_test_in', this.value)">${staffOptsHtml}</select>
          </div>
          <div class="select-box">
            <span class="lbl">Nơi xử lý / Đối tác (NCC):</span>
            <select onchange="window.FPlusPendingView.setFilter('noi_xu_ly', this.value)">${noiOptsHtml}</select>
          </div>
          <div class="select-box">
            <span class="lbl">Trạng thái phiếu:</span>
            <select onchange="window.FPlusPendingView.setFilter('trang_thai', this.value)">${stOptsHtml}</select>
          </div>
          <div class="select-box">
            <span class="lbl">Khung nằm trạm:</span>
            <select onchange="window.FPlusPendingView.setFilter('khung', this.value)">${khungOptsHtml}</select>
          </div>
          <input type="search" id="pvSearchInput" class="pv-search"
            placeholder="Tìm mã phiếu, thiết bị, nhân sự, NCC..."
            value="${_esc(f.q)}"
            oninput="window.FPlusPendingView.setFilter('q', this.value)">
          ${
            hasActiveFilters(f)
              ? `<button type="button" class="btn btn-secondary btn-sm" onclick="window.FPlusPendingView.resetFilters()">↺ Đặt lại lọc</button>`
              : ""
          }
          ${
            cfg.showExport
              ? `<div class="pv-toolbar-right">
                   <a class="btn-excel" href="${_esc(exportFilteredHref)}">↓ Xuất Excel danh sách lọc</a>
                 </div>`
              : ""
          }
        </div>
      </div>
    `;
  }

  function renderTicketDetailCard(allTickets, filteredTickets, opts, stateObj, config) {
    const cfg = config || {};
    const sortedTickets = sortTicketsList(
      filteredTickets,
      stateObj.sortKey,
      stateObj.sortDir
    );
    const visibleTickets = sortedTickets.slice(0, stateObj.showLimit);

    const ticketRowsHtml = visibleTickets.length
      ? visibleTickets
          .map((tk, idx) => {
            const pctBar = Math.min(100, Math.round(((tk.so_ngay || 0) / 7) * 100));
            const barCol = khungColor(tk.khung_code);
            const noiBadge =
              tk.noi_xu_ly_loai === "Tại trạm"
                ? `<span class="status-pill sp-slate">Tại trạm</span>`
                : `<span class="status-pill sp-blue" title="${_esc(tk.nha_cung_cap_full)}">NCC: ${_esc(tk.ncc_short)}</span>`;
            const staffCell =
              tk.nhan_su === "Chưa test-in"
                ? `<span class="dashed-box">Chưa test-in</span>`
                : _esc(tk.nhan_su);

            return `
              <tr>
                <td class="td-center col-nowrap" data-label="STT">${idx + 1}</td>
                <td class="td-left col-nowrap" data-label="Trạm">${_esc(tk.tram)}</td>
                <td class="td-text mono col-nowrap" data-label="Mã phiếu" style="font-weight:700;color:#1E3A8A;">${_esc(tk.so_tiep_nhan)}</td>
                <td class="td-text pv-wrap-cell" data-label="Thiết bị">${_esc(tk.ten_thiet_bi || "—")}</td>
                <td class="td-text pv-col-staff" data-label="Nhân sự">${staffCell}</td>
                <td class="td-text col-nowrap" data-label="Nơi xử lý">${noiBadge}</td>
                <td class="td-text pv-col-status" data-label="Trạng thái"><span class="status-pill pv-status-pill ${statusPillClass(tk.trang_thai)}">${_esc(tk.trang_thai)}</span></td>
                <td class="td-center mono col-nowrap" data-label="Ngày nhận">${_esc(fmtDDMMYYYY(tk.ngay_nhan))}</td>
                <td class="col-nowrap pv-col-days" data-label="Ngày nằm">
                  <div class="pv-daybar-wrap">
                    <span class="pv-daybar-dot" style="background:${barCol};"></span>
                    <div class="pv-daybar-track">
                      <div class="pv-daybar-fill" style="width:${pctBar}%;background:${barCol};"></div>
                    </div>
                    <strong class="mono" style="color:${barCol};">${_fmtInt(tk.so_ngay)} ngày</strong>
                  </div>
                </td>
                <td class="td-center col-nowrap" data-label="Khung"><span class="status-pill col-nowrap ${khungPillClass(tk.khung_code)}">${_esc(tk.khung)}</span></td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="10" class="td-center" style="padding:22px;color:#64748B;">Không có phiếu Pending nào khớp điều kiện lọc hiện tại.</td></tr>`;

    const showMoreHtml =
      filteredTickets.length > stateObj.showLimit
        ? `<div style="padding:12px 16px;text-align:center;border-top:1px solid #CBD5E1;background:#F8FAFC;">
             <button type="button" class="btn btn-secondary btn-sm" onclick="window.FPlusPendingView.showAllTickets()">
               Hiện toàn bộ ${_fmtInt(filteredTickets.length)} phiếu
             </button>
           </div>`
        : "";

    const localFilterBar = renderLocalFilterBar(
      allTickets,
      opts,
      stateObj.filters,
      cfg
    );

    const asOfHtml = cfg.asOfDate
      ? `<span class="status-pill sp-blue mono">Ngày tính tồn: ${_esc(fmtDDMMYYYY(cfg.asOfDate))}</span> `
      : "";

    return `
      <div class="card" id="pvDetailCard">
        <div class="card-head">
          <div class="card-title" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>Chi tiết từng Phiếu Pending</span>
            ${renderActiveChips(stateObj.filters)}
          </div>
          <div class="card-sub">
            ${asOfHtml}Hiển thị <strong class="mono">${_fmtInt(visibleTickets.length)} / ${_fmtInt(filteredTickets.length)}</strong> phiếu Pending (sắp xếp lâu nhất lên đầu · Ẩn toàn bộ SĐT/Email khách)
          </div>
        </div>
        ${localFilterBar}
        <div class="grid-wrap">
          <table class="bi-grid" data-custom-sort="1">
            <thead>
              <tr class="sub-row">
                <th class="th-center no-sort col-nowrap">STT</th>
                ${renderSortTh("tram", "Trạm", "th-left col-nowrap", stateObj)}
                ${renderSortTh("so_tiep_nhan", "Số tiếp nhận", "th-left col-nowrap", stateObj)}
                ${renderSortTh("ten_thiet_bi", "Tên thiết bị", "th-left", stateObj)}
                ${renderSortTh("nhan_su", "Nhân sự (Test-in)", "th-left pv-col-staff", stateObj)}
                ${renderSortTh("noi_xu_ly", "Nơi xử lý", "th-left col-nowrap", stateObj)}
                ${renderSortTh("trang_thai", "Trạng thái phiếu", "th-left pv-col-status", stateObj)}
                ${renderSortTh("ngay_nhan", "Ngày nhận", "th-center col-nowrap", stateObj)}
                ${renderSortTh("so_ngay", "Số ngày nằm trạm", "pv-col-days", stateObj)}
                ${renderSortTh("khung", "Khung", "th-center col-nowrap", stateObj)}
              </tr>
            </thead>
            <tbody>
              ${ticketRowsHtml}
            </tbody>
          </table>
        </div>
        ${showMoreHtml}
      </div>
    `;
  }

  function withPreservedSearchFocus(renderBodyFn) {
    const activeEl = document.activeElement;
    const wasSearchFocused = activeEl && activeEl.id === "pvSearchInput";
    const selStart = wasSearchFocused ? activeEl.selectionStart : null;
    const selEnd = wasSearchFocused ? activeEl.selectionEnd : null;

    renderBodyFn();

    if (wasSearchFocused) {
      const inp = document.getElementById("pvSearchInput");
      if (inp) {
        inp.focus();
        if (selStart != null && selEnd != null) {
          try {
            inp.setSelectionRange(selStart, selEnd);
          } catch (_e) {}
        }
      }
    }
  }

  function render() {
    const container = P_STATE.container;
    if (!container) return;
    ensureStyles();

    const data = P_STATE.data;
    if (!data) {
      container.innerHTML = `<div class="placeholder-card"><h2>Đang tải dữ liệu Pending...</h2></div>`;
      return;
    }

    const m = data.meta || {};
    const s = data.summary || {};
    const opts = data.filter_options || {};
    const statusCols = m.status_columns || [];
    const stations = data.stations || [];
    const allTickets = data.tickets || [];
    const tickets = filterTicketsClient(allTickets, P_STATE.filters);
    const f = P_STATE.filters;

    withPreservedSearchFocus(() => {
      /* 1. Row 1 — 4 V3 KPI Donut Cards (Full all-stations summary) */
      const kpiRow = renderKpiCards(s, f.khung);

      /* 2. Row 2 — Standalone Full-Width Stacked Chart Card */
      const chartCard = `
        <div class="card">
          <div class="card-head">
            <div class="card-title">Cột chồng 3 Khung Ngày Nằm Trạm</div>
            <div class="card-sub" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-size:12.5px;">
              <span class="lg-dot"><span class="sq" style="background:#1B8C57;"></span>=&lt;5n</span>
              <span class="lg-dot"><span class="sq" style="background:#D97706;"></span>5=&lt;7n</span>
              <span class="lg-dot"><span class="sq" style="background:#C2413A;"></span>&gt;7n</span>
              <span class="status-pill sp-blue mono">Ngày tính tồn: ${_esc(fmtDDMMYYYY(m.as_of_date))}</span>
              <a class="btn-excel" href="/api/export-pending">↓ Xuất Excel Toàn bộ</a>
            </div>
          </div>
          <div class="card-body" style="padding:12px 16px;">
            ${renderStackedChart(stations)}
          </div>
        </div>
      `;

      /* 3. Row 3 — Standalone Full-Width 2-Tier Station Matrix Card */
      const statusSubHeaders = statusCols
        .map(
          (sc, idx) =>
            `<th class="${idx === statusCols.length - 1 ? "gdiv-r" : ""}" title="${_esc(sc.key)}">${_esc(sc.short)}</th>`
        )
        .join("");

      const matrixBodyRows = stations
        .map((r) => {
          const stCells = statusCols
            .map((sc, idx) => {
              const val = (r.status_counts && r.status_counts[sc.key]) || 0;
              const isAct = f.tram === r.tram && f.trang_thai === sc.key;
              const cls = [
                "pv-cell-click",
                idx === statusCols.length - 1 ? "gdiv-r" : "",
                isAct ? "pv-cell-active" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return `<td class="${cls}" data-label="${_esc(sc.short)}" title="Lọc ${_esc(r.tram)} · ${_esc(sc.key)}" onclick="window.FPlusPendingView.toggleCellFilter({tram:${jsStr(r.tram)}, trang_thai:${jsStr(sc.key)}})">${_fmtZeroDash(val)}</td>`;
            })
            .join("");

          const isLe5Act = f.tram === r.tram && f.khung === "LE5";
          const is57Act = f.tram === r.tram && f.khung === "D5_7";
          const isGt7Act = f.tram === r.tram && f.khung === "GT7";
          const gt7CellHtml =
            (r.gt7 || 0) > 0
              ? `<span class="tier-top"><span class="tier-dot" style="background:#C2413A;"></span><span class="mono" style="color:#C2413A;font-weight:800;">${_fmtInt(r.gt7)}</span></span>`
              : `<span class="zero-dash">—</span>`;

          return `
            <tr>
              <td class="td-left gdiv-r pv-cell-click ${f.tram === r.tram && f.trang_thai === "ALL" && f.khung === "ALL" ? "pv-cell-active" : ""}"
                  data-label="Trạm"
                  onclick="window.FPlusPendingView.toggleCellFilter({tram:${jsStr(r.tram)}})">
                ${_esc(r.tram)}${r.is_new_station ? '<span class="new-tag">Mới</span>' : ""}
              </td>
              ${stCells}
              <td class="pv-cell-click ${isLe5Act ? "pv-cell-active" : ""}" data-label="=<5 ngày" onclick="window.FPlusPendingView.toggleCellFilter({tram:${jsStr(r.tram)}, khung:'LE5'})">${_fmtZeroDash(r.le5)}</td>
              <td class="pv-cell-click ${is57Act ? "pv-cell-active" : ""}" data-label="5=<7 ngày" onclick="window.FPlusPendingView.toggleCellFilter({tram:${jsStr(r.tram)}, khung:'D5_7'})">${_fmtZeroDash(r.d5_7)}</td>
              <td class="pv-cell-click gdiv-r ${isGt7Act ? "pv-cell-active" : ""}" data-label=">7 ngày" data-sort-val="${Number(r.gt7 || 0)}" onclick="window.FPlusPendingView.toggleCellFilter({tram:${jsStr(r.tram)}, khung:'GT7'})">${gt7CellHtml}</td>
              <td data-label="Tổng Pending" style="font-weight:800;">${_fmtZeroDash(r.total)}</td>
            </tr>
          `;
        })
        .join("");

      const totalStCells = statusCols
        .map((sc, idx) => {
          const val = (s.status_totals && s.status_totals[sc.key]) || 0;
          return `<td class="${idx === statusCols.length - 1 ? "gdiv-r" : ""}" data-label="${_esc(sc.short)}">${_fmtZeroDash(val)}</td>`;
        })
        .join("");

      const totalGt7Html =
        (s.gt7 || 0) > 0
          ? `<span class="tier-top"><span class="tier-dot" style="background:#C2413A;"></span><span class="mono" style="color:#C2413A;font-weight:800;">${_fmtInt(s.gt7)}</span></span>`
          : `<span class="zero-dash">—</span>`;

      const matrixCard = `
        <div class="card">
          <div class="card-head">
            <div class="card-title">Ma trận Lưới ô 2 tầng — Trạm × Trạng thái phiếu × 3 Khung ngày nằm trạm</div>
            <div class="card-sub">Bấm vào từng ô để lọc chéo nhanh danh sách phiếu bên dưới</div>
          </div>
          <div class="grid-wrap">
            <table class="bi-grid">
              <thead>
                <tr class="grp-row">
                  <th rowspan="2" class="grp-station gdiv-r">TRẠM</th>
                  <th colspan="${statusCols.length}" class="grp-rev gdiv-r">TRẠNG THÁI PHIẾU PENDING</th>
                  <th colspan="3" class="grp-vol gdiv-r">3 KHUNG NGÀY NẰM TRẠM</th>
                  <th rowspan="2" class="grp-rev">TỔNG</th>
                </tr>
                <tr class="sub-row">
                  ${statusSubHeaders}
                  <th>=&lt;5n</th>
                  <th>5=&lt;7n</th>
                  <th class="gdiv-r">&gt;7n</th>
                </tr>
              </thead>
              <tbody>
                ${matrixBodyRows}
                <tr class="total-row">
                  <td class="td-left gdiv-r" data-label="Trạm">Tổng cộng</td>
                  ${totalStCells}
                  <td data-label="=<5 ngày">${_fmtZeroDash(s.le5)}</td>
                  <td data-label="5=<7 ngày">${_fmtZeroDash(s.d5_7)}</td>
                  <td class="gdiv-r" data-label=">7 ngày">${totalGt7Html}</td>
                  <td data-label="Tổng Pending">${_fmtZeroDash(s.total)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      `;

      /* 4. Row 4 — Bảng Chi tiết từng Phiếu Pending */
      const detailCard = renderTicketDetailCard(
        allTickets,
        tickets,
        opts,
        P_STATE,
        { showExport: true }
      );

      container.innerHTML = kpiRow + chartCard + matrixCard + detailCard;

      if (window.FPlusSort && typeof window.FPlusSort.attachDomTables === "function") {
        window.FPlusSort.attachDomTables(container);
      }
    });
  }

  function syncStaffContextFromGlobal() {
    const ctx = getViewContext();
    const incomingTram = ctx.tram && ctx.tram !== "ALL" ? ctx.tram : "ALL";
    const incomingNhanSu =
      ctx.nhan_su && ctx.nhan_su !== "__ALL_STATION__" && ctx.nhan_su !== "ALL"
        ? ctx.nhan_su
        : "ALL";

    if (
      !STAFF_STATE.initialized ||
      STAFF_STATE.ctxTram !== incomingTram ||
      STAFF_STATE.ctxNhanSu !== incomingNhanSu
    ) {
      STAFF_STATE.initialized = true;
      STAFF_STATE.ctxTram = incomingTram;
      STAFF_STATE.ctxNhanSu = incomingNhanSu;
      STAFF_STATE.filters = createEmptyFilters();
      STAFF_STATE.filters.tram = incomingTram;
      STAFF_STATE.filters.nguoi_test_in = incomingNhanSu;
      STAFF_STATE.showLimit = 100;
    }
  }

  function renderStaffView() {
    const container = P_STATE.container;
    if (!container) return;
    ensureStyles();

    const data = P_STATE.data;
    if (!data) {
      container.innerHTML = `<div class="placeholder-card"><h2>Đang tải dữ liệu Pending...</h2></div>`;
      return;
    }

    const m = data.meta || {};
    const opts = data.filter_options || {};
    const allTickets = data.tickets || [];
    const filteredTickets = filterTicketsClient(allTickets, STAFF_STATE.filters);
    const filteredSummary = computeSummaryFromTickets(filteredTickets);

    if (typeof window.updateStaffPendingBadge === "function") {
      window.updateStaffPendingBadge(filteredSummary.total);
    }

    withPreservedSearchFocus(() => {
      const kpiRow = renderKpiCards(filteredSummary, STAFF_STATE.filters.khung);
      const detailCard = renderTicketDetailCard(
        allTickets,
        filteredTickets,
        opts,
        STAFF_STATE,
        { showExport: false, asOfDate: m.as_of_date }
      );

      container.innerHTML = kpiRow + detailCard;
    });
  }

  function renderActiveView() {
    if (isStaffMode()) {
      renderStaffView();
    } else {
      render();
    }
  }

  async function fetchPending() {
    P_STATE.loading = true;
    try {
      const res = await fetch("/api/pending");
      if (!res.ok) throw new Error("Không tải được báo cáo Pending daily.");
      P_STATE.data = await res.json();
      renderActiveView();
    } catch (err) {
      _toast(err.message || "Lỗi tải dữ liệu Pending.", false);
      if (P_STATE.container && !P_STATE.data) {
        P_STATE.container.innerHTML = `<div class="placeholder-card"><h2>Lỗi tải dữ liệu Pending</h2><p>${_esc(err.message)}</p></div>`;
      }
    } finally {
      P_STATE.loading = false;
    }
  }

  async function loadAndRender(containerEl) {
    if (containerEl) P_STATE.container = containerEl;
    if (!P_STATE.container) return;

    if (isStaffMode()) {
      syncStaffContextFromGlobal();
    }

    if (P_STATE.data) {
      renderActiveView();
    } else {
      P_STATE.container.innerHTML = `<div class="placeholder-card"><h2>Đang tải dữ liệu Pending daily...</h2></div>`;
    }

    if (!P_STATE.loading) {
      await fetchPending();
    }
  }

  function setFilter(key, value) {
    const st = getActiveState();
    if (!(key in st.filters)) return;
    st.filters[key] = value == null ? (key === "q" ? "" : "ALL") : value;
    st.showLimit = 100;
    renderActiveView();
  }

  function toggleCellFilter(pairObj) {
    if (!pairObj || typeof pairObj !== "object") return;
    const st = getActiveState();
    const keys = Object.keys(pairObj);
    if (!keys.length) return;
    const allMatch = keys.every((k) => st.filters[k] === pairObj[k]);
    if (allMatch) {
      keys.forEach((k) => {
        st.filters[k] = k === "q" ? "" : "ALL";
      });
    } else {
      keys.forEach((k) => {
        st.filters[k] = pairObj[k];
      });
    }
    st.showLimit = 100;
    renderActiveView();
    if (!isStaffMode()) {
      scrollToDetailCard();
    }
  }

  function resetFilters() {
    const st = getActiveState();
    st.filters = createEmptyFilters();
    st.showLimit = 100;
    renderActiveView();
  }

  function showAllTickets() {
    const st = getActiveState();
    st.showLimit =
      (P_STATE.data && P_STATE.data.tickets ? P_STATE.data.tickets.length : 10000) +
      1;
    renderActiveView();
  }

  function setStaffKhung(k) {
    setFilter("khung", k || "ALL");
  }

  function setStaffStatus(stVal) {
    setFilter("trang_thai", stVal || "ALL");
  }

  function setStaffSearch(q) {
    setFilter("q", q || "");
  }

  function toggleStaffUnassigned() {
    const cur = STAFF_STATE.filters.nguoi_test_in;
    STAFF_STATE.filters.nguoi_test_in =
      cur === "Chưa test-in" ? STAFF_STATE.ctxNhanSu || "ALL" : "Chưa test-in";
    STAFF_STATE.showLimit = 100;
    renderStaffView();
  }

  function showAllStaffTickets() {
    showAllTickets();
  }

  window.FPlusPendingView = {
    loadAndRender,
    setFilter,
    toggleCellFilter,
    resetFilters,
    showAllTickets,
    sortBy,
    setStaffKhung,
    setStaffStatus,
    setStaffSearch,
    toggleStaffUnassigned,
    showAllStaffTickets,
  };
})();
