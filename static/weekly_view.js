/* F.Plus BI — Báo cáo Tuần W52.26 (8 trang chuyên đề chuẩn + Biểu đồ SVG thuần + Tương tác FRT & Nhận xét) */
(function () {
  "use strict";

  const DEFAULT_STATIONS = [
    "F.Plus HCM",
    "F.Plus HNI",
    "F.Plus DAG",
    "F.Plus CTO",
    "F.Plus THA",
    "F.Plus HPG",
    "F.Plus DNI",
    "F.Plus KHA",
  ];

  const FRT_CAUSE_OPTIONS = [
    "",
    "NCC",
    "NVC",
    "Loại trừ",
    "Hãng",
    "Shop",
    "Điều phối",
    "Khách hàng",
    "Khác",
  ];

  const SECTIONS = [
    { id: "sec1_volume", label: "1. Sản lượng nhận" },
    { id: "sec2_returned", label: "2. Phiếu đã trả" },
    { id: "sec3_nsld", label: "3. Năng suất lao động" },
    { id: "sec4_parts_errors", label: "4. Top linh kiện & mã lỗi" },
    { id: "sec5_revenue", label: "5. Doanh thu & lũy kế" },
    { id: "sec6_inventory_recovery", label: "6. Tồn kho thu hồi" },
    { id: "sec7_kks", label: "7. Không sửa & Đồng ý giá" },
    { id: "sec8_summary", label: "8. Vấn đề tồn đọng" },
  ];

  const LEGACY_SECTION_MAP = {
    overview: "sec1_volume",
    volume: "sec1_volume",
    sla: "sec2_returned",
    capacity: "sec2_returned",
    nsld: "sec3_nsld",
    top_parts: "sec4_parts_errors",
    revenue: "sec5_revenue",
    errors_kks: "sec7_kks",
  };

  const W_STATE = {
    section: "sec1_volume",
    week: "latest_complete",
    tram: "ALL",
    nhom_sp: "ALL",
    nhom_dt: "ALL",
    chartStation: {
      vol4w: "ALL",
      rev4w: "ALL",
      accept4w: "ALL",
    },
    slaViewMode: "all", // all | le5 | le7
    slaCompareOpen: false,
    slaBucketTableOpen: false,
    sec1Expanded: {},
    sec1PartnerTableOpen: false,
    sec4ErrMatrixOpen: false,
    sec4PartMatrixOpen: false,
    sec5ErrMatrixOpen: false,
    sec5PartnerWkOpen: false,
    sec5PartnerMoOpen: false,
    nlxlCmpExpanded: {},
    nlxlVendorExpanded: {},
    nsldChartMode: "ktv", // ktv | dp
    frtLedgerOpen: false,
    frtEditorOpen: false,
    frtFilter: "all", // all | late | ontime
    frtSearch: "",
    frtShowAll: false,
    data: null,
    container: null,
    loading: false,
  };

  /* ==================== FORMAT HELPERS ==================== */
  const _esc = (s) =>
    typeof window.esc === "function"
      ? window.esc(s == null ? "" : String(s))
      : String(s == null ? "" : s)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");

  const _isNum = (n) =>
    n !== null && n !== undefined && n !== "" && Number.isFinite(Number(n));
  const _num = (n, fb = 0) => (_isNum(n) ? Number(n) : fb);
  const _txt = (s, fb = "—") => {
    if (s === null || s === undefined) return fb;
    const v = String(s).trim();
    return v === "" ? fb : v;
  };
  const _shortSt = (tram) => {
    const t = _txt(tram, "—");
    if (t === "—") return t;
    return t.replace(/^F\.?Plus\s+/i, "").trim() || t;
  };
  const _fmtInt = (n) => (_isNum(n) ? Math.round(Number(n)).toLocaleString("vi-VN") : "—");
  const _fmtDec = (n, d = 1) =>
    _isNum(n)
      ? Number(n).toLocaleString("vi-VN", {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        })
      : "—";
  const _fmtPct = (n, d = 1) => (_isNum(n) ? _fmtDec(n, d) + "%" : "—");
  const _fmtMoney = (n) => {
    if (!_isNum(n)) return "—";
    const v = Number(n);
    if (Math.abs(v) >= 1e9) return _fmtDec(v / 1e9, 2) + " tỷ";
    if (Math.abs(v) >= 1e6) return _fmtDec(v / 1e6, 1) + " tr";
    if (Math.abs(v) >= 1e3) return _fmtDec(v / 1e3, 0) + " k";
    return _fmtInt(v) + " đ";
  };
  const _fmtMoneyCompact = (n) => {
    if (!_isNum(n)) return "—";
    const v = Number(n);
    if (v === 0) return `<span class="wk-zero">—</span>`;
    if (Math.abs(v) >= 1e9) return _fmtDec(v / 1e9, 2) + " tỷ";
    if (Math.abs(v) >= 1e6) return _fmtDec(v / 1e6, 1) + " tr";
    if (Math.abs(v) >= 1e3) return _fmtDec(v / 1e3, 0) + " k";
    return _fmtInt(v);
  };
  const _fmtVnd = (n) => (_isNum(n) ? _fmtInt(n) + " đ" : "—");
  const _fmtZero = (n) => {
    if (!_isNum(n)) return `<span class="wk-zero">—</span>`;
    const v = Math.round(Number(n));
    return v === 0 ? `<span class="wk-zero">—</span>` : _fmtInt(v);
  };
  const _sem = () => window.FPlusSemantic || null;

  /* Chuẩn 4 mức hành động (Đạt / Gần đạt / Cần tăng tốc / Rủi ro cao) & bảng màu Navy / Xanh tiến độ */
  const WK_COLORS = {
    navy: "#0F2A44",
    progress: "#1677C8",
    pass: "#1B8C57",
    warn: "#D97706",
    risk: "#C2413A",
    track: "#E8EEF4",
    refBar: "#BFD4EA",
    refMuted: "#94ADC7",
  };
  const WK_TIER4 = {
    pass: {
      key: "pass",
      tone: "pos",
      label: "Đạt",
      dot: "#1B8C57",
      txt: "#1B8C57",
      bg: "#ECF7F1",
      border: "#C6E9D6",
      wkPill: "wk-pill-pos",
      wkBadge: "wk-b-green",
      wkPct: "wk-pct-good",
    },
    near: {
      key: "near",
      tone: "near",
      label: "Gần đạt",
      dot: "#1677C8",
      txt: "#1677C8",
      bg: "#EBF4FC",
      border: "#BFDDF5",
      wkPill: "wk-pill-near",
      wkBadge: "wk-b-blue",
      wkPct: "wk-pct-near",
    },
    warn: {
      key: "warn",
      tone: "warn",
      label: "Cần tăng tốc",
      dot: "#D97706",
      txt: "#D97706",
      bg: "#FEF5E7",
      border: "#F9DCAC",
      wkPill: "wk-pill-warn",
      wkBadge: "wk-b-amber",
      wkPct: "wk-pct-warn",
    },
    risk: {
      key: "risk",
      tone: "neg",
      label: "Rủi ro cao",
      dot: "#C2413A",
      txt: "#C2413A",
      bg: "#FDF2F2",
      border: "#F5CECC",
      wkPill: "wk-pill-neg",
      wkBadge: "wk-b-red",
      wkPct: "wk-pct-bad",
    },
    neutral: {
      key: "neutral",
      tone: "neutral",
      label: "—",
      dot: "#94A3B8",
      txt: "#475569",
      bg: "#EEF2F7",
      border: "#CBD5E1",
      wkPill: "wk-pill-neu",
      wkBadge: "wk-b-slate",
      wkPct: "",
    },
  };

  const _planTier = (pct, target = 100) => {
    if (!_isNum(pct)) return WK_TIER4.neutral;
    const v = Number(pct);
    const t = _isNum(target) && Number(target) > 0 ? Number(target) : 100;
    const sem = _sem();
    if (sem && typeof sem.planTier === "function") {
      const st = sem.planTier(v, t);
      if (st && (st.tier || st.label)) {
        const k = String(st.tier || st.tone || "").toLowerCase();
        if (k === "pass" || k === "pos" || k === "achieved") return { ...WK_TIER4.pass, label: st.label || WK_TIER4.pass.label };
        if (k === "near" || k === "progress" || k === "info") return { ...WK_TIER4.near, label: st.label || WK_TIER4.near.label };
        if (k === "warn" || k === "warning" || k === "accelerate") return { ...WK_TIER4.warn, label: st.label || WK_TIER4.warn.label };
        if (k === "risk" || k === "neg" || k === "danger") return { ...WK_TIER4.risk, label: st.label || WK_TIER4.risk.label };
      }
    }
    const ratio = (v / t) * 100;
    if (ratio >= 100) return WK_TIER4.pass;
    if (ratio >= 80) return WK_TIER4.near;
    if (ratio >= 60) return WK_TIER4.warn;
    return WK_TIER4.risk;
  };

  const _fmtDeltaBadge = (pct, suffix = "", invert = false, isPP = false) => {
    if (!_isNum(pct)) {
      return `<span class="wk-pill-neu">—${suffix ? " " + _esc(suffix) : ""}</span>`;
    }
    const v = Number(pct);
    const sem = _sem();
    const t = sem
      ? sem.deltaTone(v, invert ? "lower" : "higher", { flatEps: 0.05 })
      : Math.abs(v) < 0.05
      ? { tone: "neutral", wkPill: "wk-pill-neu" }
      : (invert ? v < 0 : v > 0)
      ? { tone: "pos", wkPill: "wk-pill-pos" }
      : { tone: "neg", wkPill: "wk-pill-neg" };
    const isFlat = t.tone === "neutral";
    const arrow = isFlat ? "" : v > 0 ? "▲ " : "▼ ";
    const sign = isFlat ? "" : v > 0 ? "+" : "";
    const unit = isPP ? " đ%" : "%";
    return `<span class="${t.wkPill}">${arrow}${sign}${_fmtDec(v, 1)}${unit}${suffix ? " " + _esc(suffix) : ""}</span>`;
  };
  const _pillPct = (pct, good = 100, warn = 80, extraTag = "", polarity = "higher") => {
    if (!_isNum(pct)) return `<span class="wk-pill-neu">—</span>`;
    const v = Number(pct);
    if (polarity === "higher" && good === 100) {
      const tr = _planTier(v, 100);
      const tag = extraTag ? ` · ${_esc(extraTag)}` : "";
      return `<span class="${tr.wkPill}"><span class="wk-dot" style="background:${tr.dot};"></span>${_fmtPct(v)}${tag}</span>`;
    }
    const sem = _sem();
    const cls = sem
      ? sem.thresholdTier(v, good, warn, polarity).wkPill
      : (polarity === "lower"
          ? v <= good ? "wk-pill-pos" : v <= warn ? "wk-pill-warn" : "wk-pill-neg"
          : v >= good ? "wk-pill-pos" : v >= warn ? "wk-pill-warn" : "wk-pill-neg");
    const tag = extraTag ? ` · ${_esc(extraTag)}` : "";
    return `<span class="${cls}">${_fmtPct(v)}${tag}</span>`;
  };
  const _cellBarHtml = (pct, good = 100, warn = 80, extraTag = "", polarity = "higher") => {
    if (!_isNum(pct)) return `<span class="wk-zero">—</span>`;
    const v = Number(pct);
    const capped = Math.max(0, Math.min(100, (v / 120) * 100));
    const tr = polarity === "higher" && good === 100
      ? _planTier(v, 100)
      : (polarity === "lower"
          ? (v <= good ? WK_TIER4.pass : v <= warn ? WK_TIER4.warn : WK_TIER4.risk)
          : (v >= good ? WK_TIER4.pass : v >= warn ? WK_TIER4.warn : WK_TIER4.risk));
    const tagText = extraTag || tr.label;
    return `<div class="wk-mini-prog" title="${_fmtPct(v)} · ${_esc(tagText)}">
      <div class="wk-mini-prog-top">
        <span class="wk-dot" style="background:${tr.dot};"></span>
        <span class="wk-mini-prog-val">${_fmtPct(v)}</span>
        <span class="wk-mini-prog-lbl" style="color:${tr.txt};">${_esc(tagText)}</span>
      </div>
      <div class="wk-mini-prog-track"><div class="wk-mini-prog-fill" style="width:${capped.toFixed(1)}%;"></div></div>
    </div>`;
  };
  const _pctCls = (pct, good = 90, warn = 75, polarity = "higher") => {
    if (!_isNum(pct)) return "";
    const v = Number(pct);
    if (polarity === "higher" && good === 100) return _planTier(v, 100).wkPct;
    const sem = _sem();
    if (sem) return sem.thresholdTier(v, good, warn, polarity).wkPct;
    if (polarity === "lower") {
      return v <= good ? "wk-pct-good" : v <= warn ? "wk-pct-warn" : "wk-pct-bad";
    }
    return v >= good ? "wk-pct-good" : v >= warn ? "wk-pct-warn" : "wk-pct-bad";
  };
  const _slaTier = (pct, target) => {
    if (!_isNum(pct)) {
      return { tone: "neutral", bar: "#94A3B8", dot: "#94A3B8", txt: "#475569", label: "—", wkPct: "", wkBadge: "wk-b-slate", wkHm: "wk-hm-empty" };
    }
    const v = Number(pct);
    const t = _num(target, 95);
    if (v >= t) return { tone: "pos", bar: "#1677C8", dot: "#1B8C57", txt: "#1B8C57", label: "Đạt", wkPct: "wk-pct-good", wkBadge: "wk-b-green", wkHm: "wk-hm-good" };
    if (v >= t - 5) return { tone: "warn", bar: "#1677C8", dot: "#D97706", txt: "#D97706", label: "Sát ngưỡng", wkPct: "wk-pct-warn", wkBadge: "wk-b-amber", wkHm: "wk-hm-warn" };
    return { tone: "neg", bar: "#1677C8", dot: "#C2413A", txt: "#C2413A", label: "Dưới chuẩn", wkPct: "wk-pct-bad", wkBadge: "wk-b-red", wkHm: "wk-hm-bad" };
  };
  const _renderSlaDotCell = (val, targetPct, bold = false) => {
    if (!_isNum(val)) return `<span class="wk-zero">—</span>`;
    const tier = _slaTier(val, targetPct);
    const txt = _fmtPct(val);
    return `<span class="wk-sla-cell" title="${_esc(tier.label)} (${txt})"><span class="wk-dot" style="background:${tier.dot};"></span><span style="${bold ? "font-weight:800;" : ""}">${txt}</span></span>`;
  };
  const _toast = (msg, ok = true) => {
    if (typeof window.showToast === "function") window.showToast(msg, ok);
  };

  function getStations(secObj, d) {
    if (secObj && Array.isArray(secObj.stations) && secObj.stations.length) return secObj.stations;
    if (d && d.overview && Array.isArray(d.overview.station_order) && d.overview.station_order.length) {
      return d.overview.station_order;
    }
    return DEFAULT_STATIONS;
  }

  /* ==================== STYLES ==================== */
  function injectStyles() {
    if (document.getElementById("fplus-weekly-w52-styles")) return;
    const style = document.createElement("style");
    style.id = "fplus-weekly-w52-styles";
    style.textContent = `
      .wk-wrap { display: flex; flex-direction: column; gap: 12px; width: 100%; max-width: 100%; box-sizing: border-box; }
      .wk-toolbar {
        background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 10px;
        padding: 10px 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
        box-shadow: 0 1px 2px rgba(15,23,42,0.04); max-width: 100%; box-sizing: border-box;
      }
      .wk-quick-group { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .wk-qbtn {
        border: 1px solid #CBD5E1; background: #F8FAFC; color: #334155;
        font-size: 12px; font-weight: 600; padding: 6px 10px; border-radius: 7px;
        cursor: pointer; transition: all .14s; white-space: nowrap;
      }
      .wk-qbtn:hover { border-color: #1677C8; color: #0F2A44; background: #EAF1F8; }
      .wk-qbtn.active { background: #0F2A44; border-color: #0F2A44; color: #FFFFFF; }
      .wk-select {
        border: 1px solid #CBD5E1; background: #FFFFFF; color: #0F172A;
        font-size: 12px; font-weight: 600; padding: 6px 8px; border-radius: 7px; max-width: 100%;
      }
      .wk-tabs-bar {
        display: flex; flex-wrap: wrap; gap: 5px; background: #FFFFFF;
        border: 1px solid #E2E8F0; border-radius: 10px; padding: 7px 8px;
        box-shadow: 0 1px 2px rgba(15,23,42,0.03);
      }
      .wk-tab-btn {
        border: 1px solid #E2E8F0; background: #F8FAFC; color: #334155;
        font-size: 12px; font-weight: 600; padding: 6px 10px; border-radius: 7px;
        cursor: pointer; transition: all .14s; white-space: nowrap;
      }
      .wk-tab-btn:hover { border-color: #1677C8; color: #0F2A44; background: #EAF1F8; }
      .wk-tab-btn.active { background: #0F2A44; border-color: #0F2A44; color: #FFFFFF; }

      .wk-meta-strip {
        display: flex; flex-wrap: wrap; gap: 10px; align-items: center;
        font-size: 12px; color: #475569; margin-left: auto;
      }
      .wk-pill-info {
        background: #EEF2F7; border: 1px solid #CBD5E1; border-radius: 6px;
        padding: 3px 8px; font-weight: 600; color: #0F2A44; font-size: 11.5px;
      }
      .wk-partial-banner {
        background: #FEF5E7; border: 1px solid #F9DCAC; color: #92400E;
        border-radius: 8px; padding: 8px 12px; font-size: 12.5px; font-weight: 500;
      }

      .wk-kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
      .wk-kpi {
        background: #FFFFFF; border: 1px solid #E2E8F0; border-top: 3px solid #0F2A44;
        border-radius: 10px; padding: 13px 15px; display: flex; flex-direction: column; gap: 5px;
        box-shadow: 0 1px 2px rgba(15,23,42,0.03); min-width: 0;
      }
      .wk-kpi-lbl { font-size: 13px; font-weight: 700; color: #475569; text-transform: uppercase; letter-spacing: .02em; }
      .wk-kpi-val { font-size: clamp(20px, 1.6vw, 25px); font-weight: 800; color: #0F2A44; line-height: 1.2; word-break: break-word; }
      .wk-kpi-sub { font-size: 12.5px; color: #475569; display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }

      .wk-card {
        background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 10px;
        padding: 14px 16px; box-shadow: 0 1px 2px rgba(15,23,42,0.03);
        min-width: 0; max-width: 100%; box-sizing: border-box;
      }
      .wk-card-head {
        display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
        gap: 8px; margin-bottom: 10px;
      }
      .wk-card-title { font-size: 15.5px; font-weight: 800; color: #0F2A44; margin: 0; }
      .wk-card-sub { font-size: 12.5px; color: #64748B; margin: 2px 0 0; }

      .wk-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
      .wk-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
      .wk-sec-divider {
        display: flex; align-items: center; gap: 10px; margin: 6px 0 2px;
        font-size: 14px; font-weight: 800; color: #0F2A44; text-transform: uppercase; letter-spacing: .03em;
      }
      .wk-sec-divider::after { content: ""; flex: 1; height: 1px; background: #CBD5E1; }

      .wk-chip-bar { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
      .wk-chip {
        border: 1px solid #CBD5E1; background: #F8FAFC; color: #334155;
        font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 999px;
        cursor: pointer; white-space: nowrap;
      }
      .wk-chip:hover { border-color: #1677C8; color: #0F2A44; background: #EAF1F8; }
      .wk-chip.active { background: #1677C8; border-color: #1677C8; color: #FFFFFF; }

      /* Zone headers đồng bộ tông Navy / Xanh tiến độ thanh lịch */
      .wk-wrap .wk-zone-box { border-color: #D7E2EE; }
      .wk-wrap .wk-zone-box > .wk-zone-head {
        background: #EAF1F8; border-bottom: 1px solid #D3E0EE;
      }
      .wk-wrap .wk-zone-box > .wk-zone-head .wk-zone-title { color: #0F2A44; }
      .wk-wrap .wk-zone-a,
      .wk-wrap .wk-zone-b,
      .wk-wrap .wk-zone-c,
      .wk-wrap .wk-zone-emerald,
      .wk-wrap .wk-zone-amber,
      .wk-wrap .wk-zone-rose { border-top: 3px solid #0F2A44; }

      .wk-table-wrap { width: 100%; max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
      .wk-tbl {
        width: 100%; border-collapse: collapse; font-size: clamp(12px, 0.9vw, 13.5px); color: #0F172A;
      }
      .wk-tbl th, .wk-tbl td {
        padding: 7px 6px; border-bottom: 1px solid #E2E8F0; text-align: left;
        vertical-align: middle;
      }
      .wk-wrap .wk-tbl thead th {
        background: #EAF1F8; color: #0F2A44; font-weight: 700; font-size: 12px;
        white-space: nowrap; border-bottom: 1px solid #C5D6E8;
      }
      .wk-wrap .wk-tbl thead th.wk-th-cur { background: #DCE8F5; color: #0F2A44; }
      .wk-wrap .wk-tbl thead th.wk-th-prev { background: #EEF2F7; color: #334155; }
      .wk-tbl th.num, .wk-tbl td.num { text-align: center; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .wk-tbl th.ctr, .wk-tbl td.ctr { text-align: center; }
      .wk-tbl tbody tr:hover { background: #F8FAFC; }
      .wk-wrap .wk-tbl tr.wk-row-total td,
      .wk-wrap .wk-zone-box .wk-tbl tr.wk-row-total td {
        background: #E2ECF6; color: #0F2A44; font-weight: 700;
        border-top: 1.5px solid #94ADC7; border-bottom: 1.5px solid #94ADC7;
      }
      .wk-wrap .wk-tbl tr.wk-row-sub td { background: #F8FAFC; font-weight: 700; color: #0F2A44; }
      .wk-wrap .wk-tbl tr.wk-row-parent td,
      .wk-wrap .wk-zone-box .wk-tbl tr.wk-row-parent td { background: #EAF1F8; font-weight: 700; color: #0F2A44; }
      .wk-tbl tr.wk-row-child td:first-child { padding-left: 18px; color: #334155; }
      .wk-wrap .wk-tbl tr.wk-row-target td { background: #EEF2F7; font-weight: 700; color: #0F2A44; }
      .wk-tbl tr.wk-row-pct td { background: #F8FAFC; font-size: 12px; color: #475569; }
      .wk-tbl.wk-dense th, .wk-tbl.wk-dense td { padding: 5px 4px; font-size: clamp(11px, 0.82vw, 12.5px); }

      /* Ma trận SLA: nền trắng sạch + chấm màu tín hiệu (bỏ tô nền hồng/vàng/xanh bệt cả ô) */
      .wk-wrap .wk-tbl td.wk-hm-good,
      .wk-wrap .wk-tbl td.wk-hm-warn,
      .wk-wrap .wk-tbl td.wk-hm-bad,
      .wk-wrap .wk-tbl td.wk-hm-empty {
        background: #FFFFFF !important;
        font-weight: 600;
      }
      .wk-wrap .wk-tbl tr.wk-row-total td.wk-hm-good,
      .wk-wrap .wk-tbl tr.wk-row-total td.wk-hm-warn,
      .wk-wrap .wk-tbl tr.wk-row-total td.wk-hm-bad,
      .wk-wrap .wk-tbl tr.wk-row-total td.wk-hm-empty {
        background: #E2ECF6 !important;
      }
      .wk-wrap .wk-tbl td.wk-hm-good { color: #0F2A44 !important; }
      .wk-wrap .wk-tbl td.wk-hm-warn { color: #0F2A44 !important; }
      .wk-wrap .wk-tbl td.wk-hm-bad  { color: #C2413A !important; font-weight: 700; }
      .wk-wrap .wk-tbl td.wk-hm-empty { color: #94A3B8 !important; }
      .wk-sla-cell {
        display: inline-flex; align-items: center; justify-content: center; gap: 5px;
        font-variant-numeric: tabular-nums; white-space: nowrap;
      }
      .wk-dot {
        display: inline-block; width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0;
      }

      /* Ô thanh tiến độ mini trong bảng (track #E8EEF4 + fill #1677C8 + chấm 4 mức) */
      .wk-mini-prog {
        display: inline-flex; flex-direction: column; gap: 3px;
        min-width: 108px; max-width: 150px; vertical-align: middle; text-align: left;
      }
      .wk-mini-prog-top {
        display: flex; align-items: center; gap: 4px; font-size: 11.5px; line-height: 1.15; white-space: nowrap;
      }
      .wk-mini-prog-val { font-weight: 700; color: #0F2A44; font-variant-numeric: tabular-nums; }
      .wk-mini-prog-lbl { font-size: 10.5px; font-weight: 600; margin-left: auto; }
      .wk-mini-prog-track {
        width: 100%; height: 5px; background: #E8EEF4; border-radius: 999px; overflow: hidden;
      }
      .wk-mini-prog-fill {
        height: 100%; background: #1677C8; border-radius: 999px;
      }

      .wk-wrap .wk-subcard-title { font-size: 14px; font-weight: 800; color: #0F2A44; }
      .wk-wrap .wk-subcard-sub { font-size: 12px; }
      .wk-wrap .wk-legend-row { font-size: 12.5px; gap: 10px 16px; }
      .wk-wrap .wk-legend-sq { width: 11px; height: 11px; }
      .wk-wrap .wk-pie-layout { grid-template-columns: 256px minmax(0, 1fr); }
      .wk-wrap .wk-pie-leg-item { font-size: 12.5px; padding: 7px 10px; }
      .wk-wrap .wk-donut-item { font-size: 12.5px; padding: 6px 9px; }
      .wk-wrap .wk-prog-head { font-size: 13px; }
      .wk-wrap .wk-prog-track {
        height: 12px; background: #E8EEF4; border-radius: 999px; position: relative; overflow: visible;
      }
      .wk-wrap .wk-prog-fill {
        height: 100%; background: #1677C8; border-radius: 999px;
      }
      .wk-prog-target-tick {
        position: absolute; top: -3px; bottom: -3px; width: 2px; background: #0F2A44; opacity: .75;
      }
      .wk-wrap .wk-prog-sub { font-size: 12px; }
      .wk-wrap .wk-ytd-track { background: #E8EEF4; }
      .wk-wrap .wk-ytd-marker { background: #0F2A44; }
      .wk-wrap .wk-ytd-marker-lbl { font-size: 11.5px; color: #0F2A44; }
      .wk-wrap .wk-ytd-ticks { font-size: 11px; }
      .wk-wrap .wk-ytd-foot { font-size: 12.5px; }

      /* Huy hiệu 4 mức & biến động chuẩn dịu mắt */
      .wk-wrap .wk-pill-pos,
      .wk-wrap .wk-pill-near,
      .wk-wrap .wk-pill-warn,
      .wk-wrap .wk-pill-neg,
      .wk-wrap .wk-pill-neu {
        display: inline-flex; align-items: center; gap: 4px;
        padding: 2px 8px; border-radius: 999px; font-size: 11.5px; font-weight: 700;
        white-space: nowrap; font-variant-numeric: tabular-nums;
      }
      .wk-wrap .wk-pill-pos  { background: #ECF7F1; color: #1B8C57; border: 1px solid #C6E9D6; }
      .wk-wrap .wk-pill-near { background: #EBF4FC; color: #1677C8; border: 1px solid #BFDDF5; }
      .wk-wrap .wk-pill-warn { background: #FEF5E7; color: #D97706; border: 1px solid #F9DCAC; }
      .wk-wrap .wk-pill-neg  { background: #FDF2F2; color: #C2413A; border: 1px solid #F5CECC; }
      .wk-wrap .wk-pill-neu  { background: #EEF2F7; color: #475569; border: 1px solid #CBD5E1; }

      .wk-zero { color: #94A3B8; }
      .wk-badge {
        display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px; border-radius: 999px;
        font-size: 11.5px; font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums;
      }
      .wk-b-green { background: #ECF7F1; color: #1B8C57; border: 1px solid #C6E9D6; }
      .wk-b-blue  { background: #EBF4FC; color: #1677C8; border: 1px solid #BFDDF5; }
      .wk-b-amber { background: #FEF5E7; color: #D97706; border: 1px solid #F9DCAC; }
      .wk-b-red   { background: #FDF2F2; color: #C2413A; border: 1px solid #F5CECC; }
      .wk-b-slate { background: #EEF2F7; color: #475569; border: 1px solid #CBD5E1; }
      .wk-pct-good { color: #1B8C57; font-weight: 700; }
      .wk-pct-near { color: #1677C8; font-weight: 700; }
      .wk-pct-warn { color: #D97706; font-weight: 700; }
      .wk-pct-bad  { color: #C2413A; font-weight: 700; }

      .wk-btn {
        border: 1px solid #CBD5E1; background: #FFFFFF; color: #0F2A44;
        font-size: 12px; font-weight: 600; padding: 6px 11px; border-radius: 7px;
        cursor: pointer; display: inline-flex; align-items: center; gap: 5px;
      }
      .wk-btn:hover { background: #EAF1F8; border-color: #94ADC7; }
      .wk-btn-primary { background: #0F2A44; border-color: #0F2A44; color: #FFFFFF; }
      .wk-btn-primary:hover { background: #163A5E; border-color: #163A5E; }
      .wk-btn-sm { padding: 4px 8px; font-size: 11px; }

      .wk-input, .wk-textarea {
        border: 1px solid #CBD5E1; border-radius: 6px; padding: 5px 8px;
        font-size: 12px; color: #0F172A; background: #FFFFFF; font-family: inherit;
        box-sizing: border-box;
      }
      .wk-textarea { width: 100%; resize: vertical; line-height: 1.5; }
      .wk-svg-box { width: 100%; overflow: hidden; }
      .wk-svg-box svg { display: block; width: 100%; height: auto; }
      .wk-note-line { font-size: 12.5px; color: #64748B; margin-top: 6px; }
      .wk-summary-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 5px; }
      .wk-summary-list li {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        padding: 5px 8px; border-radius: 6px; background: #F8FAFC; border: 1px solid #E2E8F0;
        font-size: 12px;
      }

      @media (max-width: 1024px) {
        .wk-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .wk-grid-3 { grid-template-columns: 1fr; }
      }
      @media (max-width: 820px) {
        .wk-grid-2 { grid-template-columns: 1fr; }
        .wk-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .wk-meta-strip { margin-left: 0; width: 100%; }
      }
      @media (max-width: 480px) {
        .wk-kpi-grid { grid-template-columns: 1fr; }
        .wk-tab-btn { font-size: 11px; padding: 5px 8px; }
      }
    `;
    document.head.appendChild(style);
  }

  /* ==================== SVG CHARTS ==================== */
  function renderSparkline(vals, color = "#1677C8") {
    const arr = (vals || []).map((v) => (_isNum(v) ? Number(v) : 0));
    if (arr.length < 2) return `<span class="wk-zero">—</span>`;
    const w = 68, h = 22, pad = 3;
    const min = Math.min(...arr), max = Math.max(...arr);
    const span = max - min || 1;
    const pts = arr.map((v, i) => {
      const x = pad + (i * (w - pad * 2)) / (arr.length - 1);
      const y = h - pad - ((v - min) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const last = pts[pts.length - 1].split(",");
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="vertical-align:middle;">
      <polyline fill="none" stroke="${color}" stroke-width="1.8" points="${pts.join(" ")}" />
      <circle cx="${last[0]}" cy="${last[1]}" r="2.4" fill="${color}" />
    </svg>`;
  }

  function renderPairedBarLine4wChart(points, opts = {}) {
    // Strictly 4 weeks: [{ label, leftVal, rightVal, delta, lineVal }]
    const pts = (points || []).slice(-4);
    if (!pts.length) return `<div class="wk-note-line">Chưa có dữ liệu 4 tuần.</div>`;

    const W = 740, H = 310;
    const padL = 64, padR = 74;
    const lineTop = 32, lineBot = 84;
    const barTop = 116, barBot = 268;
    const plotW = W - padL - padR;
    const barPlotH = barBot - barTop;

    const leftColor = opts.leftColor || "#BFD4EA";
    const rightColor = opts.rightColor || "#1677C8";
    const lineColor = opts.lineColor || "#0F2A44";
    const leftLabel = opts.leftLabel || "Tuần liền trước";
    const rightLabel = opts.rightLabel || "Tuần này";
    const lineLabel = opts.lineLabel || "% Tăng / Giảm";
    const fmtVal = opts.fmtVal || ((v) => _fmtInt(v));
    const isPP = !!opts.isPP;
    const invertDelta = !!opts.invertDelta;
    const targets = Array.isArray(opts.targets) ? opts.targets : [];

    // Bar Y scale
    const allBarVals = [];
    pts.forEach((p) => {
      if (_isNum(p.leftVal)) allBarVals.push(Number(p.leftVal));
      if (_isNum(p.rightVal)) allBarVals.push(Number(p.rightVal));
    });
    targets.forEach((t) => { if (_isNum(t.value)) allBarVals.push(Number(t.value)); });
    let yMin = opts.yMin != null ? Number(opts.yMin) : 0;
    let yMax = opts.yMax != null ? Number(opts.yMax) : Math.max(...allBarVals, 1) * 1.16;
    if (yMax <= yMin) yMax = yMin + 10;

    const yBar = (v) => barBot - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin || 1)) * barPlotH;

    // Upper line Y scale (for delta or lineVal)
    const lineVals = pts.map((p) => (_isNum(p.lineVal) ? Number(p.lineVal) : _isNum(p.delta) ? Number(p.delta) : null));
    const validLineVals = lineVals.filter((v) => v !== null);
    let lMin = validLineVals.length ? Math.min(...validLineVals, 0) : -5;
    let lMax = validLineVals.length ? Math.max(...validLineVals, 0) : 5;
    if (lMax === lMin) { lMin -= 5; lMax += 5; }
    const lPad = (lMax - lMin) * 0.2;
    lMin -= lPad; lMax += lPad;
    const yLine = (v) => lineBot - ((v - lMin) / (lMax - lMin || 1)) * (lineBot - lineTop);

    // Subtle separator band between upper trend line & paired bars
    let grid = `<rect x="${padL}" y="${lineTop - 16}" width="${plotW}" height="${lineBot - lineTop + 26}" rx="6" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="0.8" />`;
    if (lMin < 0 && lMax > 0 && opts.showZeroLine !== false) {
      const y0 = yLine(0);
      grid += `<line x1="${padL + 6}" y1="${y0.toFixed(1)}" x2="${W - padR - 6}" y2="${y0.toFixed(1)}" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="3 3" />`;
    }

    // Bar plot horizontal grid
    for (let g = 0; g <= 3; g++) {
      const gv = yMin + ((yMax - yMin) * g) / 3;
      const gy = yBar(gv);
      grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#E2E8F0" stroke-dasharray="3 3" />`;
      grid += `<text x="${padL - 8}" y="${(gy + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#64748B">${_esc(fmtVal(gv))}</text>`;
    }
    grid += `<line x1="${padL}" y1="${barBot}" x2="${W - padR}" y2="${barBot}" stroke="#94A3B8" stroke-width="1.2" />`;

    // Target dashed lines (e.g. 90% & 97%)
    let targetSvg = "";
    targets.forEach((t) => {
      const ty = yBar(Number(t.value));
      const tCol = t.color || "#0F2A44";
      targetSvg += `<line x1="${padL}" y1="${ty.toFixed(1)}" x2="${W - padR}" y2="${ty.toFixed(1)}" stroke="${tCol}" stroke-width="1.4" stroke-dasharray="5 3" />`;
      targetSvg += `<text x="${W - padR + 5}" y="${(ty + 4).toFixed(1)}" font-size="11.5" font-weight="800" fill="${tCol}">${_esc(t.label)}</text>`;
    });

    const slotW = plotW / pts.length;
    const barW = Math.min(44, slotW * 0.30);
    const barGap = 7;

    let barsSvg = "";
    const lineCoords = [];

    pts.forEach((p, idx) => {
      const cx = padL + slotW * idx + slotW / 2;
      const lv = _num(p.leftVal, 0);
      const rv = _num(p.rightVal, 0);

      // Left bar
      const lx = cx - barW - barGap / 2;
      const ly = yBar(lv);
      const lh = Math.max(2, barBot - ly);
      barsSvg += `<rect x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" width="${barW.toFixed(1)}" height="${lh.toFixed(1)}" rx="4" fill="${leftColor}">
        <title>${_esc(p.label)} · ${_esc(leftLabel)}: ${_esc(fmtVal(lv))}</title>
      </rect>`;
      barsSvg += `<text x="${(lx + barW / 2).toFixed(1)}" y="${(ly - 6).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="#475569">${_esc(fmtVal(lv))}</text>`;

      // Right bar
      const rx = cx + barGap / 2;
      const ry = yBar(rv);
      const rh = Math.max(2, barBot - ry);
      barsSvg += `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${barW.toFixed(1)}" height="${rh.toFixed(1)}" rx="4" fill="${rightColor}">
        <title>${_esc(p.label)} · ${_esc(rightLabel)}: ${_esc(fmtVal(rv))}</title>
      </rect>`;
      barsSvg += `<text x="${(rx + barW / 2).toFixed(1)}" y="${(ry - 6).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#0F172A">${_esc(fmtVal(rv))}</text>`;

      // X-axis week label
      barsSvg += `<text x="${cx.toFixed(1)}" y="${barBot + 22}" text-anchor="middle" font-size="13" font-weight="800" fill="#1E293B">${_esc(p.label)}</text>`;

      // Upper trend line node
      const lvLine = lineVals[idx];
      if (lvLine !== null) {
        lineCoords.push({ cx, y: yLine(lvLine), delta: p.delta, val: lvLine, label: p.label });
      }
    });

    // Draw upper polyline + badges
    let lineSvg = "";
    if (lineCoords.length >= 2) {
      const poly = lineCoords.map((c) => `${c.cx.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
      lineSvg += `<polyline fill="none" stroke="${lineColor}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" points="${poly}" />`;
    }
    lineCoords.forEach((c) => {
      lineSvg += `<circle cx="${c.cx.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#FFFFFF" stroke="${lineColor}" stroke-width="2.5" />`;
      if (_isNum(c.delta)) {
        const dv = Number(c.delta);
        const sem = _sem();
        const dt = sem
          ? sem.deltaTone(dv, invertDelta ? "lower" : "higher", { flatEps: 0.05 })
          : Math.abs(dv) < 0.05
          ? { tone: "neutral" }
          : (invertDelta ? dv < 0 : dv > 0)
          ? { tone: "pos" }
          : { tone: "neg" };
        const isFlat = dt.tone === "neutral";
        const bgCol = isFlat ? "#EEF2F7" : dt.tone === "pos" ? "#ECF7F1" : "#FDF2F2";
        const bdCol = isFlat ? "#CBD5E1" : dt.tone === "pos" ? "#C6E9D6" : "#F5CECC";
        const txCol = isFlat ? "#475569" : dt.tone === "pos" ? "#1B8C57" : "#C2413A";
        const sign = isFlat ? "" : dv > 0 ? "+" : "";
        const arrow = isFlat ? "" : dv > 0 ? " ▲" : " ▼";
        const unit = isPP ? " đ%" : "%";
        const txt = `${sign}${_fmtDec(dv, 1)}${unit}${arrow}`;
        const pillW = Math.max(66, txt.length * 7.6 + 14);
        const pillH = 21;
        const py = Math.max(4, c.y - 28);
        lineSvg += `<rect x="${(c.cx - pillW / 2).toFixed(1)}" y="${py.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH}" rx="10.5" fill="${bgCol}" stroke="${bdCol}" stroke-width="1" />`;
        lineSvg += `<text x="${c.cx.toFixed(1)}" y="${(py + 14.5).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${txCol}">${_esc(txt)}</text>`;
      }
    });

    const targetLegends = targets.map((t) =>
      `<span class="wk-legend-item"><span style="display:inline-block;width:15px;border-top:2px dashed ${t.color || "#0F2A44"};"></span>${_esc(t.label)}</span>`
    ).join("");

    return `
      <div class="wk-svg-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block;">
        ${grid}${barsSvg}${targetSvg}${lineSvg}
      </svg></div>
      <div class="wk-legend-row" style="margin-top:6px;">
        <span class="wk-legend-item"><span class="wk-legend-sq" style="background:${leftColor};"></span>${_esc(leftLabel)}</span>
        <span class="wk-legend-item"><span class="wk-legend-sq" style="background:${rightColor};"></span>${_esc(rightLabel)}</span>
        <span class="wk-legend-item"><span style="display:inline-block;width:16px;border-top:2.5px solid ${lineColor};"></span>${_esc(lineLabel)}</span>
        ${targetLegends}
      </div>
    `;
  }

  function renderMultiSlicePieChart(rows, opts = {}) {
    const raw = (Array.isArray(rows) ? rows : []).filter((r) => _num(r.total, 0) > 0);
    if (!raw.length) return `<div class="wk-note-line">Chưa có dữ liệu nhóm mã lỗi.</div>`;

    const palette = [
      "#2563EB", "#0D9488", "#F59E0B", "#EF4444", "#8B5CF6",
      "#EC4899", "#10B981", "#F97316", "#06B6D4", "#6366F1",
    ];
    const totalSum = _isNum(opts.total) && Number(opts.total) > 0
      ? Number(opts.total)
      : raw.reduce((a, b) => a + _num(b.total, 0), 0);

    const major = [];
    let otherSum = 0;
    let otherCount = 0;
    raw.forEach((r) => {
      const cnt = _num(r.total, 0);
      const pct = _isNum(r.share_pct) ? Number(r.share_pct) : (totalSum > 0 ? (cnt / totalSum) * 100 : 0);
      if (major.length < 9 && pct >= 3.0) {
        major.push({ name: r.error_group || r.label || "Khác", total: cnt, pct });
      } else {
        otherSum += cnt;
        otherCount += 1;
      }
    });
    const slices = major.map((m, idx) => ({ ...m, color: palette[idx % palette.length] }));
    if (otherSum > 0) {
      slices.push({
        name: `Nhóm lỗi nhỏ khác (${otherCount} nhóm)`,
        total: otherSum,
        pct: totalSum > 0 ? (otherSum / totalSum) * 100 : 0,
        color: "#94A3B8",
      });
    }

    const size = 250, cx = 125, cy = 125, R = 112, rIn = 52;
    const toXY = (rad, radius) => [cx + radius * Math.cos(rad), cy + radius * Math.sin(rad)];

    let startAngle = -Math.PI / 2;
    let paths = "";
    let labels = "";

    slices.forEach((sl) => {
      const frac = Math.max(0, Math.min(1, sl.pct / 100));
      if (frac <= 0) return;
      const sweep = frac >= 0.9999 ? Math.PI * 1.9998 : frac * Math.PI * 2;
      const endAngle = startAngle + sweep;
      const large = sweep > Math.PI ? 1 : 0;

      const [x1, y1] = toXY(startAngle, R);
      const [x2, y2] = toXY(endAngle, R);
      const [ix2, iy2] = toXY(endAngle, rIn);
      const [ix1, iy1] = toXY(startAngle, rIn);

      const dPath = `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L ${ix2.toFixed(2)} ${iy2.toFixed(2)} A ${rIn} ${rIn} 0 ${large} 0 ${ix1.toFixed(2)} ${iy1.toFixed(2)} Z`;
      paths += `<path d="${dPath}" fill="${sl.color}" stroke="#FFFFFF" stroke-width="1.5">
        <title>${_esc(sl.name)}: ${_fmtInt(sl.total)} máy (${_fmtDec(sl.pct, 1)}%)</title>
      </path>`;

      if (sl.pct >= 5.5) {
        const mid = startAngle + sweep / 2;
        const [lx, ly] = toXY(mid, (R + rIn) / 2);
        labels += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="#FFFFFF" style="pointer-events:none;">${_fmtDec(sl.pct, 1)}%</text>`;
      }
      startAngle = endAngle;
    });

    const legendHtml = slices.map((sl) => `
      <div class="wk-pie-leg-item">
        <span class="wk-donut-dot" style="background:${sl.color};"></span>
        <span class="wk-pie-leg-name" title="${_esc(sl.name)}">${_esc(sl.name)}</span>
        <span class="wk-pie-leg-val">${_fmtInt(sl.total)} (${_fmtDec(sl.pct, 1)}%)</span>
      </div>
    `).join("");

    return `
      <div class="wk-pie-layout">
        <div class="wk-pie-svg-col">
          <svg viewBox="0 0 ${size} ${size}" style="width:100%; max-width:${size}px; height:auto; display:block;">
            ${paths}
            ${labels}
            <circle cx="${cx}" cy="${cy}" r="${rIn - 1}" fill="#FFFFFF" />
            <text x="${cx}" y="${cy - 3}" text-anchor="middle" font-size="19" font-weight="800" fill="#0F172A">${_fmtInt(totalSum)} máy</text>
            <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="12" font-weight="600" fill="#64748B">${raw.length} nhóm lỗi</text>
          </svg>
        </div>
        <div class="wk-pie-legend-grid">${legendHtml}</div>
      </div>
    `;
  }

  function renderServiceTypeStackedBar(partnerMatrix, opts = {}) {
    const list = Array.isArray(partnerMatrix) ? partnerMatrix : [];
    if (!list.length) return `<div class="wk-note-line">Chưa có dữ liệu loại hình dịch vụ.</div>`;

    const fmtVal = opts.fmtVal || ((v) => _fmtInt(v));
    const unit = opts.unit || "máy";
    const palette = ["#2563EB", "#0D9488", "#F59E0B", "#8B5CF6", "#EC4899", "#10B981", "#EF4444", "#64748B"];

    // Aggregate by partner group (each row = 1 partner or 100% total bar)
    const aggMap = {};
    let grandTot = 0;
    list.forEach((grp) => {
      (grp.children || []).forEach((ch) => {
        const k = ch.label || "Khác";
        const v = _num(ch.total, 0);
        if (v > 0) {
          aggMap[k] = (aggMap[k] || 0) + v;
          grandTot += v;
        }
      });
    });
    const segs = Object.keys(aggMap)
      .map((k) => ({ label: k, value: aggMap[k], pct: grandTot > 0 ? (aggMap[k] / grandTot) * 100 : 0 }))
      .sort((a, b) => b.value - a.value);

    if (!segs.length || grandTot <= 0) return `<div class="wk-note-line">Chưa có dữ liệu loại hình dịch vụ.</div>`;

    const W = 760, H = 50, padX = 4, barH = 34;
    const barW = W - padX * 2;
    let curX = padX;
    let rects = "";
    segs.forEach((sg, idx) => {
      const w = (sg.pct / 100) * barW;
      const col = palette[idx % palette.length];
      sg.color = col;
      rects += `<rect x="${curX.toFixed(1)}" y="8" width="${Math.max(2, w).toFixed(1)}" height="${barH}" rx="3" fill="${col}">
        <title>${_esc(sg.label)}: ${_esc(fmtVal(sg.value))} ${unit} (${_fmtDec(sg.pct, 1)}%)</title>
      </rect>`;
      if (sg.pct >= 7.5) {
        rects += `<text x="${(curX + w / 2).toFixed(1)}" y="29.5" text-anchor="middle" font-size="12.5" font-weight="800" fill="#FFFFFF">${_fmtDec(sg.pct, 1)}%</text>`;
      }
      curX += w;
    });

    const legend = segs.map((sg) => `
      <span class="wk-legend-item">
        <span class="wk-legend-sq" style="background:${sg.color};"></span>
        <span>${_esc(sg.label)}: <strong>${_esc(fmtVal(sg.value))}</strong> (${_fmtDec(sg.pct, 1)}%)</span>
      </span>
    `).join("");

    return `
      <div class="wk-svg-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block;">${rects}</svg></div>
      <div class="wk-legend-row" style="margin-top:6px;">${legend}</div>
    `;
  }

  function renderProgressBarList(items, opts = {}) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return `<div class="wk-note-line">Chưa có dữ liệu tiến độ.</div>`;
    const target = opts.target != null ? Number(opts.target) : 100;
    const capMax = opts.capMax != null ? Number(opts.capMax) : 120;
    const targetPos = Math.max(0, Math.min(100, (target / capMax) * 100));

    return `<div class="wk-prog-list">${list.map((it) => {
      const pct = _num(it.pct, 0);
      const fillPct = Math.max(0, Math.min(100, (pct / capMax) * 100));
      const tr = _planTier(pct, target);
      const pill = `<span class="${tr.wkPill}"><span class="wk-dot" style="background:${tr.dot};"></span>${_fmtPct(pct)} · ${_esc(tr.label)}</span>`;
      return `
        <div class="wk-prog-item">
          <div class="wk-prog-head">
            <strong style="color:#0F2A44;">${_esc(it.label)}</strong>
            ${pill}
          </div>
          <div class="wk-prog-track" title="${_fmtPct(pct)} (trần hiển thị ${capMax}%)">
            <div class="wk-prog-fill" style="width:${fillPct.toFixed(1)}%;background:#1677C8;"></div>
            <div class="wk-prog-target-tick" style="left:${targetPos.toFixed(1)}%;" title="Mục tiêu ${target}%"></div>
          </div>
          <div class="wk-prog-sub">
            <span>${it.leftSub || ""}</span>
            <span>${it.rightSub || ""}</span>
          </div>
        </div>
      `;
    }).join("")}</div>`;
  }

  function renderLine4wChart(points, opts = {}) {
    // Strictly 4 points: [{ label, value, delta }]
    const pts = (points || []).slice(-4);
    if (!pts.length) return `<div class="wk-note-line">Chưa có dữ liệu 4 tuần.</div>`;
    const W = 720, H = 232, padL = 62, padR = 40, padT = 44, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const vals = pts.map((p) => _num(p.value, 0));
    let minV = opts.minZero ? 0 : Math.min(...vals);
    let maxV = Math.max(...vals);
    if (opts.yMin != null) minV = Math.min(minV, opts.yMin);
    if (opts.yMax != null) maxV = Math.max(maxV, opts.yMax);
    if (maxV === minV) {
      maxV = minV + 10;
    } else {
      const margin = (maxV - minV) * 0.18;
      if (!opts.minZero && opts.yMin == null) minV = Math.max(0, minV - margin);
      maxV = maxV + margin;
    }
    const fmtVal = opts.fmtVal || ((v) => _fmtInt(v));
    const fmtDelta = opts.fmtDelta || ((d) => (_isNum(d) ? `${d > 0 ? "+" : ""}${_fmtDec(d, 1)}%` : ""));
    const color = opts.color || "#2563EB";
    const xOf = (i) => (pts.length === 1 ? padL + plotW / 2 : padL + (i * plotW) / (pts.length - 1));
    const yOf = (v) => padT + plotH - ((v - minV) / (maxV - minV || 1)) * plotH;

    let grid = "";
    for (let g = 0; g <= 3; g++) {
      const gv = minV + ((maxV - minV) * g) / 3;
      const gy = yOf(gv);
      grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#E2E8F0" stroke-dasharray="3 3" />`;
      grid += `<text x="${padL - 8}" y="${(gy + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#64748B">${_esc(fmtVal(gv))}</text>`;
    }

    const coords = pts.map((p, i) => ({
      x: xOf(i),
      y: yOf(_num(p.value, 0)),
      p,
    }));
    const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    const area = `${padL},${padT + plotH} ${poly} ${coords[coords.length - 1].x.toFixed(1)},${padT + plotH}`;

    let nodes = "";
    coords.forEach((c) => {
      const dTxt = fmtDelta(c.p.delta);
      const dColor = !_isNum(c.p.delta) ? "#64748B" : Number(c.p.delta) >= 0 ? "#15803D" : "#DC2626";
      nodes += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" fill="#FFFFFF" stroke="${color}" stroke-width="2.5" />`;
      nodes += `<text x="${c.x.toFixed(1)}" y="${(c.y - 14).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#0F172A">${_esc(fmtVal(c.p.value))}</text>`;
      if (dTxt) {
        nodes += `<text x="${c.x.toFixed(1)}" y="${(c.y - 29).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${dColor}">${_esc(dTxt)}</text>`;
      }
      nodes += `<text x="${c.x.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#334155">${_esc(c.p.label)}</text>`;
    });

    return `<div class="wk-svg-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block;">
      <defs>
        <linearGradient id="wkGrad_${color.replace("#", "")}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="${color}" stop-opacity="0.01"/>
        </linearGradient>
      </defs>
      ${grid}
      <polygon points="${area}" fill="url(#wkGrad_${color.replace("#", "")})" />
      <polyline fill="none" stroke="${color}" stroke-width="2.6" points="${poly}" />
      ${nodes}
    </svg></div>`;
  }

  function renderDualSla4wChart(trend4w, target5, target7) {
    const pts = (trend4w || []).slice(-4);
    if (!pts.length) return `<div class="wk-note-line">Chưa có dữ liệu 4 tuần.</div>`;
    const W = 760, H = 260, padL = 52, padR = 104, padT = 38, padB = 42;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const minV = Math.max(0, Math.min(50, ...pts.map((p) => _num(p.pct_le5, 50))) - 6);
    const maxV = 100;
    const xOf = (i) => (pts.length === 1 ? padL + plotW / 2 : padL + (i * plotW) / (pts.length - 1));
    const yOf = (v) => padT + plotH - ((v - minV) / (maxV - minV || 1)) * plotH;

    let grid = "";
    [minV, (minV + 100) / 2, 100].forEach((gv) => {
      const gy = yOf(gv);
      grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#E2E8F0" stroke-dasharray="3 3" />`;
      grid += `<text x="${padL - 6}" y="${(gy + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#64748B">${Math.round(gv)}%</text>`;
    });

    const yT5 = yOf(target5), yT7 = yOf(target7);
    const targets = `
      <line x1="${padL}" y1="${yT5.toFixed(1)}" x2="${W - padR}" y2="${yT5.toFixed(1)}" stroke="#2563EB" stroke-width="1.2" stroke-dasharray="5 4" />
      <text x="${W - padR + 6}" y="${(yT5 + 4).toFixed(1)}" font-size="12" font-weight="700" fill="#2563EB">MT ${target5}%</text>
      <line x1="${padL}" y1="${yT7.toFixed(1)}" x2="${W - padR}" y2="${yT7.toFixed(1)}" stroke="#16A34A" stroke-width="1.2" stroke-dasharray="5 4" />
      <text x="${W - padR + 6}" y="${(yT7 + 4).toFixed(1)}" font-size="12" font-weight="700" fill="#16A34A">MT ${target7}%</text>
    `;

    const c5 = pts.map((p, i) => ({ x: xOf(i), y: yOf(_num(p.pct_le5, 0)), v: _num(p.pct_le5, 0), d: p.delta_le5_pp, lbl: p.label }));
    const c7 = pts.map((p, i) => ({ x: xOf(i), y: yOf(_num(p.pct_le7, 0)), v: _num(p.pct_le7, 0), d: p.delta_le7_pp, lbl: p.label }));
    const p5 = c5.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    const p7 = c7.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

    const fmtPP = (v) => (_isNum(v) ? `${Number(v) > 0 ? "+" : ""}${_fmtDec(v, 1)} đ%` : "");
    const ppColor = (v) => (!_isNum(v) ? "#64748B" : Number(v) >= 0 ? "#16A34A" : "#DC2626");

    let nodes = "";
    c5.forEach((c, i) => {
      const c7i = c7[i];
      const isLast = i === c5.length - 1;
      nodes += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isLast ? 5 : 4}" fill="#FFFFFF" stroke="#2563EB" stroke-width="2.5" />`;
      nodes += `<text x="${c.x.toFixed(1)}" y="${(c.y + 18).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#1D4ED8">${_fmtDec(c.v, 1)}%</text>`;
      if (isLast && _isNum(c.d)) {
        nodes += `<text x="${c.x.toFixed(1)}" y="${(c.y + 33).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${ppColor(c.d)}">(${_esc(fmtPP(c.d))})</text>`;
      }
      nodes += `<circle cx="${c7i.x.toFixed(1)}" cy="${c7i.y.toFixed(1)}" r="${isLast ? 5 : 4}" fill="#FFFFFF" stroke="#16A34A" stroke-width="2.5" />`;
      nodes += `<text x="${c7i.x.toFixed(1)}" y="${(c7i.y - 11).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#15803D">${_fmtDec(c7i.v, 1)}%</text>`;
      if (isLast && _isNum(c7i.d)) {
        nodes += `<text x="${c7i.x.toFixed(1)}" y="${(c7i.y - 25).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${ppColor(c7i.d)}">(${_esc(fmtPP(c7i.d))})</text>`;
      }
      nodes += `<text x="${c.x.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#334155">${_esc(c.lbl)}</text>`;
    });

    return `<div class="wk-svg-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block;">
      ${grid}${targets}
      <polyline fill="none" stroke="#2563EB" stroke-width="2.5" points="${p5}" />
      <polyline fill="none" stroke="#16A34A" stroke-width="2.5" points="${p7}" />
      ${nodes}
    </svg></div>
    <div class="wk-legend-row" style="margin-top:4px;">
      <span class="wk-legend-item"><span class="wk-legend-sq" style="background:#2563EB;"></span>Đúng hạn ≤5 ngày (MT ${target5}%)</span>
      <span class="wk-legend-item"><span class="wk-legend-sq" style="background:#16A34A;"></span>Đúng hạn ≤7 ngày (MT ${target7}%)</span>
    </div>`;
  }

  /* ==================== TAB 2 NEW SVG CHARTS ==================== */
  function renderFrtRegionBarChart(byRegion, targetPct) {
    const rows = Array.isArray(byRegion) ? byRegion : [];
    const target = _num(targetPct, 95);
    if (!rows.length) return `<div class="wk-note-line">Chưa có dữ liệu 3 miền.</div>`;

    const W = 380, H = 224, padL = 42, padR = 16, padT = 32, padB = 54;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const minVal = Math.max(0, Math.min(80, Math.floor((Math.min(...rows.map((r) => _num(r.ontime_pct, 85)), target) - 5) / 5) * 5));
    const maxVal = 100;
    const yOf = (v) => padT + plotH - ((Math.max(minVal, Math.min(maxVal, v)) - minVal) / (maxVal - minVal || 1)) * plotH;

    let grid = "";
    [minVal, Math.round((minVal + 100) / 2), 100].forEach((gv) => {
      const gy = yOf(gv);
      grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#E2E8F0" stroke-dasharray="3 3" />`;
      grid += `<text x="${padL - 6}" y="${(gy + 4).toFixed(1)}" text-anchor="end" font-size="11.5" fill="#64748B">${gv}%</text>`;
    });

    const yT = yOf(target);
    const targetLine = `
      <line x1="${padL}" y1="${yT.toFixed(1)}" x2="${W - padR}" y2="${yT.toFixed(1)}" stroke="#0F2A44" stroke-width="1.5" stroke-dasharray="5 3" />
      <text x="${W - padR - 2}" y="${(yT - 5).toFixed(1)}" text-anchor="end" font-size="11.5" font-weight="700" fill="#0F2A44">MT ${_fmtDec(target, 0)}%</text>
    `;

    const slotW = plotW / rows.length;
    const barW = Math.min(56, slotW * 0.56);
    let bars = "";
    rows.forEach((r, idx) => {
      const pct = _num(r.ontime_pct, 0);
      const cx = padL + slotW * idx + slotW / 2;
      const bx = cx - barW / 2;
      const by = yOf(pct);
      const bh = Math.max(4, padT + plotH - by);
      const tier = _slaTier(pct, target);
      const shortReg = String(r.region || "").replace(/^FRT\s+/i, "").replace(/^miền\s+/i, "Miền ");
      bars += `<rect x="${bx.toFixed(1)}" y="${padT}" width="${barW.toFixed(1)}" height="${plotH}" rx="5" fill="#E8EEF4" />`;
      bars += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="#1677C8">
        <title>${_esc(r.region)}: ${_fmtDec(pct, 2)}% (${_fmtInt(r.total)} trả · ${_fmtInt(r.late)} trễ)</title>
      </rect>`;
      bars += `<circle cx="${(cx - 24).toFixed(1)}" cy="${(by - 11).toFixed(1)}" r="3.5" fill="${tier.dot}" />`;
      bars += `<text x="${(cx + 4).toFixed(1)}" y="${(by - 7).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#0F2A44">${_fmtDec(pct, 2)}%</text>`;
      bars += `<text x="${cx.toFixed(1)}" y="${(padT + plotH + 18).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="#0F2A44">${_esc(shortReg)}</text>`;
      bars += `<text x="${cx.toFixed(1)}" y="${(padT + plotH + 36).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#475569">${_fmtInt(r.total)} trả · ${_fmtInt(r.late)} trễ</text>`;
    });

    return `<div class="wk-svg-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block;">
      ${grid}${bars}${targetLine}
    </svg></div>`;
  }

  function renderFrtCauseDonutChart(byCause, totalLate) {
    const causes = (Array.isArray(byCause) ? byCause : []).filter((c) => _num(c.count, 0) > 0);
    const total = _isNum(totalLate) ? _num(totalLate, 0) : causes.reduce((a, b) => a + _num(b.count, 0), 0);
    const palette = ["#DC2626", "#F59E0B", "#2563EB", "#8B5CF6", "#14B8A6", "#EC4899", "#64748B"];

    const size = 156, cx = 78, cy = 78, r = 56, sw = 22;
    const circ = 2 * Math.PI * r;

    if (total <= 0 || !causes.length) {
      return `
        <div class="wk-donut-wrap">
          <svg viewBox="0 0 ${size} ${size}" style="width:${size}px; max-width:100%; height:auto; display:block; flex-shrink:0;">
            <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#DCFCE7" stroke-width="${sw}" />
            <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="19" font-weight="800" fill="#16A34A">0 ca</text>
            <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="12" font-weight="600" fill="#15803D">Không trễ</text>
          </svg>
          <div class="wk-donut-legend">
            <div class="wk-donut-item"><span class="wk-donut-dot" style="background:#16A34A;"></span><span>100% đúng hạn trong tuần</span></div>
          </div>
        </div>
      `;
    }

    let offset = 0;
    let arcs = "";
    let legend = "";
    causes.forEach((c, idx) => {
      const cnt = _num(c.count, 0);
      const pct = _isNum(c.share_pct) ? _num(c.share_pct, 0) : (cnt / total) * 100;
      const frac = Math.max(0, Math.min(1, pct / 100));
      const dash = frac * circ;
      const color = palette[idx % palette.length];
      arcs += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}"
        stroke-dasharray="${dash.toFixed(2)} ${(circ - dash).toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})">
        <title>${_esc(c.cause)}: ${_fmtInt(cnt)} ca (${_fmtDec(pct, 1)}%)</title>
      </circle>`;
      offset += dash;
      legend += `
        <div class="wk-donut-item">
          <span class="wk-donut-dot" style="background:${color};"></span>
          <span style="font-weight:700;color:#0F172A;">${_esc(c.cause)}:</span>
          <span style="margin-left:auto;font-weight:700;font-variant-numeric:tabular-nums;">${_fmtInt(cnt)} ca · ${_fmtDec(pct, 1)}%</span>
        </div>
      `;
    });

    return `
      <div class="wk-donut-wrap">
        <svg viewBox="0 0 ${size} ${size}" style="width:${size}px; max-width:100%; height:auto; display:block; flex-shrink:0;">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#F1F5F9" stroke-width="${sw}" />
          ${arcs}
          <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="19" font-weight="800" fill="#0F172A">${_fmtInt(total)} ca</text>
          <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="12" font-weight="600" fill="#64748B">trễ hạn</text>
        </svg>
        <div class="wk-donut-legend">${legend}</div>
      </div>
    `;
  }

  function renderFrtYtdProgressCard(ytd) {
    const pct = _num(ytd && ytd.ontime_pct, 0);
    const target = _num(ytd && ytd.target_pct, 95);
    const diff = _isNum(ytd && ytd.diff_pct) ? _num(ytd.diff_pct, 0) : (pct - target);
    const ytdTier = _slaTier(pct, target);
    const badgeCls = ytdTier.wkBadge;
    const diffSign = diff > 0 ? "+" : "";

    // Zoom scale 80%–100% if both pct & target >= 80 so gap vs target is visually crisp
    const scaleMin = Math.min(pct, target) >= 80 ? 80 : 0;
    const scaleSpan = 100 - scaleMin;
    const toPos = (v) => Math.max(0, Math.min(100, ((v - scaleMin) / scaleSpan) * 100));
    const fillPos = toPos(pct);
    const targetPos = toPos(target);

    return `
      <div class="wk-ytd-wrap">
        <div class="wk-ytd-hero">
          <span class="wk-ytd-pct" style="color:#0F2A44;">${_fmtDec(pct, 2)}%</span>
          <span class="wk-badge ${badgeCls}" style="font-size:12px;padding:3px 9px;"><span class="wk-dot" style="background:${ytdTier.dot};"></span>${diffSign}${_fmtDec(diff, 2)}% · ${_esc(ytdTier.label)}</span>
        </div>
        <div class="wk-ytd-bar-box">
          <span class="wk-ytd-marker-lbl" style="left:${targetPos.toFixed(1)}%;">MT ${_fmtDec(target, 2)}%</span>
          <div class="wk-ytd-track">
            <div class="wk-ytd-fill" style="width:${fillPos.toFixed(1)}%;background:#1677C8;"></div>
          </div>
          <div class="wk-ytd-marker" style="left:${targetPos.toFixed(1)}%;"></div>
          <div class="wk-ytd-ticks">
            <span>${scaleMin}%</span>
            <span>${Math.round((scaleMin + 100) / 2)}%</span>
            <span>100%</span>
          </div>
        </div>
        <div class="wk-ytd-foot">
          <span><strong>${_fmtInt(ytd && ytd.ontime)}</strong> đúng hạn / <strong>${_fmtInt(ytd && ytd.total)}</strong> tổng phiếu</span>
          <span style="color:#64748B;">Trễ: <strong>${_fmtInt(ytd && ytd.late)}</strong></span>
        </div>
      </div>
    `;
  }

  function renderFrtLedgerLineChart(frt) {
    const prev = frt.ledger_prev_year || { year: 2025, weeks: [], ontime_pct: null };
    const cur = frt.ledger_current_year || { year: 2026, weeks: [], ontime_pct: null };
    const pWeeks = Array.isArray(prev.weeks) ? prev.weeks : [];
    const cWeeks = Array.isArray(cur.weeks) ? cur.weeks : [];
    const target = _num(frt.target_pct, 95);
    if (!pWeeks.length && !cWeeks.length) return `<div class="wk-note-line">Chưa có dữ liệu sổ lũy kế 2 năm.</div>`;

    const W = 820, H = 236, padL = 52, padR = 26, padT = 24, padB = 34;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const allPcts = [...pWeeks, ...cWeeks].map((w) => _num(w.ontime_pct, target)).filter((v) => v > 0);
    const minV = Math.max(50, Math.floor((Math.min(...allPcts, target) - 4) / 5) * 5);
    const maxV = 100;
    const maxOrder = Math.max(52, ...pWeeks.map((w) => _num(w.week_order, 1)), ...cWeeks.map((w) => _num(w.week_order, 1)));
    const xOf = (ord) => padL + ((Math.max(1, ord) - 1) / Math.max(1, maxOrder - 1)) * plotW;
    const yOf = (v) => padT + plotH - ((Math.max(minV, Math.min(maxV, v)) - minV) / (maxV - minV || 1)) * plotH;

    let grid = "";
    const step = (maxV - minV) <= 15 ? 5 : 10;
    for (let gv = minV; gv <= maxV; gv += step) {
      const gy = yOf(gv);
      grid += `<line x1="${padL}" y1="${gy.toFixed(1)}" x2="${W - padR}" y2="${gy.toFixed(1)}" stroke="#E2E8F0" stroke-dasharray="3 3" />`;
      grid += `<text x="${padL - 6}" y="${(gy + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="#64748B">${gv}%</text>`;
    }

    const xTicks = [1, 10, 20, 30, 40, 52].filter((t) => t <= maxOrder);
    let xLabels = "";
    xTicks.forEach((t) => {
      const tx = xOf(t);
      xLabels += `<line x1="${tx.toFixed(1)}" y1="${padT + plotH}" x2="${tx.toFixed(1)}" y2="${padT + plotH + 4}" stroke="#94A3B8" />`;
      xLabels += `<text x="${tx.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="12" font-weight="600" fill="#475569">W${t}</text>`;
    });

    const yT = yOf(target);
    const targetLine = `
      <line x1="${padL}" y1="${yT.toFixed(1)}" x2="${W - padR}" y2="${yT.toFixed(1)}" stroke="#0F2A44" stroke-width="1.4" stroke-dasharray="5 4" />
      <text x="${W - padR - 2}" y="${(yT - 5).toFixed(1)}" text-anchor="end" font-size="12" font-weight="700" fill="#0F2A44">Đích ${_fmtDec(target, 0)}%</text>
    `;

    const prevPts = pWeeks
      .filter((w) => _isNum(w.ontime_pct))
      .map((w) => `${xOf(_num(w.week_order, 1)).toFixed(1)},${yOf(_num(w.ontime_pct, 0)).toFixed(1)}`)
      .join(" ");
    const curPts = cWeeks
      .filter((w) => _isNum(w.ontime_pct))
      .map((w) => `${xOf(_num(w.week_order, 1)).toFixed(1)},${yOf(_num(w.ontime_pct, 0)).toFixed(1)}`)
      .join(" ");

    let lastDot = "";
    const curValid = cWeeks.filter((w) => _isNum(w.ontime_pct));
    if (curValid.length) {
      const last = curValid[curValid.length - 1];
      const lx = xOf(_num(last.week_order, 1));
      const ly = yOf(_num(last.ontime_pct, 0));
      lastDot = `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4" fill="#1677C8" stroke="#FFFFFF" stroke-width="1.8" />`;
    }

    return `
      <div class="wk-svg-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block;">
        ${grid}${xLabels}${targetLine}
        ${prevPts ? `<polyline fill="none" stroke="#94ADC7" stroke-width="1.8" stroke-dasharray="5 4" points="${prevPts}" />` : ""}
        ${curPts ? `<polyline fill="none" stroke="#1677C8" stroke-width="2.4" points="${curPts}" />` : ""}
        ${lastDot}
      </svg></div>
      <div class="wk-legend-row" style="margin-top:4px;">
        <span class="wk-legend-item"><span style="display:inline-block;width:16px;border-top:2px dashed #94ADC7;"></span>Năm ${_esc(prev.year)} (Lũy kế ${_fmtPct(prev.ontime_pct, 2)})</span>
        <span class="wk-legend-item"><span style="display:inline-block;width:16px;border-top:2.5px solid #1677C8;"></span>Năm ${_esc(cur.year)} (Lũy kế ${_fmtPct(cur.ontime_pct, 2)})</span>
        <span class="wk-legend-item"><span style="display:inline-block;width:16px;border-top:2px dashed #0F2A44;"></span>Mục tiêu ${_fmtDec(target, 0)}%</span>
      </div>
    `;
  }

  function renderSlaBucketStackedChart(title, bucketObj) {
    const b = bucketObj || { rows: [], total: {} };
    const rows = (b.rows || []).slice();
    if (b.total && _isNum(b.total.total)) {
      rows.push({
        tram: "Toàn quốc",
        le5: b.total.le5,
        d5_7: b.total.d5_7,
        gt7: b.total.gt7,
        total: b.total.total,
        pct_le5: b.total.pct_le5,
        pct_5_7: b.total.pct_5_7,
        pct_gt7: b.total.pct_gt7,
        _isTotal: true,
      });
    }
    if (!rows.length) return `<div class="wk-card"><div class="wk-note-line">Chưa có dữ liệu.</div></div>`;

    const W = 560, rowH = 32, padL = 74, padR = 166, padT = 8, padB = 8;
    const H = padT + padB + rows.length * rowH;
    const barW = W - padL - padR;

    let body = "";
    rows.forEach((r, idx) => {
      const y = padT + idx * rowH;
      const isTot = !!r._isTotal;
      if (isTot) {
        body += `<line x1="0" y1="${y - 2}" x2="${W}" y2="${y - 2}" stroke="#93C5FD" stroke-width="1.2" />`;
      }
      const p1 = Math.max(0, _num(r.pct_le5, 0));
      const p2 = Math.max(0, _num(r.pct_5_7, 0));
      const p3 = Math.max(0, _num(r.pct_gt7, 0));
      const sumP = p1 + p2 + p3 || 100;
      const segs = [
        { pct: p1, w: (p1 / sumP) * barW, color: "#1B8C57", shortLbl: "≤5N", cnt: r.le5 },
        { pct: p2, w: (p2 / sumP) * barW, color: "#D97706", shortLbl: "5–7N", cnt: r.d5_7 },
        { pct: p3, w: (p3 / sumP) * barW, color: "#C2413A", shortLbl: ">7N", cnt: r.gt7 },
      ];

      const stLbl = isTot ? "Toàn quốc" : _shortSt(r.tram);
      body += `<text x="${padL - 8}" y="${y + 19.5}" text-anchor="end" font-size="12.5" font-weight="${isTot ? 800 : 700}" fill="${isTot ? "#1E3A8A" : "#1E293B"}">${_esc(stLbl)}</text>`;

      let curX = padL;
      const smallNotes = [];
      segs.forEach((sg) => {
        if (sg.pct <= 0) return;
        const w = Math.max(1.5, sg.w);
        body += `<rect x="${curX.toFixed(1)}" y="${y + 4}" width="${w.toFixed(1)}" height="22" rx="2.5" fill="${sg.color}">
          <title>${_esc(stLbl)} · ${sg.shortLbl}: ${_fmtInt(sg.cnt)} máy (${_fmtDec(sg.pct, 1)}%)</title>
        </rect>`;
        if (sg.pct >= 8.5) {
          body += `<text x="${(curX + w / 2).toFixed(1)}" y="${y + 19}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#FFFFFF">${_fmtDec(sg.pct, 1)}%</text>`;
        } else if (sg.pct > 0) {
          smallNotes.push(`${sg.shortLbl} ${_fmtDec(sg.pct, 1)}%`);
        }
        curX += sg.w;
      });

      const tailX = padL + barW + 8;
      body += `<text x="${tailX}" y="${y + 19.5}" font-size="12.5" font-weight="800" fill="${isTot ? "#1E3A8A" : "#0F172A"}">${_fmtInt(r.total)}</text>`;
      if (smallNotes.length) {
        const noteOffset = String(_fmtInt(r.total)).length * 8 + 8;
        body += `<text x="${tailX + noteOffset}" y="${y + 19}" font-size="11.5" font-weight="600" fill="#64748B">· ${_esc(smallNotes.join(" · "))}</text>`;
      }
    });

    return `
      <div class="wk-subcard">
        <div class="wk-subcard-title">${_esc(title)}</div>
        <div class="wk-svg-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block;">${body}</svg></div>
        <div class="wk-legend-row">
          <span class="wk-legend-item"><span class="wk-legend-sq" style="background:#1B8C57;"></span>≤5 ngày</span>
          <span class="wk-legend-item"><span class="wk-legend-sq" style="background:#D97706;"></span>5–7 ngày</span>
          <span class="wk-legend-item"><span class="wk-legend-sq" style="background:#C2413A;"></span>&gt;7 ngày</span>
        </div>
      </div>
    `;
  }

  function renderStackedCapacityChart(stations, totalRow) {
    const rows = (stations || []).slice();
    if (totalRow && _isNum(totalRow.total_cur)) {
      rows.push({
        tram: "Toàn quốc",
        at_cur: totalRow.at_cur,
        vendor_cur: totalRow.vendor_cur,
        total_cur: totalRow.total_cur,
        pct_at_cur: totalRow.pct_at_cur,
        _isTotal: true,
      });
    }
    if (!rows.length) return "";
    const W = 780, rowH = 32, padL = 84, padR = 152, padT = 8, padB = 8;
    const H = padT + padB + rows.length * rowH;
    const barW = W - padL - padR;
    let body = "";
    rows.forEach((r, idx) => {
      const y = padT + idx * rowH;
      const isTot = !!r._isTotal;
      if (isTot) {
        body += `<line x1="0" y1="${y - 2}" x2="${W}" y2="${y - 2}" stroke="#93C5FD" stroke-width="1.2" />`;
      }
      const pctAt = Math.max(0, Math.min(100, _num(r.pct_at_cur, 0)));
      const pctVd = Math.max(0, 100 - pctAt);
      const wAt = (pctAt / 100) * barW;
      const wVd = barW - wAt;
      const stLbl = isTot ? "Toàn quốc" : _shortSt(r.tram);
      const smallNotes = [];

      body += `<text x="${padL - 8}" y="${y + 19.5}" text-anchor="end" font-size="12.5" font-weight="${isTot ? 800 : 700}" fill="${isTot ? "#1E3A8A" : "#1E293B"}">${_esc(stLbl)}</text>`;
      if (pctAt > 0) {
        body += `<rect x="${padL}" y="${y + 4}" width="${Math.max(1.5, wAt).toFixed(1)}" height="22" rx="2.5" fill="#2563EB">
          <title>${_esc(stLbl)} · Tại trạm: ${_fmtInt(r.at_cur)} máy (${_fmtDec(pctAt, 1)}%)</title>
        </rect>`;
        if (pctAt >= 8) {
          body += `<text x="${(padL + wAt / 2).toFixed(1)}" y="${y + 19}" text-anchor="middle" font-size="12" font-weight="800" fill="#FFFFFF">${_fmtDec(pctAt, 1)}%</text>`;
        } else {
          smallNotes.push(`Trạm ${_fmtDec(pctAt, 1)}%`);
        }
      }
      if (pctVd > 0.05) {
        body += `<rect x="${(padL + wAt).toFixed(1)}" y="${y + 4}" width="${Math.max(1.5, wVd).toFixed(1)}" height="22" rx="2.5" fill="#F59E0B">
          <title>${_esc(stLbl)} · Chuyển đối tác: ${_fmtInt(r.vendor_cur)} máy (${_fmtDec(pctVd, 1)}%)</title>
        </rect>`;
        if (pctVd >= 8) {
          body += `<text x="${(padL + wAt + wVd / 2).toFixed(1)}" y="${y + 19}" text-anchor="middle" font-size="12" font-weight="800" fill="#FFFFFF">${_fmtDec(pctVd, 1)}%</text>`;
        } else {
          smallNotes.push(`NCC ${_fmtDec(pctVd, 1)}%`);
        }
      }
      const tailX = padL + barW + 8;
      body += `<text x="${tailX}" y="${y + 19.5}" font-size="12.5" font-weight="800" fill="${isTot ? "#1E3A8A" : "#0F172A"}">${_fmtInt(r.total_cur)} máy</text>`;
      if (smallNotes.length) {
        body += `<text x="${tailX + 64}" y="${y + 19}" font-size="11.5" font-weight="600" fill="#64748B">(${_esc(smallNotes.join(" · "))})</text>`;
      }
    });
    return `<div class="wk-svg-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block;">${body}</svg></div>
      <div class="wk-legend-row" style="margin-top:4px;">
        <span class="wk-legend-item"><span class="wk-legend-sq" style="background:#2563EB;"></span>Xử lý tại trạm</span>
        <span class="wk-legend-item"><span class="wk-legend-sq" style="background:#F59E0B;"></span>Chuyển đối tác (NCC)</span>
      </div>`;
  }

  function renderVendorStackedChart(vd) {
    const vCols = (vd && Array.isArray(vd.vendor_cols)) ? vd.vendor_cols : [];
    const stations = (vd && Array.isArray(vd.stations)) ? vd.stations.slice() : [];
    if (vd && vd.total && _isNum(vd.total.total)) {
      stations.push({
        tram: "Toàn quốc",
        at_station: vd.total.at_station,
        vendors: vd.total.vendors || {},
        total: vd.total.total,
        _isTotal: true,
      });
    }
    if (!stations.length) return `<div class="wk-note-line">Chưa có dữ liệu đối tác sửa chữa.</div>`;

    const vendorPalette = ["#F59E0B", "#8B5CF6", "#EC4899", "#14B8A6", "#EF4444", "#84CC16", "#06B6D4", "#6366F1", "#A855F7", "#F97316"];
    const colorMap = { "Tại trạm": "#2563EB" };
    vCols.forEach((vc, i) => {
      colorMap[vc] = vendorPalette[i % vendorPalette.length];
    });

    const W = 840, rowH = 32, padL = 84, padR = 280, padT = 8, padB = 8;
    const H = padT + padB + stations.length * rowH;
    const barW = W - padL - padR;

    let body = "";
    stations.forEach((st, idx) => {
      const y = padT + idx * rowH;
      const isTot = !!st._isTotal;
      if (isTot) {
        body += `<line x1="0" y1="${y - 2}" x2="${W}" y2="${y - 2}" stroke="#93C5FD" stroke-width="1.2" />`;
      }
      const tot = _num(st.total, 0);
      const stLbl = isTot ? "Toàn quốc" : _shortSt(st.tram);
      body += `<text x="${padL - 8}" y="${y + 19.5}" text-anchor="end" font-size="12.5" font-weight="${isTot ? 800 : 700}" fill="${isTot ? "#1E3A8A" : "#1E293B"}">${_esc(stLbl)}</text>`;

      if (tot <= 0) {
        body += `<text x="${padL + 6}" y="${y + 19.5}" font-size="12" fill="#94A3B8">0 máy</text>`;
        return;
      }

      const segs = [{ code: "Tại trạm", shortCode: "Trạm", count: _num(st.at_station, 0), color: colorMap["Tại trạm"] }];
      vCols.forEach((vc) => {
        const cnt = _num(st.vendors && st.vendors[vc], 0);
        if (cnt > 0) segs.push({ code: vc, shortCode: vc, count: cnt, color: colorMap[vc] });
      });

      let curX = padL;
      const smallNotes = [];
      segs.forEach((sg) => {
        const pct = (sg.count / tot) * 100;
        if (pct <= 0) return;
        const w = (pct / 100) * barW;
        body += `<rect x="${curX.toFixed(1)}" y="${y + 4}" width="${Math.max(1.5, w).toFixed(1)}" height="22" rx="2.5" fill="${sg.color}">
          <title>${_esc(stLbl)} · ${_esc(sg.code)}: ${_fmtInt(sg.count)} máy (${_fmtDec(pct, 1)}%)</title>
        </rect>`;
        if (pct >= 9) {
          const innerTxt = pct >= 16 ? `${sg.shortCode} ${_fmtDec(pct, 1)}%` : `${_fmtDec(pct, 1)}%`;
          body += `<text x="${(curX + w / 2).toFixed(1)}" y="${y + 19}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#FFFFFF">${_esc(innerTxt)}</text>`;
        } else {
          smallNotes.push(`${sg.shortCode} ${_fmtDec(pct, 1)}%`);
        }
        curX += w;
      });

      const tailX = padL + barW + 8;
      body += `<text x="${tailX}" y="${y + 19.5}" font-size="12.5" font-weight="800" fill="${isTot ? "#1E3A8A" : "#0F172A"}">${_fmtInt(tot)}</text>`;
      if (smallNotes.length) {
        const offset = String(_fmtInt(tot)).length * 8 + 8;
        body += `<text x="${tailX + offset}" y="${y + 19}" font-size="11.5" font-weight="600" fill="#475569">· ${_esc(smallNotes.join(" · "))}</text>`;
      }
    });

    const legendItems = [
      `<span class="wk-legend-item"><span class="wk-legend-sq" style="background:#2563EB;"></span>Tại trạm</span>`,
      ...vCols.map((vc) => `<span class="wk-legend-item"><span class="wk-legend-sq" style="background:${colorMap[vc]};"></span>${_esc(vc)}</span>`),
    ].join("");

    return `
      <div class="wk-svg-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block;">${body}</svg></div>
      <div class="wk-legend-row" style="margin-top:6px;">${legendItems}</div>
    `;
  }

  function renderHorizontalBarChart(items, opts = {}) {
    const list = (items || []).slice(0, opts.limit || 14);
    if (!list.length) return `<div class="wk-note-line">Chưa có dữ liệu xếp hạng.</div>`;
    const hasTarget = opts.target != null;
    const targetVal = hasTarget ? Number(opts.target) : null;
    const capMax = hasTarget ? (opts.capMax != null ? Number(opts.capMax) : 120) : null;
    const W = 740, rowH = 29, padL = 186, padR = hasTarget ? 168 : 96, padT = 24, padB = 12;
    const H = padT + padB + list.length * rowH;
    const barW = W - padL - padR;
    const maxV = hasTarget
      ? Math.max(targetVal, capMax, 1)
      : Math.max(...list.map((it) => _num(it.value, 0)), 1);
    let body = "";
    list.forEach((it, idx) => {
      const y = padT + idx * rowH;
      const v = _num(it.value, 0);
      const drawV = hasTarget ? Math.max(0, Math.min(capMax, v)) : Math.max(0, v);
      const bw = v > 0 ? Math.max(2, (drawV / maxV) * barW) : 0;
      const fill = hasTarget ? "#1677C8" : (opts.color || "#1677C8");
      const lbl = String(it.label || "").length > 24 ? String(it.label).slice(0, 23) + "…" : String(it.label || "");
      body += `<text x="${padL - 8}" y="${y + 18}" text-anchor="end" font-size="12.5" font-weight="600" fill="#0F2A44">${_esc(lbl)}</text>`;
      body += `<rect x="${padL}" y="${y + 5}" width="${barW.toFixed(1)}" height="16" rx="4" fill="#E8EEF4" />`;
      if (bw > 0) {
        body += `<rect x="${padL}" y="${y + 5}" width="${bw.toFixed(1)}" height="16" rx="4" fill="${fill}"><title>${_esc(it.label || "")}: ${_esc(opts.fmtVal ? opts.fmtVal(v, it) : _fmtInt(v))}</title></rect>`;
      }
      if (hasTarget) {
        const tr = _planTier(v, targetVal);
        const valX = padL + barW + 8;
        const valTxt = opts.fmtVal ? opts.fmtVal(v, it) : _fmtPct(v);
        body += `<text x="${valX.toFixed(1)}" y="${y + 17.5}" font-size="12" font-weight="800" fill="#0F2A44">${_esc(valTxt)}</text>`;
        const dotX = valX + 54;
        body += `<circle cx="${dotX.toFixed(1)}" cy="${y + 13.5}" r="3.6" fill="${tr.dot}" />`;
        body += `<text x="${(dotX + 8).toFixed(1)}" y="${y + 17.5}" font-size="11.5" font-weight="700" fill="${tr.txt}">${_esc(tr.label)}</text>`;
      } else {
        body += `<text x="${(padL + barW + 8).toFixed(1)}" y="${y + 18}" font-size="12" font-weight="700" fill="#0F2A44">${_esc(opts.fmtVal ? opts.fmtVal(v, it) : _fmtInt(v))}</text>`;
      }
    });
    if (hasTarget) {
      const tx = padL + (targetVal / maxV) * barW;
      body += `<line x1="${tx.toFixed(1)}" y1="${padT - 6}" x2="${tx.toFixed(1)}" y2="${H - padB}" stroke="#0F2A44" stroke-width="1.4" stroke-dasharray="4 3" />`;
      body += `<text x="${tx.toFixed(1)}" y="${padT - 9}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0F2A44">${_esc(opts.targetLabel || (targetVal + "%"))}</text>`;
    }
    return `<div class="wk-svg-box"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" style="width:100%; height:auto; display:block;">${body}</svg></div>`;
  }

  /* ==================== TOOLBAR & 8-TAB BAR ==================== */
  function renderHeaderToolbar(d) {
    const meta = d.meta || {};
    const avail = Array.isArray(d.available_weeks) ? d.available_weeks : [];
    const fo = d.filter_options || { tram: [], nhom_sp: [], nhom_dt: [] };
    const isLatest = meta.selection_mode === "latest_complete" || meta.is_latest_complete;
    const isRunning = meta.is_running_week;

    const weekOpts = avail.slice(0, 60).map((w) => {
      const sel = w.label === meta.week_label ? "selected" : "";
      const tag = w.is_running ? " (đang chạy)" : w.is_latest_complete ? " (hoàn tất gần nhất)" : "";
      return `<option value="${_esc(w.label)}" ${sel}>${_esc(w.label)} · ${_esc(w.range_label)}${tag}</option>`;
    }).join("");

    const tramOpts = `<option value="ALL">Tất cả trạm</option>` +
      (fo.tram || []).map((t) => `<option value="${_esc(t)}" ${W_STATE.tram === t ? "selected" : ""}>${_esc(t)}</option>`).join("");
    const spOpts = `<option value="ALL">Tất cả nhóm SP</option>` +
      (fo.nhom_sp || []).map((s) => `<option value="${_esc(s)}" ${W_STATE.nhom_sp === s ? "selected" : ""}>${_esc(s)}</option>`).join("");
    const dtOpts = `<option value="ALL">Tất cả đối tượng</option>` +
      (fo.nhom_dt || []).map((x) => `<option value="${_esc(x)}" ${W_STATE.nhom_dt === x ? "selected" : ""}>${_esc(x)}</option>`).join("");

    const tabsHtml = SECTIONS.map((s) => `
      <button type="button" class="wk-tab-btn ${W_STATE.section === s.id ? "active" : ""}"
        onclick="window.FPlusWeeklyView.setSection('${s.id}')">${_esc(s.label)}</button>
    `).join("");

    return `
      <div class="wk-toolbar">
        <div class="wk-quick-group">
          <button type="button" class="wk-qbtn ${isLatest ? "active" : ""}" onclick="window.FPlusWeeklyView.selectWeek('latest_complete')">Tuần hoàn tất gần nhất</button>
          <button type="button" class="wk-qbtn ${isRunning ? "active" : ""}" onclick="window.FPlusWeeklyView.selectWeek('running')">Tuần đang chạy</button>
          <select class="wk-select" aria-label="Chọn tuần" onchange="window.FPlusWeeklyView.selectWeek(this.value)">${weekOpts}</select>
        </div>
        <div class="wk-quick-group">
          <select class="wk-select" aria-label="Lọc trạm" onchange="window.FPlusWeeklyView.setFilter('tram', this.value)">${tramOpts}</select>
          <select class="wk-select" aria-label="Lọc nhóm sản phẩm" onchange="window.FPlusWeeklyView.setFilter('nhom_sp', this.value)">${spOpts}</select>
          <select class="wk-select" aria-label="Lọc nhóm đối tượng" onchange="window.FPlusWeeklyView.setFilter('nhom_dt', this.value)">${dtOpts}</select>
        </div>
        <div class="wk-meta-strip">
          <span class="wk-pill-info">${_esc(meta.short_week_label || meta.week_label || "")} (${_esc(meta.range_label || "")})</span>
          <span class="wk-pill-info">Dữ liệu đến ${_esc(meta.active_date_d || "—")}</span>
        </div>
      </div>
      ${meta.partial_note ? `<div class="wk-partial-banner">${_esc(meta.partial_note)}</div>` : ""}
      <div class="wk-tabs-bar" role="tablist">${tabsHtml}</div>
      <div class="wk-sem-legend" aria-label="Chú thích 4 mức hành động">
        <span style="color:#475569;font-weight:700;">4 mức trạng thái:</span>
        <span class="wk-sem-item"><span class="wk-sem-dot" style="background:#1B8C57;"></span><span style="color:#1B8C57;">Đạt (≥100%)</span></span>
        <span class="wk-sem-item"><span class="wk-sem-dot" style="background:#1677C8;"></span><span style="color:#1677C8;">Gần đạt (80–99,9%)</span></span>
        <span class="wk-sem-item"><span class="wk-sem-dot" style="background:#D97706;"></span><span style="color:#D97706;">Cần tăng tốc (60–79,9%)</span></span>
        <span class="wk-sem-item"><span class="wk-sem-dot" style="background:#C2413A;"></span><span style="color:#C2413A;">Rủi ro cao (&lt;60%)</span></span>
      </div>
    `;
  }

  /* ==================== TAB 1: SẢN LƯỢNG NHẬN ==================== */
  function renderSec1Volume(d) {
    const s1 = d.sec1_volume || {};
    const kpi = s1.kpi_cards || {};
    const stations = getStations(s1, d);
    const wLabels = (s1.week_labels || []).slice(-4);
    const trend4w = (s1.trend_4w || []).slice(-4);
    const selSt = W_STATE.chartStation.vol4w || "ALL";

    // Build 4-week paired bar + delta line points (using exact prev_vol / prev_by_station)
    const pairedPts = trend4w.map((p, idx) => {
      if (selSt === "ALL") {
        const prevV = _isNum(p.prev_vol) ? Number(p.prev_vol) : (idx > 0 ? _num(trend4w[idx - 1].total, 0) : 0);
        return {
          label: p.label,
          leftVal: prevV,
          rightVal: _num(p.total, 0),
          delta: p.delta_pct,
        };
      }
      const val = _num(p.by_station && p.by_station[selSt], 0);
      const prevV = (p.prev_by_station && _isNum(p.prev_by_station[selSt]))
        ? Number(p.prev_by_station[selSt])
        : (idx > 0 ? _num(trend4w[idx - 1].by_station && trend4w[idx - 1].by_station[selSt], 0) : 0);
      const delta = prevV > 0 ? ((val - prevV) / prevV) * 100 : null;
      return { label: p.label, leftVal: prevV, rightVal: val, delta };
    });

    const chipBar = `<div class="wk-chip-bar">
      <button type="button" class="wk-chip ${selSt === "ALL" ? "active" : ""}" onclick="window.FPlusWeeklyView.setChartStation('vol4w','ALL')">Toàn quốc</button>
      ${stations.map((st) => `<button type="button" class="wk-chip ${selSt === st ? "active" : ""}" onclick="window.FPlusWeeklyView.setChartStation('vol4w','${_esc(st)}')">${_esc(_shortSt(st))}</button>`).join("")}
    </div>`;

    // Consolidated 1-table 8 stations x 4 weeks (click station row to expand 6 product groups)
    const stList = Array.isArray(s1.station_tables) ? s1.station_tables : [];
    const anySec1Open = stList.some((stObj) => !!W_STATE.sec1Expanded[stObj.tram]);
    const stSummaryRows = stList.map((stObj) => {
      const isOpen = !!W_STATE.sec1Expanded[stObj.tram];
      const tot = stObj.total || { weeks: [], delta_pct: null, sparkline: [] };
      const stEsc = _esc(stObj.tram).replace(/'/g, "\\'");
      const prodRows = Array.isArray(stObj.rows) ? stObj.rows : [];
      const pRow = `
        <tr class="wk-row-parent wk-collapsible-row" onclick="window.FPlusWeeklyView.toggleSec1Station('${stEsc}')">
          <td><span class="wk-expand-arrow">${isOpen ? "▾" : "▸"}</span>${_esc(stObj.tram)} <span class="wk-zero" style="font-weight:500;">(${prodRows.length} nhóm SP)</span></td>
          ${(tot.weeks || []).slice(-4).map((v) => `<td class="num">${_fmtZero(v)}</td>`).join("")}
          <td class="num wk-col-sep">${_fmtDeltaBadge(tot.delta_pct)}</td>
          <td class="ctr">${renderSparkline(tot.sparkline || tot.weeks, "#0F2A44")}</td>
        </tr>
      `;
      const cRows = isOpen
        ? prodRows.map((r) => `
            <tr class="wk-row-child">
              <td>↳ ${_esc(r.nhom_sp)}</td>
              ${(r.weeks || []).slice(-4).map((v) => `<td class="num">${_fmtZero(v)}</td>`).join("")}
              <td class="num wk-col-sep">${_fmtDeltaBadge(r.delta_pct)}</td>
              <td class="ctr">${renderSparkline(r.sparkline || r.weeks, "#1677C8")}</td>
            </tr>
          `).join("")
        : "";
      return pRow + cRows;
    }).join("");

    const t4wTotals = trend4w.map((p) => _num(p.total, 0));
    const t4wLastDelta = trend4w.length ? trend4w[trend4w.length - 1].delta_pct : null;

    // Month projection
    const mp = s1.month_projection || { rows: [], total: {} };
    const mpRows = (mp.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(r.tram)}</strong></td>
        <td class="num">${_fmtInt(r.actual)}</td>
        <td class="num">${_fmtInt(r.target)}</td>
        <td class="num">${_cellBarHtml(r.pct_achieved, 100, 80)}</td>
        <td class="num wk-col-sep">${_fmtDec(r.avg_per_day, 1)}</td>
        <td class="num">${_fmtInt(r.projected)}</td>
        <td class="num">${_pillPct(r.pct_projected, 100, 80)}</td>
      </tr>
    `).join("");
    const mpTot = mp.total || {};

    // Partner > Service type matrix (collapsible under stacked bar)
    const ptmList = Array.isArray(s1.partner_type_matrix) ? s1.partner_type_matrix : [];
    const ptmRows = ptmList.map((grp) => {
      const parentRow = `
        <tr class="wk-row-parent">
          <td>${_esc(grp.partner)}</td>
          ${stations.map((st) => `<td class="num">${_fmtZero(grp.by_station && grp.by_station[st])}</td>`).join("")}
          <td class="num wk-col-sep">${_fmtInt(grp.total)}</td>
          <td class="num">${_fmtPct(grp.share_pct)}</td>
        </tr>
      `;
      const childRows = (grp.children || []).map((ch) => `
        <tr class="wk-row-child">
          <td>↳ ${_esc(ch.label)}</td>
          ${stations.map((st) => `<td class="num">${_fmtZero(ch.by_station && ch.by_station[st])}</td>`).join("")}
          <td class="num wk-col-sep">${_fmtInt(ch.total)}</td>
          <td class="num">${_fmtPct(ch.share_pct)}</td>
        </tr>
      `).join("");
      return parentRow + childRows;
    }).join("");

    return `
      <div class="wk-kpi-grid">
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Sản lượng tuần</div>
          <div class="wk-kpi-val">${_fmtInt(kpi.week_vol)} <span style="font-size:13px;font-weight:600;color:#64748B;">máy</span></div>
          <div class="wk-kpi-sub">Tuần trước: <strong>${_fmtInt(kpi.week_prev_vol)}</strong> máy</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">% vs Tuần trước</div>
          <div class="wk-kpi-val">${_fmtDeltaBadge(kpi.week_delta_pct)}</div>
          <div class="wk-kpi-sub">Chênh lệch: ${_fmtInt(_num(kpi.week_vol) - _num(kpi.week_prev_vol))} máy</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Lũy kế Tháng ${_esc(kpi.cal_month_label || "")} / Mục tiêu</div>
          <div class="wk-kpi-val">${_fmtInt(kpi.month_vol)} <span style="font-size:13px;color:#64748B;">/ ${_fmtInt(kpi.month_target)}</span></div>
          <div class="wk-kpi-sub">${_pillPct(kpi.month_pct, 100, 80)} · Công ${_fmtDec(kpi.cal_wd_elapsed, 1)}/${_fmtDec(kpi.cal_wd_std, 0)}</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Dự phóng Tháng</div>
          <div class="wk-kpi-val">${_fmtInt(kpi.month_proj)} <span style="font-size:13px;color:#64748B;">máy</span></div>
          <div class="wk-kpi-sub">${_pillPct(kpi.month_proj_pct, 100, 80)} · TB ${_fmtDec(kpi.month_avg_per_day, 1)} máy/ngày</div>
        </div>
      </div>

      <section class="wk-zone-box wk-zone-a">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Xu hướng Sản lượng nhận 4 tuần (${_esc(wLabels[0] || "")} → ${_esc(wLabels[wLabels.length - 1] || "")})</h2>
            <p class="wk-zone-sub">Đang xem: <strong>${selSt === "ALL" ? "Toàn quốc" : _esc(selSt)}</strong> · Cột đôi Tuần liền trước vs Tuần này + Đường % Tăng/Giảm</p>
          </div>
          ${chipBar}
        </div>
        <div class="wk-zone-body">
          ${renderPairedBarLine4wChart(pairedPts, {
            leftLabel: "Tuần liền trước",
            rightLabel: "Tuần này",
            lineLabel: "% Tăng / Giảm",
            leftColor: "#BFD4EA",
            rightColor: "#1677C8",
            lineColor: "#0F2A44",
            fmtVal: (v) => _fmtInt(v),
          })}
        </div>
      </section>

      <section class="wk-zone-box wk-zone-c">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Bảng tổng hợp Sản lượng 8 trạm × 4 tuần (bấm trạm để xổ 6 nhóm SP)</h2>
            <p class="wk-zone-sub">Gom gọn 8 trạm vào 1 bảng dễ liếc dọc. Bấm dòng trạm (▸/▾) để xem chi tiết từng nhóm sản phẩm.</p>
          </div>
          <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleAllSec1Stations(${anySec1Open ? "false" : "true"})">${anySec1Open ? "Thu gọn nhóm SP" : "Mở tất cả nhóm SP"}</button>
        </div>
        <div class="wk-zone-body">
          <div class="wk-table-wrap">
            <table class="wk-tbl wk-dense">
              <thead>
                <tr>
                  <th>Trạm / Nhóm sản phẩm</th>
                  ${wLabels.map((wl, idx) => `<th class="num ${idx === wLabels.length - 1 ? "wk-th-cur" : "wk-th-prev"}">${_esc(wl)}</th>`).join("")}
                  <th class="num wk-col-sep">% Tăng/Giảm</th>
                  <th class="ctr">Xu hướng</th>
                </tr>
              </thead>
              <tbody>
                ${stSummaryRows}
                <tr class="wk-row-total">
                  <td>Toàn quốc</td>
                  ${t4wTotals.map((v) => `<td class="num">${_fmtInt(v)}</td>`).join("")}
                  <td class="num wk-col-sep">${_fmtDeltaBadge(t4wLastDelta)}</td>
                  <td class="ctr">${renderSparkline(t4wTotals, "#0F2A44")}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="wk-zone-box wk-zone-b">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Cơ cấu Sản lượng tuần theo Loại hình dịch vụ &amp; Đối tác</h2>
            <p class="wk-zone-sub">Tỷ trọng 100% theo Loại hình dịch vụ toàn quốc tuần ${_esc(wLabels[wLabels.length - 1] || "")}</p>
          </div>
          <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleSec1PartnerTable()">${W_STATE.sec1PartnerTableOpen ? "▾ Ẩn bảng ma trận 8 trạm" : "▸ Xem bảng ma trận Đối tác × 8 trạm"}</button>
        </div>
        <div class="wk-zone-body">
          ${renderServiceTypeStackedBar(ptmList, { fmtVal: (v) => _fmtInt(v), unit: "máy" })}
          ${W_STATE.sec1PartnerTableOpen ? `
            <div class="wk-table-wrap" style="margin-top:6px;">
              <table class="wk-tbl wk-dense">
                <thead>
                  <tr>
                    <th>Đối tác / Loại hình</th>
                    ${stations.map((st) => `<th class="num">${_esc(_shortSt(st))}</th>`).join("")}
                    <th class="num wk-col-sep">Tổng</th>
                    <th class="num">Tỷ lệ</th>
                  </tr>
                </thead>
                <tbody>${ptmRows}</tbody>
              </table>
            </div>
          ` : ""}
        </div>
      </section>

      <section class="wk-zone-box wk-zone-emerald">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Sản lượng Tháng ${_esc(kpi.cal_month_label || "")} &amp; Dự phóng Tháng theo 8 trạm</h2>
            <p class="wk-zone-sub">Ngày công dương lịch: ${_fmtDec(kpi.cal_wd_elapsed, 1)} / ${_fmtDec(kpi.cal_wd_std, 0)} ngày</p>
          </div>
        </div>
        <div class="wk-zone-body">
          <div class="wk-table-wrap">
            <table class="wk-tbl">
              <thead>
                <tr>
                  <th>Trạm</th>
                  <th class="num">SL Thực tế</th>
                  <th class="num">Mục tiêu</th>
                  <th class="num">Hoàn thành</th>
                  <th class="num wk-col-sep">TB ngày</th>
                  <th class="num">Dự phóng</th>
                  <th class="num">Tỷ lệ DP</th>
                </tr>
              </thead>
              <tbody>
                ${mpRows}
                <tr class="wk-row-total">
                  <td>Toàn quốc</td>
                  <td class="num">${_fmtInt(mpTot.actual)}</td>
                  <td class="num">${_fmtInt(mpTot.target)}</td>
                  <td class="num">${_pillPct(mpTot.pct_achieved, 100, 80)}</td>
                  <td class="num wk-col-sep">${_fmtDec(mpTot.avg_per_day, 1)}</td>
                  <td class="num">${_fmtInt(mpTot.projected)}</td>
                  <td class="num">${_pillPct(mpTot.pct_projected, 100, 80)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    `;
  }

  /* ==================== TAB 2: PHIẾU ĐÃ TRẢ ==================== */
  function renderFrtLedger(frt) {
    if (!W_STATE.frtLedgerOpen) return "";
    const prev = frt.ledger_prev_year || { year: 2025, weeks: [] };
    const cur = frt.ledger_current_year || { year: 2026, weeks: [] };
    const maxLen = Math.max((prev.weeks || []).length, (cur.weeks || []).length);
    let rowsHtml = "";
    for (let i = 0; i < maxLen; i++) {
      const p = (prev.weeks || [])[i];
      const c = (cur.weeks || [])[i];
      rowsHtml += `<tr>
        <td class="ctr">${p ? "W" + _esc(p.week_key) : "—"}</td>
        <td class="num">${p ? _fmtInt(p.total) : "—"}</td>
        <td class="num">${p ? _fmtInt(p.ontime) : "—"}</td>
        <td class="num">${p ? _fmtInt(p.late) : "—"}</td>
        <td class="num ${p ? _slaTier(p.ontime_pct, frt.target_pct || 95).wkPct : ""}">${p ? _fmtPct(p.ontime_pct) : "—"}</td>
        <td class="ctr" style="border-left:2px solid #CBD5E1;">${c ? "W" + _esc(c.week_key) : "—"}</td>
        <td class="num">${c ? _fmtInt(c.total) : "—"}</td>
        <td class="num">${c ? _fmtInt(c.ontime) : "—"}</td>
        <td class="num">${c ? _fmtInt(c.late) : "—"}</td>
        <td class="num ${c ? _slaTier(c.ontime_pct, frt.target_pct || 95).wkPct : ""}">${c ? _fmtPct(c.ontime_pct) : "—"}</td>
      </tr>`;
    }
    return `
      <div class="wk-card" style="margin-top:8px;border-color:#93C5FD;">
        <div class="wk-card-head">
          <h4 class="wk-card-title">Sổ lũy kế đúng hạn FPT Shop từng tuần (${_esc(prev.year)} vs ${_esc(cur.year)})</h4>
          <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleFrtLedger()">Đóng sổ</button>
        </div>
        <div class="wk-table-wrap" style="max-height:380px;overflow-y:auto;">
          <table class="wk-tbl wk-dense">
            <thead>
              <tr>
                <th colspan="5" class="ctr">Năm ${_esc(prev.year)} (Lũy kế: ${_fmtPct(prev.ontime_pct)})</th>
                <th colspan="5" class="ctr" style="border-left:2px solid #CBD5E1;">Năm ${_esc(cur.year)} (Lũy kế: ${_fmtPct(cur.ontime_pct)})</th>
              </tr>
              <tr>
                <th class="ctr">Tuần</th><th class="num">SL</th><th class="num">Đúng hạn</th><th class="num">Trễ</th><th class="num">Tỷ lệ</th>
                <th class="ctr" style="border-left:2px solid #CBD5E1;">Tuần</th><th class="num">SL</th><th class="num">Đúng hạn</th><th class="num">Trễ</th><th class="num">Tỷ lệ</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderFrtEditor(frt) {
    if (!W_STATE.frtEditorOpen) return "";
    const allTickets = Array.isArray(frt.tickets) ? frt.tickets.slice() : [];
    const q = (W_STATE.frtSearch || "").trim().toLowerCase();
    const filtered = allTickets.filter((t) => {
      if (W_STATE.frtFilter === "late" && Number(t.is_late_effective) !== 1) return false;
      if (W_STATE.frtFilter === "ontime" && Number(t.is_late_effective) !== 0) return false;
      if (q) {
        const hay = `${t.so_phieu || ""} ${t.mien_frt || ""} ${t.tram_norm || ""} ${t.manager_note || ""} ${t.cause_group || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    // Pin late / overridden / noted tickets to top
    filtered.sort((a, b) => {
      const pa = (Number(a.is_late_effective) === 1 ? 4 : 0) + (Number(a.manual_override) === 1 ? 2 : 0) + (a.manager_note ? 1 : 0);
      const pb = (Number(b.is_late_effective) === 1 ? 4 : 0) + (Number(b.manual_override) === 1 ? 2 : 0) + (b.manager_note ? 1 : 0);
      if (pb !== pa) return pb - pa;
      return String(a.so_phieu || "").localeCompare(String(b.so_phieu || ""));
    });

    const limit = W_STATE.frtShowAll ? filtered.length : 50;
    const shown = filtered.slice(0, limit);
    const lateCount = allTickets.filter((t) => Number(t.is_late_effective) === 1).length;
    const ontimeCount = allTickets.length - lateCount;

    const rowsHtml = shown.map((t) => {
      const spId = String(t.so_phieu || "").replace(/[^a-zA-Z0-9_-]/g, "_");
      const effLate = Number(t.is_late_effective) === 1 ? "1" : "0";
      const causeOpts = FRT_CAUSE_OPTIONS.map((c) => `<option value="${_esc(c)}" ${(t.cause_group || "") === c ? "selected" : ""}>${c || "— Chọn —"}</option>`).join("");
      return `
        <tr style="${effLate === "1" ? "background:#FDF2F2;" : ""}">
          <td><strong>${_esc(t.so_phieu)}</strong></td>
          <td>${_esc(t.mien_frt || "—")}</td>
          <td>${_esc(_shortSt(t.tram_norm || t.tram_fplus_raw || "—"))}</td>
          <td><span class="wk-badge ${String(t.trang_thai_goc || "").toLowerCase().includes("trễ") ? "wk-b-red" : "wk-b-green"}">${_esc(t.trang_thai_goc || "—")}</span></td>
          <td>
            <select id="frt_eff_${spId}" class="wk-select" style="padding:3px 6px;font-size:11px;">
              <option value="0" ${effLate === "0" ? "selected" : ""}>Đúng hạn / Không trễ</option>
              <option value="1" ${effLate === "1" ? "selected" : ""}>Trễ hạn</option>
            </select>
          </td>
          <td>
            <select id="frt_cause_${spId}" class="wk-select" style="padding:3px 6px;font-size:11px;">${causeOpts}</select>
          </td>
          <td>
            <input type="text" id="frt_note_${spId}" class="wk-input" style="width:100%;min-width:160px;padding:3px 6px;font-size:11px;"
              value="${_esc(t.manager_note || "")}" placeholder="Nhập ghi chú giải trình..." />
          </td>
          <td class="ctr">
            <button type="button" class="wk-btn wk-btn-primary wk-btn-sm"
              onclick="window.FPlusWeeklyView.saveFrtTicket(${Number(frt.year)}, ${Number(frt.week)}, '${_esc(t.so_phieu)}', '${spId}')">Lưu</button>
          </td>
        </tr>
      `;
    }).join("");

    return `
      <div class="wk-card" style="margin-top:8px;border-color:#93C5FD;">
        <div class="wk-card-head">
          <div>
            <h4 class="wk-card-title">Quản lý trạng thái & Giải trình phiếu FPT Shop (${_esc(frt.week_label)})</h4>
            <p class="wk-card-sub">Phiếu trễ / đã giải trình được ghim lên đầu. Lưu xong 3 bảng FRT & Sổ lũy kế sẽ cập nhật tức thì.</p>
          </div>
          <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleFrtEditor()">Thu gọn</button>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;">
          <div class="wk-chip-bar">
            <button type="button" class="wk-chip ${W_STATE.frtFilter === "all" ? "active" : ""}" onclick="window.FPlusWeeklyView.setFrtFilter('all')">Tất cả (${allTickets.length})</button>
            <button type="button" class="wk-chip ${W_STATE.frtFilter === "late" ? "active" : ""}" onclick="window.FPlusWeeklyView.setFrtFilter('late')">Đang tính trễ (${lateCount})</button>
            <button type="button" class="wk-chip ${W_STATE.frtFilter === "ontime" ? "active" : ""}" onclick="window.FPlusWeeklyView.setFrtFilter('ontime')">Đã loại trừ / Đúng hạn (${ontimeCount})</button>
          </div>
          <input type="search" class="wk-input" style="min-width:220px;flex:1;max-width:340px;"
            value="${_esc(W_STATE.frtSearch)}" placeholder="Tìm mã phiếu, miền, trạm..."
            oninput="window.FPlusWeeklyView.setFrtSearch(this.value)" />
        </div>
        <div class="wk-table-wrap" style="max-height:460px;overflow-y:auto;">
          <table class="wk-tbl wk-dense">
            <thead>
              <tr>
                <th>Mã phiếu</th><th>Miền</th><th>Trạm</th><th>Trạng thái gốc</th>
                <th>Trạng thái hiệu lực</th><th>Nhóm nguyên nhân</th><th>Ghi chú giải trình</th><th class="ctr">Thao tác</th>
              </tr>
            </thead>
            <tbody>${rowsHtml || `<tr><td colspan="8" class="ctr">Không có phiếu phù hợp bộ lọc.</td></tr>`}</tbody>
          </table>
        </div>
        ${filtered.length > limit ? `<div style="margin-top:8px;text-align:center;">
          <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.showAllFrtTickets()">Hiển thị toàn bộ ${filtered.length} phiếu</button>
        </div>` : ""}
      </div>
    `;
  }

  function _hmCls(val, targetPct) {
    return _slaTier(val, targetPct).wkHm;
  }

  function renderSlaCompareCollapsible(compareData, target5, target7) {
    if (!W_STATE.slaCompareOpen) return "";
    const cmp = compareData || { rows: [], total: {} };
    const wPrev = cmp.w_prev_label || "W-1";
    const wCur = cmp.w_cur_label || "W";
    const rowsHtml = (cmp.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(_shortSt(r.tram))}</strong></td>
        <td class="num">${_fmtPct(r.w_prev_le5)}</td>
        <td class="num ${_slaTier(r.w_cur_le5, target5).wkPct}">${_fmtPct(r.w_cur_le5)}</td>
        <td class="num">${_fmtDeltaBadge(r.diff_le5_pp, "", false, true)}</td>
        <td class="num" style="border-left:1.5px solid #CBD5E1;">${_fmtPct(r.w_prev_le7)}</td>
        <td class="num ${_slaTier(r.w_cur_le7, target7).wkPct}">${_fmtPct(r.w_cur_le7)}</td>
        <td class="num">${_fmtDeltaBadge(r.diff_le7_pp, "", false, true)}</td>
      </tr>
    `).join("");
    const t = cmp.total || {};
    return `
      <div class="wk-subcard" style="margin-top:4px;">
        <div class="wk-subcard-title">
          <span>Bảng so sánh tuần trước theo 8 trạm (${_esc(wPrev)} vs ${_esc(wCur)})</span>
          <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleSlaCompare()">Thu gọn</button>
        </div>
        <div class="wk-table-wrap wk-mobile-card-wrap">
          <table class="wk-tbl wk-dense wk-mobile-card">
            <thead>
              <tr>
                <th>Trạm</th>
                <th class="num wk-th-prev">≤5N (${_esc(wPrev)})</th>
                <th class="num wk-th-cur">≤5N (${_esc(wCur)})</th>
                <th class="num">±đ% (≤5N)</th>
                <th class="num wk-th-prev" style="border-left:1.5px solid #CBD5E1;">≤7N (${_esc(wPrev)})</th>
                <th class="num wk-th-cur">≤7N (${_esc(wCur)})</th>
                <th class="num">±đ% (≤7N)</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
              <tr class="wk-row-total">
                <td>Toàn quốc</td>
                <td class="num">${_fmtPct(t.w_prev_le5)}</td>
                <td class="num">${_fmtPct(t.w_cur_le5)}</td>
                <td class="num">${_fmtDeltaBadge(t.diff_le5_pp, "", false, true)}</td>
                <td class="num" style="border-left:1.5px solid #93C5FD;">${_fmtPct(t.w_prev_le7)}</td>
                <td class="num">${_fmtPct(t.w_cur_le7)}</td>
                <td class="num">${_fmtDeltaBadge(t.diff_le7_pp, "", false, true)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderSlaMatrixBlock(title, compareData, matrixData, modeKey, stations) {
    const isLe5 = modeKey === "le5";
    const targetPct = _num(matrixData && matrixData.target_pct, isLe5 ? 90 : 97);

    const mRows = ((matrixData && matrixData.months) || []).map((m) => `
      <tr>
        <td><strong>${_esc(m.label)}</strong></td>
        ${stations.map((st) => {
          const val = m.by_station ? m.by_station[st] : null;
          return `<td class="num ${_hmCls(val, targetPct)}">${_renderSlaDotCell(val, targetPct)}</td>`;
        }).join("")}
        <td class="num ${_hmCls(m.overall, targetPct)}">${_renderSlaDotCell(m.overall, targetPct, true)}</td>
      </tr>
    `).join("");

    return `
      <div class="wk-subcard">
        <div class="wk-subcard-title">
          <span>${_esc(title)} — Ma trận 12 tháng × 8 trạm (Mục tiêu ${_fmtDec(targetPct, 0)}%)</span>
          <span class="wk-legend-row" style="font-size:12px;">
            <span class="wk-legend-item"><span class="wk-dot" style="background:#1B8C57;"></span>Đạt (≥${_fmtDec(targetPct, 0)}%)</span>
            <span class="wk-legend-item"><span class="wk-dot" style="background:#D97706;"></span>Sát ngưỡng (${_fmtDec(targetPct - 5, 0)}–&lt;${_fmtDec(targetPct, 0)}%)</span>
            <span class="wk-legend-item"><span class="wk-dot" style="background:#C2413A;"></span>Dưới chuẩn (&lt;${_fmtDec(targetPct - 5, 0)}%)</span>
          </span>
        </div>
        <div class="wk-table-wrap wk-mobile-card-wrap">
          <table class="wk-tbl wk-dense wk-mobile-card">
            <thead>
              <tr>
                <th>Tháng ${_esc((matrixData && matrixData.year) || "")}</th>
                ${stations.map((st) => `<th class="num">${_esc(_shortSt(st))}</th>`).join("")}
                <th class="num wk-th-cur">Trung bình</th>
              </tr>
            </thead>
            <tbody>
              ${mRows}
              <tr class="wk-row-total">
                <td>Lũy kế</td>
                ${stations.map((st) => {
                  const v = matrixData && matrixData.ytd_by_station ? matrixData.ytd_by_station[st] : null;
                  return `<td class="num ${_hmCls(v, targetPct)}">${_renderSlaDotCell(v, targetPct, true)}</td>`;
                }).join("")}
                <td class="num ${_hmCls(matrixData && matrixData.ytd_overall, targetPct)}">${_renderSlaDotCell(matrixData && matrixData.ytd_overall, targetPct, true)}</td>
              </tr>
              <tr class="wk-row-target">
                <td>Mục tiêu năm</td>
                ${stations.map(() => `<td class="num">${_fmtDec(targetPct, 0)}%</td>`).join("")}
                <td class="num">${_fmtDec(targetPct, 0)}%</td>
              </tr>
              <tr class="wk-row-sub">
                <td>Chênh mục tiêu</td>
                ${stations.map((st) => `<td class="num">${_fmtDeltaBadge(matrixData && matrixData.diff_by_station && matrixData.diff_by_station[st], "", false, true)}</td>`).join("")}
                <td class="num">${_fmtDeltaBadge(matrixData && matrixData.diff_overall, "", false, true)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderBucketTable(title, bucketObj) {
    const b = bucketObj || { rows: [], total: {} };
    const rowsHtml = (b.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(_shortSt(r.tram))}</strong></td>
        <td class="num">${_fmtInt(r.le5)} <span class="wk-zero">(${_fmtDec(r.pct_le5, 1)}%)</span></td>
        <td class="num">${_fmtInt(r.d5_7)} <span class="wk-zero">(${_fmtDec(r.pct_5_7, 1)}%)</span></td>
        <td class="num">${_fmtInt(r.gt7)} <span class="wk-zero">(${_fmtDec(r.pct_gt7, 1)}%)</span></td>
        <td class="num"><strong>${_fmtInt(r.total)}</strong></td>
      </tr>
    `).join("");
    const t = b.total || {};
    return `
      <div class="wk-subcard">
        <div class="wk-subcard-title">${_esc(title)}</div>
        <div class="wk-table-wrap wk-mobile-card-wrap">
          <table class="wk-tbl wk-dense wk-mobile-card">
            <thead>
              <tr><th>Trạm</th><th class="num">≤5 ngày</th><th class="num">5–7 ngày</th><th class="num">&gt;7 ngày</th><th class="num">Tổng</th></tr>
            </thead>
            <tbody>
              ${rowsHtml}
              <tr class="wk-row-total">
                <td>Toàn quốc</td>
                <td class="num">${_fmtInt(t.le5)} (${_fmtDec(t.pct_le5, 1)}%)</td>
                <td class="num">${_fmtInt(t.d5_7)} (${_fmtDec(t.pct_5_7, 1)}%)</td>
                <td class="num">${_fmtInt(t.gt7)} (${_fmtDec(t.pct_gt7, 1)}%)</td>
                <td class="num">${_fmtInt(t.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderSec2Returned(d) {
    const s2 = d.sec2_returned || {};
    const frt = s2.frt || {};
    const sla = s2.sla || {};
    const nlxl = s2.nlxl || {};
    const stations = getStations(null, d);
    const meta = d.meta || {};

    const frtTot = frt.week_total || {};
    const frtYtd = frt.ytd_summary || {};
    const cmpTot = (sla.compare_w_prev && sla.compare_w_prev.total) || {};
    const nlTot = (nlxl.compare_w_prev && nlxl.compare_w_prev.total) || {};
    const target5 = _num(sla.fast_target_pct, 90);
    const target7 = _num(sla.std_target_pct, 97);

    const wkLabel = meta.short_week_label || frt.week_label || "";
    let monthLabel = (d.sec1_volume && d.sec1_volume.kpi_cards && d.sec1_volume.kpi_cards.cal_month_label) || "";
    if (!monthLabel && meta.week_end && String(meta.week_end).length >= 7) {
      const parts = String(meta.week_end).split("-");
      monthLabel = `${parts[1]}/${parts[0]}`;
    }

    // Khối C: NLXL compare (default collapse all KTV)
    const nlCmp = nlxl.compare_w_prev || { stations: [], total: {} };
    const nlCmpStations = nlCmp.stations || [];
    const nlCmpAnyOpen = nlCmpStations.some((st) => !!W_STATE.nlxlCmpExpanded[st.tram]);
    const nlCmpRows = nlCmpStations.map((st) => {
      const isOpen = !!W_STATE.nlxlCmpExpanded[st.tram];
      const ktvList = Array.isArray(st.ktv_rows) ? st.ktv_rows : [];
      const stEsc = _esc(st.tram).replace(/'/g, "\\'");
      const stRow = `
        <tr class="wk-row-parent wk-collapsible-row" onclick="window.FPlusWeeklyView.toggleNlxlCmpStation('${stEsc}')">
          <td><span class="wk-expand-arrow">${isOpen ? "▾" : "▸"}</span>${_esc(st.tram)} <span class="wk-zero" style="font-weight:500;">(${ktvList.length} KTV)</span></td>
          <td class="num">${_fmtInt(st.at_prev)} / ${_fmtInt(st.total_prev)}</td>
          <td class="num">${_fmtPct(st.pct_at_prev)}</td>
          <td class="num">${_fmtInt(st.at_cur)} / ${_fmtInt(st.total_cur)}</td>
          <td class="num">${_fmtPct(st.pct_at_cur)}</td>
          <td class="num">${_fmtDeltaBadge(st.diff_at_pp, "", false, true)}</td>
        </tr>
      `;
      const ktvRows = isOpen
        ? ktvList.map((k) => `
            <tr class="wk-row-child">
              <td>↳ ${_esc(k.ktv)}</td>
              <td class="num">${_fmtInt(k.at_prev)} / ${_fmtInt(k.total_prev)}</td>
              <td class="num">${_fmtPct(k.pct_at_prev)}</td>
              <td class="num">${_fmtInt(k.at_cur)} / ${_fmtInt(k.total_cur)}</td>
              <td class="num">${_fmtPct(k.pct_at_cur)}</td>
              <td class="num">${_fmtDeltaBadge(k.diff_at_pp, "", false, true)}</td>
            </tr>
          `).join("")
        : "";
      return stRow + ktvRows;
    }).join("");

    // Khối C: Vendor detail (default collapse all KTV)
    const vd = nlxl.vendor_detail || { vendor_cols: [], stations: [], total: {} };
    const vCols = vd.vendor_cols || [];
    const vdStations = vd.stations || [];
    const vdAnyOpen = vdStations.some((st) => !!W_STATE.nlxlVendorExpanded[st.tram]);
    const vdRows = vdStations.map((st) => {
      const isOpen = !!W_STATE.nlxlVendorExpanded[st.tram];
      const ktvList = Array.isArray(st.ktv_rows) ? st.ktv_rows : [];
      const stEsc = _esc(st.tram).replace(/'/g, "\\'");
      const stRow = `
        <tr class="wk-row-parent wk-collapsible-row" onclick="window.FPlusWeeklyView.toggleNlxlVendorStation('${stEsc}')">
          <td><span class="wk-expand-arrow">${isOpen ? "▾" : "▸"}</span>${_esc(st.tram)} <span class="wk-zero" style="font-weight:500;">(${ktvList.length} KTV)</span></td>
          <td class="num">${_fmtInt(st.at_station)}</td>
          ${vCols.map((vc) => `<td class="num">${_fmtZero(st.vendors && st.vendors[vc])}</td>`).join("")}
          <td class="num">${_fmtInt(st.total)}</td>
          <td class="num">${_fmtPct(st.pct_at_station)}</td>
        </tr>
      `;
      const ktvRows = isOpen
        ? ktvList.map((k) => `
            <tr class="wk-row-child">
              <td>↳ ${_esc(k.ktv)}</td>
              <td class="num">${_fmtInt(k.at_station)}</td>
              ${vCols.map((vc) => `<td class="num">${_fmtZero(k.vendors && k.vendors[vc])}</td>`).join("")}
              <td class="num">${_fmtInt(k.total)}</td>
              <td class="num">${_fmtPct(k.pct_at_station)}</td>
            </tr>
          `).join("")
        : "";
      return stRow + ktvRows;
    }).join("");
    const vdTot = vd.total || {};

    return `
      <div class="wk-kpi-grid">
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Tổng máy trả tuần</div>
          <div class="wk-kpi-val">${_fmtInt(cmpTot.total_cur)} <span style="font-size:13px;color:#64748B;">máy</span></div>
          <div class="wk-kpi-sub">Tuần trước: <strong>${_fmtInt(cmpTot.total_prev)}</strong> máy</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Đúng hạn toàn trình FPT Shop</div>
          <div class="wk-kpi-val ${_slaTier(frtTot.ontime_pct, frt.target_pct || 95).wkPct}">${_fmtPct(frtTot.ontime_pct, 2)}</div>
          <div class="wk-kpi-sub">Lũy kế ${_esc(frtYtd.year || "")}: <strong>${_fmtPct(frtYtd.ontime_pct, 2)}</strong> (MT ${_fmtDec(frt.target_pct || 95, 0)}%)</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Đúng hạn tại trạm (≤5N / ≤7N)</div>
          <div class="wk-kpi-val"><span class="${_slaTier(cmpTot.w_cur_le5, target5).wkPct}">${_fmtPct(cmpTot.w_cur_le5)}</span> <span style="font-size:14px;color:#64748B;">/</span> <span class="${_slaTier(cmpTot.w_cur_le7, target7).wkPct}">${_fmtPct(cmpTot.w_cur_le7)}</span></div>
          <div class="wk-kpi-sub">MT ${_fmtDec(target5, 0)}% / ${_fmtDec(target7, 0)}%</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Tỷ lệ xử lý tại trạm</div>
          <div class="wk-kpi-val">${_fmtPct(nlTot.pct_at_cur)}</div>
          <div class="wk-kpi-sub">${_fmtInt(nlTot.at_cur)} / ${_fmtInt(nlTot.total_cur)} máy · ${_fmtDeltaBadge(nlTot.diff_at_pp, "", false, true)}</div>
        </div>
      </div>

      <!-- PHẦN A: ĐÚNG HẠN TOÀN TRÌNH CHUỖI FPT SHOP -->
      <section class="wk-zone-box wk-zone-a">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Phần A — Đúng hạn toàn trình chuỗi FPT Shop (${_esc(frt.week_label || wkLabel)})</h2>
            <p class="wk-zone-sub">Toàn chuỗi tuần này: <strong>${_fmtPct(frtTot.ontime_pct, 2)}</strong> (${_fmtInt(frtTot.total)} trả · ${_fmtInt(frtTot.late)} trễ) · Mục tiêu ${_fmtDec(frt.target_pct || 95, 0)}%</p>
          </div>
          <button type="button" class="wk-btn wk-btn-primary wk-btn-sm" onclick="window.FPlusWeeklyView.toggleFrtEditor()">✏️ ${W_STATE.frtEditorOpen ? "Ẩn khung sửa phiếu" : "Xem / Sửa trạng thái & Ghi chú phiếu FPT Shop"}</button>
        </div>
        <div class="wk-zone-body">
          <div class="wk-frt-grid">
            <div class="wk-subcard">
              <div class="wk-subcard-title">
                <span>Đúng hạn theo 3 miền</span>
                <span class="wk-badge ${_slaTier(frtTot.ontime_pct, frt.target_pct || 95).wkBadge}">TQ ${_fmtDec(frtTot.ontime_pct, 2)}%</span>
              </div>
              ${renderFrtRegionBarChart(frt.by_region || [], frt.target_pct || 95)}
            </div>
            <div class="wk-subcard">
              <div class="wk-subcard-title"><span>Nguyên nhân trễ FPT Shop</span></div>
              ${renderFrtCauseDonutChart(frt.by_cause || [], frtTot.late)}
            </div>
            <div class="wk-subcard">
              <div class="wk-subcard-title"><span>Lũy kế năm ${_esc(frtYtd.year || "")}</span></div>
              ${renderFrtYtdProgressCard(frtYtd)}
            </div>
          </div>

          <div class="wk-subcard">
            <div class="wk-subcard-title">
              <span>Xu hướng sổ lũy kế từng tuần (${_esc((frt.ledger_prev_year && frt.ledger_prev_year.year) || 2025)} vs ${_esc((frt.ledger_current_year && frt.ledger_current_year.year) || 2026)})</span>
              <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleFrtLedger()">📋 ${W_STATE.frtLedgerOpen ? "Ẩn bảng số liệu từng tuần" : "Xem bảng số liệu từng tuần (2025 vs 2026)"}</button>
            </div>
            ${renderFrtLedgerLineChart(frt)}
          </div>

          ${renderFrtLedger(frt)}
          ${renderFrtEditor(frt)}
        </div>
      </section>

      <!-- PHẦN B: ĐÚNG HẠN TẠI TRẠM (MỐC ≤ 5 NGÀY & ≤ 7 NGÀY) -->
      <section class="wk-zone-box wk-zone-b">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Phần B — Đúng hạn tại trạm (Mốc ≤ 5 ngày &amp; ≤ 7 ngày)</h2>
            <p class="wk-zone-sub">Mục tiêu chuẩn: ≤5 ngày đạt <strong>${_fmtDec(target5, 0)}%</strong> · ≤7 ngày đạt <strong>${_fmtDec(target7, 0)}%</strong></p>
          </div>
          <div class="wk-chip-bar">
            <button type="button" class="wk-chip ${W_STATE.slaViewMode === "all" ? "active" : ""}" onclick="window.FPlusWeeklyView.setSlaViewMode('all')">Hiện cả 2 mốc</button>
            <button type="button" class="wk-chip ${W_STATE.slaViewMode === "le5" ? "active" : ""}" onclick="window.FPlusWeeklyView.setSlaViewMode('le5')">Mốc ≤5 ngày</button>
            <button type="button" class="wk-chip ${W_STATE.slaViewMode === "le7" ? "active" : ""}" onclick="window.FPlusWeeklyView.setSlaViewMode('le7')">Mốc ≤7 ngày</button>
          </div>
        </div>
        <div class="wk-zone-body">
          <div class="wk-subcard">
            <div class="wk-subcard-title">
              <span>Xu hướng Đúng hạn 4 tuần — Mốc ≤ 5 ngày &amp; ≤ 7 ngày (${_esc((sla.week_labels && sla.week_labels[0]) || "")} → ${_esc((sla.week_labels && sla.week_labels[sla.week_labels.length - 1]) || wkLabel)})</span>
              <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleSlaCompare()">${W_STATE.slaCompareOpen ? "▾ Ẩn bảng so sánh tuần trước theo 8 trạm" : "▸ Xem bảng so sánh tuần trước theo 8 trạm"}</button>
            </div>
            ${renderPairedBarLine4wChart(
              (sla.trend_4w || []).slice(-4).map((p) => ({
                label: p.label,
                leftVal: _num(p.pct_le5, 0),
                rightVal: _num(p.pct_le7, 0),
                delta: p.delta_le7_pp,
                lineVal: p.delta_le7_pp,
              })),
              {
                leftLabel: "% Đúng hạn ≤ 5 ngày",
                rightLabel: "% Đúng hạn ≤ 7 ngày",
                lineLabel: "Xu hướng ±đ% (≤ 7 ngày)",
                leftColor: "#94ADC7",
                rightColor: "#1677C8",
                lineColor: "#0F2A44",
                yMin: 50,
                yMax: 100,
                isPP: true,
                fmtVal: (v) => _fmtDec(v, 1) + "%",
                targets: [
                  { value: target5, label: "MT " + target5 + "%", color: "#64748B" },
                  { value: target7, label: "MT " + target7 + "%", color: "#0F2A44" },
                ],
              }
            )}
            ${renderSlaCompareCollapsible(sla.compare_w_prev, target5, target7)}
          </div>

          ${(W_STATE.slaViewMode === "all" || W_STATE.slaViewMode === "le5") ? renderSlaMatrixBlock("Mốc đúng hạn ≤5 ngày", sla.compare_w_prev || {}, sla.matrix_12m_le5 || {}, "le5", stations) : ""}
          ${(W_STATE.slaViewMode === "all" || W_STATE.slaViewMode === "le7") ? renderSlaMatrixBlock("Mốc đúng hạn ≤7 ngày", sla.compare_w_prev || {}, sla.matrix_12m_le7 || {}, "le7", stations) : ""}

          <div class="wk-grid-2">
            ${renderSlaBucketStackedChart(`Cơ cấu 3 mốc xử lý — Tuần ${wkLabel}`, sla.bucket_week)}
            ${renderSlaBucketStackedChart(`Cơ cấu 3 mốc xử lý — Tháng ${monthLabel || "hiện tại"}`, sla.bucket_month)}
          </div>

          <div>
            <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleSlaBucketTable()">${W_STATE.slaBucketTableOpen ? "▾ Ẩn bảng số lượng máy chi tiết" : "▸ Xem bảng số lượng máy chi tiết"}</button>
          </div>
          ${W_STATE.slaBucketTableOpen ? `
            <div class="wk-grid-2">
              ${renderBucketTable(`Số lượng máy 3 mốc — Tuần ${wkLabel}`, sla.bucket_week)}
              ${renderBucketTable(`Số lượng máy 3 mốc — Tháng ${monthLabel || "hiện tại"}`, sla.bucket_month)}
            </div>
          ` : ""}
        </div>
      </section>

      <!-- PHẦN C: NĂNG LỰC XỬ LÝ TẠI TRẠM & ĐỐI TÁC SỬA CHỮA -->
      <section class="wk-zone-box wk-zone-c">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Phần C — Năng lực xử lý tại trạm &amp; Đối tác sửa chữa</h2>
            <p class="wk-zone-sub">Toàn quốc tuần ${_esc(nlxl.w_cur_label || wkLabel)}: <strong>${_fmtPct(nlTot.pct_at_cur)}</strong> tự xử lý tại trạm (${_fmtInt(nlTot.at_cur)} / ${_fmtInt(nlTot.total_cur)} máy)</p>
          </div>
        </div>
        <div class="wk-zone-body">
          <div class="wk-subcard">
            <div class="wk-subcard-title"><span>Tỷ trọng Xử lý tại trạm vs Chuyển đối tác (8 trạm + Toàn quốc)</span></div>
            ${renderStackedCapacityChart(nlCmpStations, nlTot)}
          </div>

          <div class="wk-subcard">
            <div class="wk-subcard-title">
              <span>So sánh năng lực xử lý tại trạm (${_esc(nlxl.w_prev_label || "W-1")} vs ${_esc(nlxl.w_cur_label || "W")})</span>
              <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleAllNlxlCmp(${nlCmpAnyOpen ? "false" : "true"})">${nlCmpAnyOpen ? "Thu gọn KTV" : "Mở tất cả KTV"}</button>
            </div>
            <p class="wk-subcard-sub">Bấm vào dòng Trạm (▸/▾) để xem hoặc ẩn chi tiết từng Kỹ thuật viên.</p>
            <div class="wk-table-wrap wk-mobile-card-wrap">
              <table class="wk-tbl wk-dense wk-mobile-card">
                <thead>
                  <tr>
                    <th>Trạm / Kỹ thuật viên</th>
                    <th class="num wk-th-prev">Tại trạm / Tổng (${_esc(nlxl.w_prev_label || "W-1")})</th>
                    <th class="num wk-th-prev">Tỷ lệ ${_esc(nlxl.w_prev_label || "W-1")}</th>
                    <th class="num wk-th-cur">Tại trạm / Tổng (${_esc(nlxl.w_cur_label || "W")})</th>
                    <th class="num wk-th-cur">Tỷ lệ ${_esc(nlxl.w_cur_label || "W")}</th>
                    <th class="num">Tăng/Giảm</th>
                  </tr>
                </thead>
                <tbody>
                  ${nlCmpRows}
                  <tr class="wk-row-total">
                    <td>Toàn quốc</td>
                    <td class="num">${_fmtInt(nlTot.at_prev)} / ${_fmtInt(nlTot.total_prev)}</td>
                    <td class="num">${_fmtPct(nlTot.pct_at_prev)}</td>
                    <td class="num">${_fmtInt(nlTot.at_cur)} / ${_fmtInt(nlTot.total_cur)}</td>
                    <td class="num">${_fmtPct(nlTot.pct_at_cur)}</td>
                    <td class="num">${_fmtDeltaBadge(nlTot.diff_at_pp, "", false, true)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="wk-subcard">
            <div class="wk-subcard-title"><span>Cơ cấu Đối tác sửa chữa (NCC) theo từng trạm</span></div>
            ${renderVendorStackedChart(vd)}
          </div>

          <div class="wk-subcard">
            <div class="wk-subcard-title">
              <span>Bảng chi tiết số máy theo Đối tác (NCC) — Trạm &amp; Kỹ thuật viên</span>
              <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleAllNlxlVendor(${vdAnyOpen ? "false" : "true"})">${vdAnyOpen ? "Thu gọn KTV" : "Mở tất cả KTV"}</button>
            </div>
            <p class="wk-subcard-sub">Mặc định hiển thị cấp Trạm. Bấm vào dòng Trạm (▸/▾) để xổ chi tiết từng Kỹ thuật viên.</p>
            <div class="wk-table-wrap wk-mobile-card-wrap">
              <table class="wk-tbl wk-dense wk-mobile-card">
                <thead>
                  <tr>
                    <th>Trạm / Kỹ thuật viên</th>
                    <th class="num">Tại trạm</th>
                    ${vCols.map((vc) => `<th class="num">${_esc(vc)}</th>`).join("")}
                    <th class="num">Tổng</th>
                    <th class="num">% Tại trạm</th>
                  </tr>
                </thead>
                <tbody>
                  ${vdRows}
                  <tr class="wk-row-total">
                    <td>Toàn quốc</td>
                    <td class="num">${_fmtInt(vdTot.at_station)}</td>
                    ${vCols.map((vc) => `<td class="num">${_fmtZero(vdTot.vendors && vdTot.vendors[vc])}</td>`).join("")}
                    <td class="num">${_fmtInt(vdTot.total)}</td>
                    <td class="num">${_fmtPct(vdTot.pct_at_station)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  /* ==================== TAB 3: NĂNG SUẤT LAO ĐỘNG ==================== */
  function renderSec3Nsld(d) {
    const s3 = d.sec3_nsld || {};
    const dpRank = s3.dp_ranking || [];
    const ktvRank = s3.ktv_ranking || [];
    const dpPass = dpRank.filter((x) => _num(x.nsld_pct, 0) >= 100).length;
    const ktvPass = ktvRank.filter((x) => _num(x.pct, 0) >= 100).length;
    const avgDp = dpRank.length ? dpRank.reduce((a, b) => a + _num(b.nsld_pct, 0), 0) / dpRank.length : 0;
    const avgKtv = ktvRank.length ? ktvRank.reduce((a, b) => a + _num(b.pct, 0), 0) / ktvRank.length : 0;

    const isKtvChart = W_STATE.nsldChartMode !== "dp";
    const chartItems = isKtvChart
      ? ktvRank.slice().sort((a, b) => _num(b.pct, 0) - _num(a.pct, 0)).map((x) => ({
          label: `${x.staff} (${_shortSt(x.tram)})`,
          value: _num(x.pct, 0),
        }))
      : dpRank.slice().sort((a, b) => _num(b.nsld_pct, 0) - _num(a.nsld_pct, 0)).map((x) => ({
          label: `${x.staff_name} (${_shortSt(x.tram)})`,
          value: _num(x.nsld_pct, 0),
        }));

    const dpRows = (s3.dp_by_station || []).map((grp) => {
      const sum = grp.summary || {};
      const stRow = `
        <tr class="wk-row-parent">
          <td>${_esc(grp.tram)}</td>
          <td class="num">${_fmtInt(sum.intake_count)}</td>
          <td class="num">${_fmtInt(sum.returned_count)}</td>
          <td class="num wk-col-sep">${_fmtDec(sum.avg_per_day, 1)}</td>
          <td class="num">${_fmtDec(sum.norm, 0)}</td>
          <td class="num wk-col-sep">${_cellBarHtml(sum.pct, 100, 80)}</td>
        </tr>
      `;
      const staffRows = (grp.staff || []).map((st) => `
        <tr class="wk-row-child">
          <td>↳ ${_esc(st.staff_name)}${st.leave_days ? ` <span class="wk-pill-warn">Nghỉ ${_fmtDec(st.leave_days, 1)}N</span>` : ""}</td>
          <td class="num">${_fmtInt(st.intake_count)}</td>
          <td class="num">${_fmtInt(st.returned_count)}</td>
          <td class="num wk-col-sep">${_fmtDec(st.avg_per_day, 1)}</td>
          <td class="num">${_fmtDec(st.norm_day, 0)}</td>
          <td class="num wk-col-sep">${_cellBarHtml(st.nsld_pct, 100, 80)}</td>
        </tr>
      `).join("");
      return stRow + staffRows;
    }).join("");

    const ktvRows = (s3.ktv_by_station || []).map((grp) => {
      const sum = grp.summary || {};
      const stRow = `
        <tr class="wk-row-parent">
          <td>${_esc(grp.tram)}</td>
          <td class="num">${_fmtInt(sum.test_in_count)}</td>
          <td class="num">${_fmtDec(sum.test_out_points, 1)}</td>
          <td class="num wk-col-sep">${_fmtDec(sum.avg_per_ktv_day, 1)}</td>
          <td class="num">${_fmtDec(sum.norm, 0)}</td>
          <td class="num wk-col-sep">${_cellBarHtml(sum.pct, 100, 80)}</td>
        </tr>
      `;
      const staffRows = (grp.staff || []).map((st) => `
        <tr class="wk-row-child">
          <td>↳ ${_esc(st.staff)}${st.leave_days ? ` <span class="wk-pill-warn">Nghỉ ${_fmtDec(st.leave_days, 1)}N</span>` : ""}</td>
          <td class="num">${_fmtInt(st.test_in_count)}</td>
          <td class="num">${_fmtDec(st.test_out_points, 1)}</td>
          <td class="num wk-col-sep">${_fmtDec(st.avg_per_day, 1)}</td>
          <td class="num">${_fmtDec(st.norm, 0)}</td>
          <td class="num wk-col-sep">${_cellBarHtml(st.pct, 100, 80)}</td>
        </tr>
      `).join("");
      return stRow + staffRows;
    }).join("");

    return `
      <div class="wk-kpi-grid">
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Ngày công tuần</div>
          <div class="wk-kpi-val">${_fmtDec(s3.week_workdays, 1)} <span style="font-size:13px;color:#64748B;">ngày</span></div>
          <div class="wk-kpi-sub">Công chuẩn gốc: ${_fmtDec(s3.raw_week_workdays, 1)} ngày</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Điều phối đạt chuẩn (≥100%)</div>
          <div class="wk-kpi-val">${dpPass} <span style="font-size:13px;color:#64748B;">/ ${dpRank.length} NS</span></div>
          <div class="wk-kpi-sub">Trung bình: ${_pillPct(avgDp, 100, 80)}</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Kỹ thuật đạt chuẩn (≥100%)</div>
          <div class="wk-kpi-val">${ktvPass} <span style="font-size:13px;color:#64748B;">/ ${ktvRank.length} KTV</span></div>
          <div class="wk-kpi-sub">Trung bình: ${_pillPct(avgKtv, 100, 80)}</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Vạch chuẩn NSLĐ</div>
          <div class="wk-kpi-val">${_fmtDec(s3.target_pct || 100, 0)}%</div>
          <div class="wk-kpi-sub">Đã trừ ngày nghỉ phép của từng nhân sự</div>
        </div>
      </div>

      <section class="wk-zone-box wk-zone-a">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Xếp hạng % Năng suất lao động (Vạch đích 100%)</h2>
            <p class="wk-zone-sub">Đạt: ≥100% · Gần đạt: 80–99,9% · Cần tăng tốc: 60–79,9% · Rủi ro cao: &lt;60% (thanh giới hạn trần 120%)</p>
          </div>
          <div class="wk-chip-bar">
            <button type="button" class="wk-chip ${isKtvChart ? "active" : ""}" onclick="window.FPlusWeeklyView.setNsldChartMode('ktv')">Kỹ thuật (${ktvRank.length})</button>
            <button type="button" class="wk-chip ${!isKtvChart ? "active" : ""}" onclick="window.FPlusWeeklyView.setNsldChartMode('dp')">Điều phối (${dpRank.length})</button>
          </div>
        </div>
        <div class="wk-zone-body">
          ${renderHorizontalBarChart(chartItems, {
            limit: 25,
            target: 100,
            capMax: 120,
            targetLabel: "Chuẩn 100%",
            fmtVal: (v) => _fmtPct(v),
          })}
        </div>
      </section>

      <section class="wk-zone-box wk-zone-b">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Bảng chi tiết NSLĐ Điều phối &amp; Kỹ thuật theo 8 trạm</h2>
            <p class="wk-zone-sub">Hiển thị thanh nền tiến độ % NSLĐ trực tiếp trên từng nhân sự và trạm</p>
          </div>
        </div>
        <div class="wk-zone-body">
          <div class="wk-grid-2">
            <div class="wk-subcard">
              <div class="wk-subcard-title"><span>Năng suất Điều phối (theo 8 trạm)</span></div>
              <div class="wk-table-wrap">
                <table class="wk-tbl wk-dense">
                  <thead><tr><th>Trạm / Điều phối</th><th class="num">Nhận</th><th class="num">Trả</th><th class="num wk-col-sep">TB ngày</th><th class="num">Chuẩn</th><th class="num wk-col-sep">NSLĐ</th></tr></thead>
                  <tbody>${dpRows}</tbody>
                </table>
              </div>
            </div>
            <div class="wk-subcard">
              <div class="wk-subcard-title"><span>Năng suất Kỹ thuật (theo 8 trạm)</span></div>
              <div class="wk-table-wrap">
                <table class="wk-tbl wk-dense">
                  <thead><tr><th>Trạm / Kỹ thuật</th><th class="num">Test in</th><th class="num">Test out</th><th class="num wk-col-sep">TB ngày</th><th class="num">Chuẩn</th><th class="num wk-col-sep">NSLĐ</th></tr></thead>
                  <tbody>${ktvRows}</tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  /* ==================== TAB 4: TOP LINH KIỆN & MÃ LỖI ==================== */
  function renderSec4PartsErrors(d) {
    const s4 = d.sec4_parts_errors || {};
    const stations = getStations(s4, d);
    const te = s4.top_errors || { rows: [] };
    const tp = s4.top_parts || { rows: [] };
    const topErr0 = (te.rows || [])[0] || {};
    const topPart0 = (tp.rows || [])[0] || {};

    const partChartItems = (tp.rows || []).slice(0, 10).map((r) => ({
      label: r.part_name,
      value: _num(r.total, 0),
      share: r.share_pct,
    }));

    const errRows = (te.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(r.error_group)}</strong></td>
        ${stations.map((st) => `<td class="num">${_fmtZero(r.by_station && r.by_station[st])}</td>`).join("")}
        <td class="num wk-col-sep"><strong>${_fmtInt(r.total)}</strong></td>
        <td class="num">${_fmtPct(r.share_pct)}</td>
      </tr>
    `).join("");

    const partRows = (tp.rows || []).map((r, idx) => `
      <tr>
        <td><strong>${idx + 1}.</strong> ${_esc(r.part_name)}</td>
        ${stations.map((st) => `<td class="num">${_fmtZero(r.by_station && r.by_station[st])}</td>`).join("")}
        <td class="num wk-col-sep"><strong>${_fmtInt(r.total)}</strong></td>
        <td class="num">${_fmtPct(r.share_pct)}</td>
      </tr>
    `).join("");

    return `
      <div class="wk-kpi-grid">
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Tổng máy trả có mã lỗi</div>
          <div class="wk-kpi-val">${_fmtInt(te.denom_with_error)}</div>
          <div class="wk-kpi-sub">Tổng máy trả tuần: ${_fmtInt(te.total_returned)}</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Nhóm mã lỗi lớn nhất</div>
          <div class="wk-kpi-val" style="font-size:17px;">${_esc(topErr0.error_group || "—")}</div>
          <div class="wk-kpi-sub">${_fmtInt(topErr0.total)} máy (${_fmtPct(topErr0.share_pct)})</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Tổng linh kiện thực xuất</div>
          <div class="wk-kpi-val">${_fmtInt(tp.total_qty_all_parts)} <span style="font-size:13px;color:#64748B;">chiếc</span></div>
          <div class="wk-kpi-sub">Đơn hàng bán gắn phiếu trả tuần</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Linh kiện dùng nhiều nhất</div>
          <div class="wk-kpi-val" style="font-size:14px;line-height:1.3;">${_esc(topPart0.part_name || "—")}</div>
          <div class="wk-kpi-sub">${_fmtInt(topPart0.total)} chiếc (${_fmtPct(topPart0.share_pct)})</div>
        </div>
      </div>

      <section class="wk-zone-box wk-zone-a">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Top nhóm mã lỗi lớn nhất tuần</h2>
            <p class="wk-zone-sub">Biểu đồ tròn phân bổ tỷ trọng nhóm lỗi (gom các nhóm nhỏ &lt;3% vào lát Nhóm lỗi nhỏ khác)</p>
          </div>
          <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleSec4ErrMatrix()">${W_STATE.sec4ErrMatrixOpen ? "▾ Ẩn bảng ma trận 8 trạm" : "▸ Xem bảng ma trận 8 trạm — Top mã lỗi"}</button>
        </div>
        <div class="wk-zone-body">
          ${renderMultiSlicePieChart(te.rows || [], { total: te.denom_with_error })}
          ${_num(te.blank_error_count, 0) > 0 ? `<div class="wk-note-line">* Ghi chú: Có ${_fmtInt(te.blank_error_count)} phiếu trả chưa gắn mã lỗi.</div>` : ""}
          ${W_STATE.sec4ErrMatrixOpen ? `
            <div class="wk-table-wrap" style="margin-top:6px;">
              <table class="wk-tbl wk-dense">
                <thead>
                  <tr>
                    <th>Nhóm mã lỗi</th>
                    ${stations.map((st) => `<th class="num">${_esc(_shortSt(st))}</th>`).join("")}
                    <th class="num wk-col-sep">Tổng</th>
                    <th class="num">Tỷ lệ</th>
                  </tr>
                </thead>
                <tbody>${errRows}</tbody>
              </table>
            </div>
          ` : ""}
        </div>
      </section>

      <section class="wk-zone-box wk-zone-b">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Top 10 Linh kiện sử dụng nhiều nhất trong tuần</h2>
            ${tp.source_note ? `<p class="wk-zone-sub">${_esc(tp.source_note)}</p>` : ""}
          </div>
          <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleSec4PartMatrix()">${W_STATE.sec4PartMatrixOpen ? "▾ Ẩn bảng ma trận 8 trạm" : "▸ Xem bảng ma trận 8 trạm — Top 10 linh kiện"}</button>
        </div>
        <div class="wk-zone-body">
          ${renderHorizontalBarChart(partChartItems, {
            limit: 10,
            color: "#1677C8",
            fmtVal: (v, it) => `${_fmtInt(v)} (${_fmtPct(it.share)})`,
          })}
          ${W_STATE.sec4PartMatrixOpen ? `
            <div class="wk-table-wrap" style="margin-top:6px;">
              <table class="wk-tbl wk-dense">
                <thead>
                  <tr>
                    <th>Tên linh kiện</th>
                    ${stations.map((st) => `<th class="num">${_esc(_shortSt(st))}</th>`).join("")}
                    <th class="num wk-col-sep">Tổng</th>
                    <th class="num">Tỷ lệ</th>
                  </tr>
                </thead>
                <tbody>${partRows || `<tr><td colspan="${stations.length + 3}" class="ctr">Chưa có dữ liệu linh kiện xuất trong tuần.</td></tr>`}</tbody>
              </table>
            </div>
          ` : ""}
        </div>
      </section>
    `;
  }

  /* ==================== TAB 5: DOANH THU & LŨY KẾ ==================== */
  function renderPartnerRevTable(title, list, stations) {
    const rowsHtml = (list || []).map((grp) => {
      const pRow = `
        <tr class="wk-row-parent">
          <td>${_esc(grp.partner)}</td>
          ${stations.map((st) => `<td class="num">${_fmtMoneyCompact(grp.by_station && grp.by_station[st])}</td>`).join("")}
          <td class="num wk-col-sep">${_fmtMoney(grp.total)}</td>
          <td class="num">${_fmtPct(grp.share_pct)}</td>
        </tr>
      `;
      const cRows = (grp.children || []).map((ch) => `
        <tr class="wk-row-child">
          <td>↳ ${_esc(ch.label)}</td>
          ${stations.map((st) => `<td class="num">${_fmtMoneyCompact(ch.by_station && ch.by_station[st])}</td>`).join("")}
          <td class="num wk-col-sep">${_fmtMoney(ch.total)}</td>
          <td class="num">${_fmtPct(ch.share_pct)}</td>
        </tr>
      `).join("");
      return pRow + cRows;
    }).join("");

    return `
      <div class="wk-subcard" style="margin-top:6px;">
        <div class="wk-subcard-title"><span>${_esc(title)}</span></div>
        <div class="wk-table-wrap">
          <table class="wk-tbl wk-dense">
            <thead>
              <tr>
                <th>Đối tác / Loại hình</th>
                ${stations.map((st) => `<th class="num">${_esc(_shortSt(st))}</th>`).join("")}
                <th class="num wk-col-sep">Tổng</th>
                <th class="num">Tỷ lệ</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderSec5Revenue(d) {
    const s5 = d.sec5_revenue || {};
    const kpi = s5.kpi_cards || {};
    const stations = getStations(s5, d);
    const wLabels = (s5.week_labels || []).slice(-4);
    const trend4w = (s5.trend_4w || []).slice(-4);
    const selSt = W_STATE.chartStation.rev4w || "ALL";

    const pairedPts = trend4w.map((p, idx) => {
      if (selSt === "ALL") {
        const prevR = _isNum(p.prev_rev) ? Number(p.prev_rev) : (idx > 0 ? _num(trend4w[idx - 1].total, 0) : 0);
        return {
          label: p.label,
          leftVal: prevR,
          rightVal: _num(p.total, 0),
          delta: p.delta_pct,
        };
      }
      const val = _num(p.by_station && p.by_station[selSt], 0);
      const prevR = (p.prev_by_station && _isNum(p.prev_by_station[selSt]))
        ? Number(p.prev_by_station[selSt])
        : (idx > 0 ? _num(trend4w[idx - 1].by_station && trend4w[idx - 1].by_station[selSt], 0) : 0);
      const delta = prevR > 0 ? ((val - prevR) / prevR) * 100 : null;
      return { label: p.label, leftVal: prevR, rightVal: val, delta };
    });

    const chipBar = `<div class="wk-chip-bar">
      <button type="button" class="wk-chip ${selSt === "ALL" ? "active" : ""}" onclick="window.FPlusWeeklyView.setChartStation('rev4w','ALL')">Toàn quốc</button>
      ${stations.map((st) => `<button type="button" class="wk-chip ${selSt === st ? "active" : ""}" onclick="window.FPlusWeeklyView.setChartStation('rev4w','${_esc(st)}')">${_esc(_shortSt(st))}</button>`).join("")}
    </div>`;

    const t4w = s5.station_4w_table || { rows: [], total: {} };
    const t4wRows = (t4w.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(r.tram)}</strong></td>
        ${(r.weeks || []).slice(-4).map((v) => `<td class="num">${_fmtMoneyCompact(v)}</td>`).join("")}
        <td class="num wk-col-sep">${_fmtDeltaBadge(r.delta_pct)}</td>
        <td class="ctr">${renderSparkline(r.sparkline || r.weeks, "#1677C8")}</td>
      </tr>
    `).join("");
    const t4wTot = t4w.total || {};

    const mp = s5.month_projection || { rows: [], total: {} };
    const mpRows = (mp.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(r.tram)}</strong></td>
        <td class="num">${_fmtMoney(r.actual)}</td>
        <td class="num">${_fmtMoney(r.target)}</td>
        <td class="num">${_cellBarHtml(r.pct_achieved, 100, 80)}</td>
        <td class="num wk-col-sep">${_fmtMoney(r.avg_per_day)}</td>
        <td class="num">${_fmtMoney(r.projected)}</td>
        <td class="num">${_pillPct(r.pct_projected, 100, 80)}</td>
      </tr>
    `).join("");
    const mpTot = mp.total || {};

    const ytd = s5.ytd_and_52w || { rows: [], total: {} };
    const ytdRows = (ytd.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(r.tram)}</strong></td>
        <td class="num">${_fmtMoney(r.ytd_rev)}</td>
        <td class="num">${_fmtMoney(r.annual_target)}</td>
        <td class="num">${_cellBarHtml(r.pct_achieved, 100, 80)}</td>
        <td class="num wk-col-sep">${_fmtMoney(r.avg_per_week)}</td>
        <td class="num">${_fmtMoney(r.proj_52w)}</td>
        <td class="num">${_pillPct(r.pct_proj_52w, 100, 80)}</td>
      </tr>
    `).join("");
    const ytdTot = ytd.total || {};

    const beg = s5.by_error_group || { rows: [] };
    const begChartItems = (beg.rows || []).slice(0, 10).map((r) => ({
      label: r.error_group,
      value: _num(r.total, 0),
      share: r.share_pct,
    }));
    const begRows = (beg.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(r.error_group)}</strong></td>
        ${stations.map((st) => `<td class="num">${_fmtMoneyCompact(r.by_station && r.by_station[st])}</td>`).join("")}
        <td class="num wk-col-sep"><strong>${_fmtMoney(r.total)}</strong></td>
        <td class="num">${_fmtPct(r.share_pct)}</td>
      </tr>
    `).join("");

    const targetProgItems = [
      {
        label: `Tiến độ Doanh thu Tháng ${_esc(kpi.cal_month_label || "")}`,
        pct: _num(kpi.month_pct, 0),
        leftSub: `Thực tế: <strong>${_fmtMoney(kpi.month_rev)}</strong> / Mục tiêu: <strong>${_fmtMoney(kpi.month_target)}</strong>`,
        rightSub: `Dự phóng: <strong>${_fmtMoney(kpi.month_proj)}</strong> (${_fmtPct(kpi.month_proj_pct)})`,
      },
      {
        label: `Tiến độ Lũy kế Năm ${_esc(kpi.ytd_year || "")} (Tuần ${_esc(kpi.current_week_num || "")}/52)`,
        pct: _num(kpi.ytd_pct, 0),
        leftSub: `Lũy kế: <strong>${_fmtMoney(kpi.ytd_rev)}</strong> / Mục tiêu năm: <strong>${_fmtMoney(kpi.annual_target)}</strong>`,
        rightSub: `Dự phóng 52 tuần: <strong>${_fmtMoney(kpi.proj_52w)}</strong> (${_fmtPct(kpi.proj_52w_pct)})`,
      },
    ];

    return `
      <div class="wk-kpi-grid">
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Doanh thu tuần</div>
          <div class="wk-kpi-val">${_fmtMoney(kpi.week_rev)}</div>
          <div class="wk-kpi-sub">${_fmtDeltaBadge(kpi.week_delta_pct, "vs tuần trước")}</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Doanh thu Tháng ${_esc(kpi.cal_month_label || "")}</div>
          <div class="wk-kpi-val">${_fmtMoney(kpi.month_rev)}</div>
          <div class="wk-kpi-sub">${_pillPct(kpi.month_pct, 100, 80)} · MT ${_fmtMoney(kpi.month_target)}</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Dự phóng Tháng</div>
          <div class="wk-kpi-val">${_fmtMoney(kpi.month_proj)}</div>
          <div class="wk-kpi-sub">${_pillPct(kpi.month_proj_pct, 100, 80)} · TB ${_fmtMoney(kpi.month_avg_per_day)}/ngày</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Lũy kế năm ${_esc(kpi.ytd_year || "")} / MT Năm</div>
          <div class="wk-kpi-val">${_fmtMoney(kpi.ytd_rev)}</div>
          <div class="wk-kpi-sub">${_pillPct(kpi.ytd_pct, 100, 80)} · DP 52T: ${_fmtMoney(kpi.proj_52w)}</div>
        </div>
      </div>

      <section class="wk-zone-box wk-zone-emerald">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Xu hướng Doanh thu 4 tuần (${_esc(wLabels[0] || "")} → ${_esc(wLabels[wLabels.length - 1] || "")})</h2>
            <p class="wk-zone-sub">Đang xem: <strong>${selSt === "ALL" ? "Toàn quốc" : _esc(selSt)}</strong> · Cột đôi Tuần liền trước vs Tuần này + Đường % Tăng/Giảm</p>
          </div>
          ${chipBar}
        </div>
        <div class="wk-zone-body">
          ${renderPairedBarLine4wChart(pairedPts, {
            leftLabel: "Tuần liền trước",
            rightLabel: "Tuần này",
            lineLabel: "% Tăng / Giảm",
            leftColor: "#BFD4EA",
            rightColor: "#1677C8",
            lineColor: "#0F2A44",
            fmtVal: (v) => _fmtMoney(v),
          })}
          <div class="wk-subcard">
            <div class="wk-subcard-title"><span>Doanh thu 4 tuần liên tiếp theo 8 trạm</span></div>
            <div class="wk-table-wrap">
              <table class="wk-tbl">
                <thead>
                  <tr>
                    <th>Trạm</th>
                    ${wLabels.map((wl, idx) => `<th class="num ${idx === wLabels.length - 1 ? "wk-th-cur" : "wk-th-prev"}">${_esc(wl)}</th>`).join("")}
                    <th class="num wk-col-sep">% Tăng/Giảm</th>
                    <th class="ctr">Xu hướng</th>
                  </tr>
                </thead>
                <tbody>
                  ${t4wRows}
                  <tr class="wk-row-total">
                    <td>Toàn quốc</td>
                    ${(t4wTot.weeks || []).slice(-4).map((v) => `<td class="num">${_fmtMoney(v)}</td>`).join("")}
                    <td class="num wk-col-sep">${_fmtDeltaBadge(t4wTot.delta_pct)}</td>
                    <td class="ctr">${renderSparkline(t4wTot.weeks, "#0F2A44")}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section class="wk-zone-box wk-zone-a">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Tiến độ Mục tiêu Tháng ${_esc(kpi.cal_month_label || "")} &amp; Lũy kế Năm ${_esc(ytd.year || "")}</h2>
            <p class="wk-zone-sub">So sánh thực tế, dự phóng tháng và dự phóng 52 tuần theo 8 trạm</p>
          </div>
        </div>
        <div class="wk-zone-body">
          ${renderProgressBarList(targetProgItems, { good: 100, warn: 80 })}
          <div class="wk-subcard">
            <div class="wk-subcard-title"><span>Doanh thu Tháng ${_esc(kpi.cal_month_label || "")} &amp; Dự phóng Tháng</span></div>
            <div class="wk-table-wrap">
              <table class="wk-tbl">
                <thead>
                  <tr><th>Trạm</th><th class="num">Thực tế</th><th class="num">Mục tiêu</th><th class="num">Hoàn thành</th><th class="num wk-col-sep">TB ngày</th><th class="num">Dự phóng</th><th class="num">Tỷ lệ DP</th></tr>
                </thead>
                <tbody>
                  ${mpRows}
                  <tr class="wk-row-total">
                    <td>Toàn quốc</td>
                    <td class="num">${_fmtMoney(mpTot.actual)}</td>
                    <td class="num">${_fmtMoney(mpTot.target)}</td>
                    <td class="num">${_pillPct(mpTot.pct_achieved, 100, 80)}</td>
                    <td class="num wk-col-sep">${_fmtMoney(mpTot.avg_per_day)}</td>
                    <td class="num">${_fmtMoney(mpTot.projected)}</td>
                    <td class="num">${_pillPct(mpTot.pct_projected, 100, 80)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="wk-subcard">
            <div class="wk-subcard-title"><span>Lũy kế năm ${_esc(ytd.year || "")} &amp; Dự phóng 52 tuần (Tuần ${_esc(ytd.current_week_num || "")}/52)</span></div>
            <div class="wk-table-wrap">
              <table class="wk-tbl">
                <thead>
                  <tr><th>Trạm</th><th class="num">Lũy kế năm</th><th class="num">Mục tiêu năm</th><th class="num">% Hoàn thành</th><th class="num wk-col-sep">TB / tuần</th><th class="num">Dự phóng 52 tuần</th><th class="num">% Dự phóng</th></tr>
                </thead>
                <tbody>
                  ${ytdRows}
                  <tr class="wk-row-total">
                    <td>Toàn quốc</td>
                    <td class="num">${_fmtMoney(ytdTot.ytd_rev)}</td>
                    <td class="num">${_fmtMoney(ytdTot.annual_target)}</td>
                    <td class="num">${_pillPct(ytdTot.pct_achieved, 100, 80)}</td>
                    <td class="num wk-col-sep">${_fmtMoney(ytdTot.avg_per_week)}</td>
                    <td class="num">${_fmtMoney(ytdTot.proj_52w)}</td>
                    <td class="num">${_pillPct(ytdTot.pct_proj_52w, 100, 80)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section class="wk-zone-box wk-zone-c">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Cơ cấu Doanh thu theo Mã lỗi &amp; Loại hình dịch vụ</h2>
            <p class="wk-zone-sub">Biểu đồ trực quan Top doanh thu theo nhóm lỗi &amp; tỷ trọng 100% Loại hình dịch vụ</p>
          </div>
        </div>
        <div class="wk-zone-body">
          <div class="wk-subcard">
            <div class="wk-subcard-title">
              <span>Top Doanh thu tuần theo Nhóm mã lỗi</span>
              <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleSec5ErrMatrix()">${W_STATE.sec5ErrMatrixOpen ? "▾ Ẩn bảng ma trận 8 trạm" : "▸ Xem bảng ma trận 8 trạm"}</button>
            </div>
            ${renderHorizontalBarChart(begChartItems, {
              limit: 10,
              color: "#1677C8",
              fmtVal: (v, it) => `${_fmtMoney(v)} (${_fmtPct(it.share)})`,
            })}
            ${W_STATE.sec5ErrMatrixOpen ? `
              <div class="wk-table-wrap" style="margin-top:6px;">
                <table class="wk-tbl wk-dense">
                  <thead>
                    <tr>
                      <th>Nhóm mã lỗi</th>
                      ${stations.map((st) => `<th class="num">${_esc(_shortSt(st))}</th>`).join("")}
                      <th class="num wk-col-sep">Tổng</th>
                      <th class="num">Tỷ lệ</th>
                    </tr>
                  </thead>
                  <tbody>${begRows}</tbody>
                </table>
              </div>
            ` : ""}
          </div>

          <div class="wk-subcard">
            <div class="wk-subcard-title">
              <span>Cơ cấu Doanh thu tuần theo Loại hình dịch vụ</span>
              <div class="wk-chip-bar">
                <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleSec5PartnerWk()">${W_STATE.sec5PartnerWkOpen ? "▾ Ẩn bảng Tuần" : "▸ Bảng Đối tác Tuần"}</button>
                <button type="button" class="wk-btn wk-btn-sm" onclick="window.FPlusWeeklyView.toggleSec5PartnerMo()">${W_STATE.sec5PartnerMoOpen ? "▾ Ẩn bảng Tháng" : "▸ Bảng Đối tác Tháng"}</button>
              </div>
            </div>
            ${renderServiceTypeStackedBar(s5.partner_type_week || [], { fmtVal: (v) => _fmtMoney(v), unit: "" })}
            ${W_STATE.sec5PartnerWkOpen ? renderPartnerRevTable("Doanh thu Tuần theo Đối tác & Loại hình dịch vụ", s5.partner_type_week, stations) : ""}
            ${W_STATE.sec5PartnerMoOpen ? renderPartnerRevTable("Doanh thu Tháng dương lịch theo Đối tác & Loại hình dịch vụ", s5.partner_type_month, stations) : ""}
          </div>
        </div>
      </section>
    `;
  }

  /* ==================== TAB 6: TỒN KHO THU HỒI ==================== */
  function renderSec6Recovery(d) {
    const s6 = d.sec6_inventory_recovery || {};
    const fscCum = s6.fsc_cumulative || { rows: [], total: {} };
    const lkrCum = s6.lkr_cumulative || { rows: [], total: {} };
    const fscWk = s6.fsc_week || { stations: [], total_qty: 0, total_rev: 0 };
    const lkrWk = s6.lkr_week || { stations: [], total_qty: 0, total_rev: 0 };

    const fscTot = fscCum.total || {};
    const lkrTot = lkrCum.total || {};

    const _recPill = (pct) => {
      if (!_isNum(pct)) return `<span class="wk-pill-neu">—</span>`;
      const v = Number(pct);
      const tr = _planTier(v, 100);
      return `<span class="${tr.wkPill}"><span class="wk-dot" style="background:${tr.dot};"></span>${_fmtPct(v)} · ${_esc(tr.label)}</span>`;
    };

    const fscProgItems = (fscCum.rows || []).map((r) => ({
      label: `Nhóm FSC — ${r.tier}`,
      pct: _num(r.rev_recovery_pct, 0),
      leftSub: `Đã thu: <strong>${_fmtMoney(r.used_rev)}</strong> / Đầu kỳ: <strong>${_fmtMoney(r.init_cost)}</strong>`,
      rightSub: `SL đã dùng: <strong>${_fmtInt(r.used_qty)}</strong> / ${_fmtInt(r.init_qty)} (${_fmtPct(r.qty_recovery_pct)})`,
    }));

    const lkrProgItems = (lkrCum.rows || []).map((r) => ({
      label: r.batch_key,
      pct: _num(r.recovery_pct, 0),
      leftSub: `DT LK rã: <strong>${_fmtMoney(r.used_rev)}</strong> + Bán nguyên: <strong>${_fmtMoney(r.ban_nguyen)}</strong>`,
      rightSub: `Đầu kỳ: <strong>${_fmtMoney(r.init_cost)}</strong> · Tồn TK: ${_fmtInt(r.so_luong_ton_ref)}`,
    }));

    const fscCumRows = (fscCum.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(r.tier)}</strong></td>
        <td class="num">${_fmtInt(r.used_qty)}</td>
        <td class="num">${_fmtVnd(r.used_rev)}</td>
        <td class="num wk-col-sep">${_fmtInt(r.init_qty)}</td>
        <td class="num">${_fmtVnd(r.init_cost)}</td>
        <td class="num wk-col-sep">${_fmtPct(r.qty_recovery_pct)}</td>
        <td class="num">${_recPill(r.rev_recovery_pct)}</td>
      </tr>
    `).join("");

    const lkrCumRows = (lkrCum.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(r.batch_key)}</strong></td>
        <td class="num">${_fmtInt(r.used_qty)}</td>
        <td class="num">${_fmtVnd(r.used_rev)}</td>
        <td class="num">${_fmtVnd(r.ban_nguyen)}</td>
        <td class="num wk-col-sep">${_fmtVnd(r.init_cost)}</td>
        <td class="num">${_recPill(r.recovery_pct)}</td>
        <td class="num wk-col-sep">${_fmtInt(r.so_luong_ton_ref)}</td>
        <td class="num">${_fmtVnd(r.gia_nhap_ton_ref)}</td>
      </tr>
    `).join("");

    const fscWkRows = (fscWk.stations || []).map((st) => {
      const pRow = `<tr class="wk-row-parent"><td>${_esc(st.tram)}</td><td class="num">${_fmtInt(st.qty)}</td><td class="num">${_fmtVnd(st.rev)}</td></tr>`;
      const cRows = (st.items || []).map((it) => `<tr class="wk-row-child"><td>↳ ${_esc(it.part_name)}</td><td class="num">${_fmtInt(it.qty)}</td><td class="num">${_fmtVnd(it.rev)}</td></tr>`).join("");
      return pRow + cRows;
    }).join("");

    const lkrWkRows = (lkrWk.stations || []).map((st) => {
      const pRow = `<tr class="wk-row-parent"><td>${_esc(st.tram)}</td><td class="num">${_fmtInt(st.qty)}</td><td class="num">${_fmtVnd(st.rev)}</td></tr>`;
      const cRows = (st.items || []).map((it) => `<tr class="wk-row-child"><td>↳ ${_esc(it.batch_key)}</td><td class="num">${_fmtInt(it.qty)}</td><td class="num">${_fmtVnd(it.rev)}</td></tr>`).join("");
      return pRow + cRows;
    }).join("");

    return `
      <div class="wk-kpi-grid">
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">% Thu hồi giá trị FSC</div>
          <div class="wk-kpi-val ${_pctCls(fscTot.rev_recovery_pct, 100, 50)}">${_fmtPct(fscTot.rev_recovery_pct)}</div>
          <div class="wk-kpi-sub">Đã thu: ${_fmtMoney(fscTot.used_rev)} / ${_fmtMoney(fscTot.init_cost)}</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">% Thu hồi LK rã</div>
          <div class="wk-kpi-val ${_pctCls(lkrTot.recovery_pct, 100, 50)}">${_fmtPct(lkrTot.recovery_pct)}</div>
          <div class="wk-kpi-sub">LK dùng: ${_fmtMoney(lkrTot.used_rev)} + Bán nguyên: ${_fmtMoney(lkrTot.ban_nguyen)}</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">FSC dùng trong tuần</div>
          <div class="wk-kpi-val">${_fmtInt(fscWk.total_qty)} <span style="font-size:13px;color:#64748B;">chiếc</span></div>
          <div class="wk-kpi-sub">Doanh thu tuần: <strong>${_fmtVnd(fscWk.total_rev)}</strong></div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">LK rã dùng trong tuần</div>
          <div class="wk-kpi-val">${_fmtInt(lkrWk.total_qty)} <span style="font-size:13px;color:#64748B;">chiếc</span></div>
          <div class="wk-kpi-sub">Doanh thu tuần: <strong>${_fmtVnd(lkrWk.total_rev)}</strong></div>
        </div>
      </div>

      <section class="wk-zone-box wk-zone-emerald">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">1. Linh kiện FSC — Tiến độ &amp; Tổng hợp thu hồi lũy kế</h2>
            <p class="wk-zone-sub">Tổng thu hồi giá trị FSC: <strong>${_fmtPct(fscTot.rev_recovery_pct)}</strong></p>
          </div>
        </div>
        <div class="wk-zone-body">
          ${renderProgressBarList(fscProgItems, { good: 100, warn: 50 })}
          <div class="wk-table-wrap">
            <table class="wk-tbl">
              <thead>
                <tr><th>Nhóm FSC</th><th class="num">SL đã dùng</th><th class="num">DT thu hồi</th><th class="num wk-col-sep">SL đầu kỳ</th><th class="num">Giá trị đầu kỳ</th><th class="num wk-col-sep">% Thu hồi SL</th><th class="num">% Thu hồi GT</th></tr>
              </thead>
              <tbody>
                ${fscCumRows}
                <tr class="wk-row-total">
                  <td>Tổng FSC</td>
                  <td class="num">${_fmtInt(fscTot.used_qty)}</td>
                  <td class="num">${_fmtVnd(fscTot.used_rev)}</td>
                  <td class="num wk-col-sep">${_fmtInt(fscTot.init_qty)}</td>
                  <td class="num">${_fmtVnd(fscTot.init_cost)}</td>
                  <td class="num wk-col-sep">${_fmtPct(fscTot.qty_recovery_pct)}</td>
                  <td class="num">${_recPill(fscTot.rev_recovery_pct)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="wk-zone-box wk-zone-b">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">2. Linh kiện rã — Tiến độ &amp; Tổng hợp thu hồi từng lô</h2>
            <p class="wk-zone-sub">Thanh tiến độ giới hạn trần 120% · Nhãn 4 mức trạng thái (Đạt / Gần đạt / Cần tăng tốc / Rủi ro cao)</p>
          </div>
        </div>
        <div class="wk-zone-body">
          ${renderProgressBarList(lkrProgItems, { good: 100, warn: 50 })}
          <div class="wk-table-wrap">
            <table class="wk-tbl wk-dense">
              <thead>
                <tr><th>Lô linh kiện rã</th><th class="num">SL đã dùng</th><th class="num">DT LK rã</th><th class="num">Tiền bán nguyên</th><th class="num wk-col-sep">Giá trị đầu kỳ</th><th class="num">% Thu hồi</th><th class="num wk-col-sep">SL tồn TK</th><th class="num">Giá nhập tồn TK</th></tr>
              </thead>
              <tbody>
                ${lkrCumRows}
                <tr class="wk-row-total">
                  <td>Tổng LK rã</td>
                  <td class="num">${_fmtInt(lkrTot.used_qty)}</td>
                  <td class="num">${_fmtVnd(lkrTot.used_rev)}</td>
                  <td class="num">${_fmtVnd(lkrTot.ban_nguyen)}</td>
                  <td class="num wk-col-sep">${_fmtVnd(lkrTot.init_cost)}</td>
                  <td class="num">${_recPill(lkrTot.recovery_pct)}</td>
                  <td class="num wk-col-sep">${_fmtInt(lkrTot.so_luong_ton_ref)}</td>
                  <td class="num">${_fmtVnd(lkrTot.gia_nhap_ton_ref)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="wk-zone-box wk-zone-a">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">3. Chi tiết xuất dùng trong tuần (FSC &amp; LK rã)</h2>
          </div>
        </div>
        <div class="wk-zone-body">
          <div class="wk-grid-2">
            <div class="wk-subcard">
              <div class="wk-subcard-title"><span>Linh kiện FSC đã sử dụng trong tuần</span></div>
              <div class="wk-table-wrap">
                <table class="wk-tbl wk-dense">
                  <thead><tr><th>Trạm / Tên linh kiện</th><th class="num">SL</th><th class="num">Doanh thu</th></tr></thead>
                  <tbody>
                    ${fscWkRows || `<tr><td colspan="3" class="ctr">Không có linh kiện FSC sử dụng trong tuần.</td></tr>`}
                    <tr class="wk-row-total"><td>Tổng tuần</td><td class="num">${_fmtInt(fscWk.total_qty)}</td><td class="num">${_fmtVnd(fscWk.total_rev)}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div class="wk-subcard">
              <div class="wk-subcard-title"><span>Linh kiện rã đã sử dụng trong tuần</span></div>
              <div class="wk-table-wrap">
                <table class="wk-tbl wk-dense">
                  <thead><tr><th>Trạm / Lô LK rã</th><th class="num">SL</th><th class="num">Doanh thu</th></tr></thead>
                  <tbody>
                    ${lkrWkRows || `<tr><td colspan="3" class="ctr">Không có linh kiện rã sử dụng trong tuần.</td></tr>`}
                    <tr class="wk-row-total"><td>Tổng tuần</td><td class="num">${_fmtInt(lkrWk.total_qty)}</td><td class="num">${_fmtVnd(lkrWk.total_rev)}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  /* ==================== TAB 7: KHÔNG SỬA & ĐỒNG Ý GIÁ ==================== */
  function renderKksReasonTable(title, tableObj, stations, showBottomRates) {
    const rows = tableObj.rows || [];
    const hasPrev = rows.some((r) => _isNum(r.prev_share_pct));
    const bodyHtml = rows.map((r) => `
      <tr>
        <td>${_esc(r.reason)}</td>
        ${stations.map((st) => `<td class="num">${_fmtZero(r.by_station && r.by_station[st])}</td>`).join("")}
        <td class="num wk-col-sep"><strong>${_fmtInt(r.total)}</strong></td>
        <td class="num">${_fmtPct(r.share_pct)}</td>
        ${hasPrev ? `<td class="num wk-col-sep">${_fmtPct(r.prev_share_pct)}</td><td class="num">${_fmtDeltaBadge(r.diff_pp, "", true, true)}</td>` : ""}
      </tr>
    `).join("");

    const colSpanExtra = hasPrev ? 3 : 1;
    const kksDiff = (_isNum(tableObj.kks_rate_w) && _isNum(tableObj.kks_rate_prev))
      ? (Number(tableObj.kks_rate_w) - Number(tableObj.kks_rate_prev))
      : null;
    const kksCurCls = _sem() ? _sem().kksRateTier(tableObj.kks_rate_w).wkPct : _pctCls(tableObj.kks_rate_w, 35, 45, "lower");
    const kksPrevCls = _sem() ? _sem().kksRateTier(tableObj.kks_rate_prev).wkPct : _pctCls(tableObj.kks_rate_prev, 35, 45, "lower");
    const bottomHtml = showBottomRates ? `
      <tr class="wk-row-total">
        <td>Tỉ lệ KKS tuần này (Thuần dịch vụ)</td>
        <td colspan="${stations.length}" class="num">${_fmtInt(tableObj.total_kks_pure)} / ${_fmtInt(tableObj.denom_valid_w)} phiếu</td>
        <td class="num wk-col-sep ${kksCurCls}"><strong>${_fmtPct(tableObj.kks_rate_w)}</strong></td>
        <td colspan="${colSpanExtra}" class="num">${_fmtDeltaBadge(kksDiff, "vs tuần trước", true, true)}</td>
      </tr>
      <tr class="wk-row-sub">
        <td>Tỉ lệ KKS tuần trước (Thuần dịch vụ)</td>
        <td colspan="${stations.length}" class="num">Mẫu số tuần trước: ${_fmtInt(tableObj.denom_valid_prev)} phiếu</td>
        <td class="num wk-col-sep ${kksPrevCls}"><strong>${_fmtPct(tableObj.kks_rate_prev)}</strong></td>
        <td colspan="${colSpanExtra}"></td>
      </tr>
    ` : `
      <tr class="wk-row-total">
        <td>Tổng KKS (gồm Bảo hành)</td>
        <td colspan="${stations.length}" class="num">Trong đó BH loại trừ: ${_fmtInt(tableObj.warranty_excluded)} phiếu</td>
        <td class="num wk-col-sep"><strong>${_fmtInt(tableObj.total_kks_all)}</strong></td>
        <td colspan="${colSpanExtra}" class="num">100,0%</td>
      </tr>
    `;

    return `
      <div class="wk-subcard">
        <div class="wk-subcard-title"><span>${_esc(title)}</span></div>
        <div class="wk-table-wrap">
          <table class="wk-tbl wk-dense">
            <thead>
              <tr>
                <th>Lý do không sửa</th>
                ${stations.map((st) => `<th class="num">${_esc(_shortSt(st))}</th>`).join("")}
                <th class="num wk-col-sep">Tổng</th>
                <th class="num">Tỷ lệ tuần này</th>
                ${hasPrev ? `<th class="num wk-col-sep">Tuần trước</th><th class="num">Tăng/Giảm</th>` : ""}
              </tr>
            </thead>
            <tbody>
              ${bodyHtml}
              ${bottomHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderSec7Kks(d) {
    const s7 = d.sec7_kks || {};
    const stations = getStations(s7, d);
    const wLabels = (s7.week_labels || []).slice(-4);
    const trend4w = (s7.trend_4w || []).slice(-4);
    const t1 = s7.table1_pure_service || {};
    const t2 = s7.table2_full || {};
    const t3 = s7.table3_accept_4w || { rows: [], total: {} };
    const latestTr = trend4w[trend4w.length - 1] || {};
    const selSt = W_STATE.chartStation.accept4w || "ALL";

    let pairedPts = [];
    if (selSt === "ALL") {
      pairedPts = trend4w.map((p) => {
        const acc = _num(p.accept_rate_pct, 0);
        const kks = Math.max(0, 100 - acc);
        return {
          label: p.label,
          leftVal: acc,
          rightVal: kks,
          delta: p.accept_delta_pp,
          lineVal: p.accept_delta_pp,
        };
      });
    } else {
      const stRow = (t3.rows || []).find((r) => r.tram === selSt) || { weeks_pct: [] };
      const wp = (stRow.weeks_pct || []).slice(-4);
      pairedPts = wLabels.map((lbl, idx) => {
        const acc = _num(wp[idx], 0);
        const kks = Math.max(0, 100 - acc);
        const dpp = idx > 0 && _isNum(wp[idx]) && _isNum(wp[idx - 1])
          ? Number(wp[idx]) - Number(wp[idx - 1])
          : null;
        return { label: lbl, leftVal: acc, rightVal: kks, delta: dpp, lineVal: dpp };
      });
    }

    const chipBar = `<div class="wk-chip-bar">
      <button type="button" class="wk-chip ${selSt === "ALL" ? "active" : ""}" onclick="window.FPlusWeeklyView.setChartStation('accept4w','ALL')">Toàn quốc</button>
      ${stations.map((st) => `<button type="button" class="wk-chip ${selSt === st ? "active" : ""}" onclick="window.FPlusWeeklyView.setChartStation('accept4w','${_esc(st)}')">${_esc(_shortSt(st))}</button>`).join("")}
    </div>`;

    const acceptRows = (t3.rows || []).map((r) => `
      <tr>
        <td><strong>${_esc(r.tram)}</strong></td>
        ${(r.weeks_pct || []).slice(-4).map((v) => `<td class="num">${_pillPct(v, 60, 50)}</td>`).join("")}
        <td class="num wk-col-sep">${_fmtDeltaBadge(r.delta_pp, "", false, true)}</td>
        <td class="ctr">${renderSparkline(r.weeks_pct, "#1677C8")}</td>
      </tr>
    `).join("");
    const accTot = t3.total || {};
    const kksDiffTot = (_isNum(t1.kks_rate_w) && _isNum(t1.kks_rate_prev))
      ? (Number(t1.kks_rate_w) - Number(t1.kks_rate_prev))
      : null;

    return `
      <div class="wk-kpi-grid">
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Tỷ lệ Đồng ý giá tuần</div>
          <div class="wk-kpi-val ${_pctCls(latestTr.accept_rate_pct, 60, 50)}">${_fmtPct(latestTr.accept_rate_pct)}</div>
          <div class="wk-kpi-sub">${_fmtDeltaBadge(latestTr.accept_delta_pp, "vs tuần trước", false, true)}</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Tỷ lệ KKS (Thuần dịch vụ)</div>
          <div class="wk-kpi-val ${_sem() ? _sem().kksRateTier(t1.kks_rate_w).wkPct : _pctCls(t1.kks_rate_w, 35, 45, "lower")}">${_fmtPct(t1.kks_rate_w)}</div>
          <div class="wk-kpi-sub">${_fmtDeltaBadge(kksDiffTot, "vs tuần trước", true, true)}</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Số phiếu KKS thuần DV</div>
          <div class="wk-kpi-val">${_fmtInt(t1.total_kks_pure)}</div>
          <div class="wk-kpi-sub">Trên ${_fmtInt(t1.denom_valid_w)} phiếu dịch vụ</div>
        </div>
        <div class="wk-kpi">
          <div class="wk-kpi-lbl">Bảo hành loại trừ</div>
          <div class="wk-kpi-val">${_fmtInt(t2.warranty_excluded)}</div>
          <div class="wk-kpi-sub">Tổng KKS gồm BH: ${_fmtInt(t2.total_kks_all)} phiếu</div>
        </div>
      </div>

      <section class="wk-zone-box wk-zone-b">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Xu hướng Tỷ lệ Đồng ý giá 4 tuần (${_esc(wLabels[0] || "")} → ${_esc(wLabels[wLabels.length - 1] || "")})</h2>
            <p class="wk-zone-sub">Đang xem: <strong>${selSt === "ALL" ? "Toàn quốc" : _esc(selSt)}</strong> · Cột đôi % Đồng ý giá vs % Không sửa (KKS) + Đường ±đ% Đồng ý giá</p>
          </div>
          ${chipBar}
        </div>
        <div class="wk-zone-body">
          ${renderPairedBarLine4wChart(pairedPts, {
            leftLabel: "% Đồng ý giá (Khách sửa)",
            rightLabel: "% Không sửa (KKS)",
            lineLabel: "Biến động ±đ% Đồng ý giá",
            leftColor: "#1677C8",
            rightColor: "#BFD4EA",
            lineColor: "#0F2A44",
            yMin: 0,
            yMax: 100,
            isPP: true,
            fmtVal: (v) => _fmtDec(v, 1) + "%",
          })}
        </div>
      </section>

      <section class="wk-zone-box wk-zone-rose">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">Chi tiết Lý do Không sửa (KKS) &amp; Tỷ lệ Đồng ý giá theo 8 trạm</h2>
            <p class="wk-zone-sub">Quy ước màu: KKS giảm = Xanh (Tích cực), KKS tăng = Đỏ (Tiêu cực) · Đồng ý giá tăng = Xanh, giảm = Đỏ</p>
          </div>
        </div>
        <div class="wk-zone-body">
          ${renderKksReasonTable("Bảng 1 — Lý do Không sửa (Thuần dịch vụ — không gồm Bảo hành)", t1, stations, true)}
          ${renderKksReasonTable("Bảng 2 — Lý do Không sửa (Đầy đủ — gồm cả Bảo hành F.Plus & BH hãng)", t2, stations, false)}

          <div class="wk-subcard">
            <div class="wk-subcard-title"><span>Bảng 3 — Tỷ lệ Đồng ý giá 4 tuần theo 8 trạm &amp; Toàn quốc</span></div>
            <div class="wk-table-wrap">
              <table class="wk-tbl">
                <thead>
                  <tr>
                    <th>Trạm</th>
                    ${wLabels.map((wl, idx) => `<th class="num ${idx === wLabels.length - 1 ? "wk-th-cur" : "wk-th-prev"}">${_esc(wl)}</th>`).join("")}
                    <th class="num wk-col-sep">Tăng/Giảm</th>
                    <th class="ctr">Xu hướng</th>
                  </tr>
                </thead>
                <tbody>
                  ${acceptRows}
                  <tr class="wk-row-total">
                    <td>Toàn quốc</td>
                    ${(accTot.weeks_pct || []).slice(-4).map((v) => `<td class="num">${_pillPct(v, 60, 50)}</td>`).join("")}
                    <td class="num wk-col-sep">${_fmtDeltaBadge(accTot.delta_pp, "", false, true)}</td>
                    <td class="ctr">${renderSparkline(accTot.weeks_pct, "#0F2A44")}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  /* ==================== TAB 8: VẤN ĐỀ TỒN ĐỌNG ==================== */
  function renderSec8Summary(d) {
    const s8 = d.sec8_summary || {};
    const volLines = (s8.volume_summary_lines || []).map((it) => `
      <li>
        <span>${_esc(it.text)}</span>
        ${_fmtDeltaBadge(it.delta_pct)}
      </li>
    `).join("");

    const sla5Lines = (s8.sla_5d_lines || []).map((it) => `
      <li>
        <span>${_esc(it.text)}</span>
        ${_fmtDeltaBadge(it.diff_pp, "", false, true)}
      </li>
    `).join("");

    const sla7Lines = (s8.sla_7d_lines || []).map((it) => `
      <li>
        <span>${_esc(it.text)}</span>
        ${_fmtDeltaBadge(it.diff_pp, "", false, true)}
      </li>
    `).join("");

    return `
      <section class="wk-zone-box wk-zone-a">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">1. Biến động Sản lượng tuần ${_esc(s8.week_label || "")} so với ${_esc(s8.prev_week_label || "")}</h2>
            <p class="wk-zone-sub">Tự động tổng hợp theo 8 trạm trên toàn quốc</p>
          </div>
        </div>
        <div class="wk-zone-body">
          <ul class="wk-summary-list">${volLines}</ul>
        </div>
      </section>

      <section class="wk-zone-box wk-zone-amber">
        <div class="wk-zone-head">
          <div>
            <h2 class="wk-zone-title">2. Tình trạng trễ hạn &amp; Đúng hạn tại trạm (${_esc(s8.week_label || "")})</h2>
            <p class="wk-zone-sub">Tổng số ca trễ <strong>&gt; 7 ngày</strong> toàn quốc: <span class="${_sem() ? _sem().overdueCountTier(s8.late_gt7_total || 0).wkPill : ((s8.late_gt7_total || 0) > 0 ? "wk-pill-neg" : "wk-pill-pos")}" style="font-size:12px;">${_fmtInt(s8.late_gt7_total)} ca</span></p>
          </div>
          ${s8.note_updated_at ? `<span class="wk-pill-info">Cập nhật: ${_esc(s8.note_updated_at)}</span>` : ""}
        </div>
        <div class="wk-zone-body">
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:6px;">
            <div>
              <label for="wkSummaryLateText" style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:4px;">Phân tích 4 nhóm lý do trễ hạn (&gt; 7 ngày):</label>
              <textarea id="wkSummaryLateText" class="wk-textarea" rows="5" placeholder="Nhập 4 nhóm lý do trễ hạn...">${_esc(s8.late_breakdown_text || "")}</textarea>
            </div>
            <div>
              <label for="wkSummaryExtraNote" style="display:block;font-size:12px;font-weight:700;color:#334155;margin-bottom:4px;">Ghi chú / Đề xuất xử lý bổ sung:</label>
              <textarea id="wkSummaryExtraNote" class="wk-textarea" rows="3" placeholder="Nhập ghi chú tồn đọng cần báo cáo Ban Giám đốc...">${_esc(s8.extra_note || "")}</textarea>
            </div>
            <div>
              <button type="button" class="wk-btn wk-btn-primary" onclick="window.FPlusWeeklyView.saveSummaryNote(${Number(s8.year || 0)}, ${Number(s8.week || 0)})">💾 Lưu nhận xét tuần</button>
            </div>
          </div>

          <div class="wk-grid-2">
            <div class="wk-subcard">
              <div class="wk-subcard-title" style="color:#0F2A44;"><span>Mốc 5 ngày (8 trạm)</span></div>
              <ul class="wk-summary-list">${sla5Lines}</ul>
            </div>
            <div class="wk-subcard">
              <div class="wk-subcard-title" style="color:#1677C8;"><span>Mốc 7 ngày (8 trạm)</span></div>
              <ul class="wk-summary-list">${sla7Lines}</ul>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  /* ==================== CORE RENDER & API ==================== */
  function buildQueryString() {
    const p = new URLSearchParams();
    p.set("week", W_STATE.week || "latest_complete");
    if (W_STATE.tram && W_STATE.tram !== "ALL") p.set("tram", W_STATE.tram);
    if (W_STATE.nhom_sp && W_STATE.nhom_sp !== "ALL") p.set("nhom_sp", W_STATE.nhom_sp);
    if (W_STATE.nhom_dt && W_STATE.nhom_dt !== "ALL") p.set("nhom_dt", W_STATE.nhom_dt);
    return p.toString();
  }

  function render() {
    const container = W_STATE.container;
    if (!container) return;
    if (!W_STATE.data) {
      container.innerHTML = `<div class="placeholder-card"><h2>Đang tải Báo cáo Tuần...</h2></div>`;
      return;
    }
    const d = W_STATE.data;
    let bodyHtml = "";
    switch (W_STATE.section) {
      case "sec1_volume":
        bodyHtml = renderSec1Volume(d);
        break;
      case "sec2_returned":
        bodyHtml = renderSec2Returned(d);
        break;
      case "sec3_nsld":
        bodyHtml = renderSec3Nsld(d);
        break;
      case "sec4_parts_errors":
        bodyHtml = renderSec4PartsErrors(d);
        break;
      case "sec5_revenue":
        bodyHtml = renderSec5Revenue(d);
        break;
      case "sec6_inventory_recovery":
        bodyHtml = renderSec6Recovery(d);
        break;
      case "sec7_kks":
        bodyHtml = renderSec7Kks(d);
        break;
      case "sec8_summary":
        bodyHtml = renderSec8Summary(d);
        break;
      default:
        bodyHtml = renderSec1Volume(d);
    }

    container.innerHTML = `<div class="wk-wrap">${renderHeaderToolbar(d)}${bodyHtml}</div>`;
    if (typeof window.FPlusAttachDataLabels === "function") {
      window.FPlusAttachDataLabels(container);
    }
    if (window.FPlusSort && typeof window.FPlusSort.attachDomTables === "function") {
      window.FPlusSort.attachDomTables(container);
    }
    if (typeof window.renderSidebar === "function") {
      window.renderSidebar();
    }
  }

  async function fetchAndRender() {
    if (W_STATE.loading) return;
    W_STATE.loading = true;
    try {
      const res = await fetch("/api/weekly?" + buildQueryString());
      if (!res.ok) throw new Error("Không tải được Báo cáo Tuần.");
      W_STATE.data = await res.json();
      render();
    } catch (err) {
      _toast(err.message || "Lỗi tải Báo cáo Tuần.", false);
      if (W_STATE.container) {
        W_STATE.container.innerHTML = `<div class="placeholder-card"><h2>Lỗi tải Báo cáo Tuần</h2><p>${_esc(err.message)}</p></div>`;
      }
    } finally {
      W_STATE.loading = false;
    }
  }

  async function saveFrtTicket(year, week, soPhieu, spId) {
    const effEl = document.getElementById("frt_eff_" + spId);
    const causeEl = document.getElementById("frt_cause_" + spId);
    const noteEl = document.getElementById("frt_note_" + spId);
    if (!effEl) return;
    try {
      const res = await fetch("/api/weekly/frt-ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year: Number(year),
          week: Number(week),
          so_phieu: String(soPhieu),
          is_late_effective: Number(effEl.value),
          cause_group: causeEl ? causeEl.value : "",
          manager_note: noteEl ? noteEl.value : "",
        }),
      });
      const out = await res.json();
      if (!res.ok || !out.ok) throw new Error(out.error || "Không lưu được trạng thái phiếu.");
      _toast(`Đã lưu phiếu ${soPhieu}. Đang cập nhật lại bảng FRT...`, true);
      W_STATE.loading = false;
      await fetchAndRender();
    } catch (err) {
      _toast(err.message || "Lỗi lưu phiếu FRT.", false);
    }
  }

  async function saveSummaryNote(year, week) {
    const lateEl = document.getElementById("wkSummaryLateText");
    const extraEl = document.getElementById("wkSummaryExtraNote");
    try {
      const res = await fetch("/api/weekly/summary-note", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          year: Number(year),
          week: Number(week),
          late_breakdown_text: lateEl ? lateEl.value : "",
          extra_note: extraEl ? extraEl.value : "",
        }),
      });
      const out = await res.json();
      if (!res.ok || !out.ok) throw new Error(out.error || "Không lưu được nhận xét tuần.");
      _toast("Đã lưu nhận xét tuần thành công.", true);
      if (W_STATE.data && W_STATE.data.sec8_summary) {
        W_STATE.data.sec8_summary.late_breakdown_text = lateEl ? lateEl.value : "";
        W_STATE.data.sec8_summary.extra_note = extraEl ? extraEl.value : "";
        W_STATE.data.sec8_summary.note_updated_at = out.updated_at || "";
        render();
      }
    } catch (err) {
      _toast(err.message || "Lỗi lưu nhận xét tuần.", false);
    }
  }

  window.FPlusWeeklyView = {
    SECTIONS,
    getActiveSection() {
      return W_STATE.section;
    },
    getMeta() {
      return W_STATE.data ? W_STATE.data.meta : null;
    },
    setSection(secId) {
      const mapped = LEGACY_SECTION_MAP[secId] || secId || "sec1_volume";
      W_STATE.section = SECTIONS.some((s) => s.id === mapped) ? mapped : "sec1_volume";
      render();
    },
    setChartStation(chartKey, tramVal) {
      if (chartKey) W_STATE.chartStation[chartKey] = tramVal || "ALL";
      render();
    },
    setSlaViewMode(mode) {
      W_STATE.slaViewMode = mode || "all";
      render();
    },
    toggleSlaCompare() {
      W_STATE.slaCompareOpen = !W_STATE.slaCompareOpen;
      render();
    },
    toggleSlaBucketTable() {
      W_STATE.slaBucketTableOpen = !W_STATE.slaBucketTableOpen;
      render();
    },
    toggleSec1Station(tram) {
      if (!tram) return;
      W_STATE.sec1Expanded[tram] = !W_STATE.sec1Expanded[tram];
      render();
    },
    toggleAllSec1Stations(expandAll) {
      const sts = (W_STATE.data && W_STATE.data.sec1_volume && W_STATE.data.sec1_volume.station_tables) || [];
      W_STATE.sec1Expanded = {};
      if (expandAll) sts.forEach((s) => { W_STATE.sec1Expanded[s.tram] = true; });
      render();
    },
    toggleSec1PartnerTable() {
      W_STATE.sec1PartnerTableOpen = !W_STATE.sec1PartnerTableOpen;
      render();
    },
    toggleSec4ErrMatrix() {
      W_STATE.sec4ErrMatrixOpen = !W_STATE.sec4ErrMatrixOpen;
      render();
    },
    toggleSec4PartMatrix() {
      W_STATE.sec4PartMatrixOpen = !W_STATE.sec4PartMatrixOpen;
      render();
    },
    toggleSec5ErrMatrix() {
      W_STATE.sec5ErrMatrixOpen = !W_STATE.sec5ErrMatrixOpen;
      render();
    },
    toggleSec5PartnerWk() {
      W_STATE.sec5PartnerWkOpen = !W_STATE.sec5PartnerWkOpen;
      render();
    },
    toggleSec5PartnerMo() {
      W_STATE.sec5PartnerMoOpen = !W_STATE.sec5PartnerMoOpen;
      render();
    },
    toggleNlxlCmpStation(tram) {
      if (!tram) return;
      W_STATE.nlxlCmpExpanded[tram] = !W_STATE.nlxlCmpExpanded[tram];
      render();
    },
    toggleAllNlxlCmp(expandAll) {
      const sts = (W_STATE.data && W_STATE.data.sec2_returned && W_STATE.data.sec2_returned.nlxl && W_STATE.data.sec2_returned.nlxl.compare_w_prev && W_STATE.data.sec2_returned.nlxl.compare_w_prev.stations) || [];
      W_STATE.nlxlCmpExpanded = {};
      if (expandAll) sts.forEach((s) => { W_STATE.nlxlCmpExpanded[s.tram] = true; });
      render();
    },
    toggleNlxlVendorStation(tram) {
      if (!tram) return;
      W_STATE.nlxlVendorExpanded[tram] = !W_STATE.nlxlVendorExpanded[tram];
      render();
    },
    toggleAllNlxlVendor(expandAll) {
      const sts = (W_STATE.data && W_STATE.data.sec2_returned && W_STATE.data.sec2_returned.nlxl && W_STATE.data.sec2_returned.nlxl.vendor_detail && W_STATE.data.sec2_returned.nlxl.vendor_detail.stations) || [];
      W_STATE.nlxlVendorExpanded = {};
      if (expandAll) sts.forEach((s) => { W_STATE.nlxlVendorExpanded[s.tram] = true; });
      render();
    },
    setNsldChartMode(mode) {
      W_STATE.nsldChartMode = mode === "dp" ? "dp" : "ktv";
      render();
    },
    toggleFrtLedger() {
      W_STATE.frtLedgerOpen = !W_STATE.frtLedgerOpen;
      render();
    },
    toggleFrtEditor() {
      W_STATE.frtEditorOpen = !W_STATE.frtEditorOpen;
      render();
    },
    setFrtFilter(f) {
      W_STATE.frtFilter = f || "all";
      W_STATE.frtShowAll = false;
      render();
    },
    setFrtSearch(val) {
      W_STATE.frtSearch = val || "";
      W_STATE.frtShowAll = false;
      render();
    },
    showAllFrtTickets() {
      W_STATE.frtShowAll = true;
      render();
    },
    saveFrtTicket,
    saveSummaryNote,
    selectWeek(wk) {
      W_STATE.week = wk || "latest_complete";
      fetchAndRender();
    },
    setFilter(key, val) {
      W_STATE[key] = val || "ALL";
      fetchAndRender();
    },
    loadAndRender(container) {
      injectStyles();
      W_STATE.container = container;
      if (W_STATE.data) {
        render();
      } else {
        container.innerHTML = `<div class="placeholder-card"><h2>Đang tải Báo cáo Tuần...</h2></div>`;
      }
      fetchAndRender();
    },
  };
})();
