/* Standalone "Tìm linh kiện & tồn kho" View + Khu 3 Inventory Admin Card for F.Plus BI V3.
 * Pure Vanilla JS, zero dependencies, ZERO price/value columns.
 */
(function () {
  "use strict";

  const INV_STATE = {
    payload: null,
    indexedItems: [],
    synLookup: {},
    containerEl: null,
    limit: 200,
    sortKey: "default",
    sortDir: "desc",
    filters: {
      q: "",
      nhom: "ALL",
      tram: "ALL",
      ncc: "ALL",
      dot_ra: "ALL",
      include_may: false,
      include_ccdc: false,
      include_zero: false
    }
  };

  function ensureStyles() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById("fplus-inv-styles")) return;
    const style = document.createElement("style");
    style.id = "fplus-inv-styles";
    style.textContent = `
      .inv-search-wrap {
        position: relative;
        flex: 1 1 180px;
        min-width: 0;
      }
      .inv-filter-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 12px;
      }
      @media (max-width: 900px) {
        .inv-filter-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @media (max-width: 600px) {
        .inv-filter-grid {
          grid-template-columns: 1fr;
        }
      }
      .inv-staff-filters {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
      }
      #invDataTable td.inv-wrap {
        white-space: normal;
        word-break: normal;
        overflow-wrap: break-word;
        line-height: 1.35;
      }
      #invDataTable td.inv-name-col {
        min-width: 165px;
      }
      #invDataTable td.inv-group-col {
        min-width: 82px;
      }
      .inv-part-inline {
        display: none;
        font-size: 10.5px;
        font-weight: 500;
        color: #475569;
        margin-top: 2px;
        white-space: normal;
        word-break: normal;
        overflow-wrap: break-word;
      }
      #invDataTable th.inv-col-hl {
        background: #EBF4FC;
        color: #0F2A44;
        border-left: 2px solid #1677C8;
        border-right: 2px solid #1677C8;
      }
      #invDataTable td.inv-col-hl {
        background: #EBF4FC !important;
        border-left: 2px solid #1677C8;
        border-right: 2px solid #1677C8;
      }
      #invDataTable td.inv-col-hl.inv-col-hl-qty {
        color: #1677C8;
        font-weight: 800;
      }
      @media (max-width: 1280px) {
        table.bi-grid.inv-table {
          font-size: 11px !important;
        }
        table.bi-grid.inv-table th,
        table.bi-grid.inv-table td {
          font-size: 11px !important;
          padding: 5px 4px !important;
        }
        table.bi-grid.inv-table th.inv-st-col,
        table.bi-grid.inv-table td.inv-st-col {
          padding: 5px 3px !important;
        }
        table.bi-grid.inv-table .status-pill {
          padding: 2px 6px !important;
          font-size: 10.5px !important;
        }
      }
      @media (min-width: 821px) and (max-width: 1120px) {
        table.bi-grid.inv-table th.inv-part-col,
        table.bi-grid.inv-table td.inv-part-col {
          display: none !important;
        }
        table.bi-grid.inv-table .inv-part-inline {
          display: block;
        }
      }
    `;
    document.head.appendChild(style);
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      const mq = window.matchMedia("(min-width: 821px) and (max-width: 1120px)");
      const syncColSpan = () => {
        const th = document.getElementById("invGrpInfoTh");
        if (th) th.colSpan = mq.matches ? 6 : 7;
      };
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", syncColSpan);
      } else if (typeof mq.addListener === "function") {
        mq.addListener(syncColSpan);
      }
    }
  }

  function getViewContext() {
    if (typeof window.getFPlusViewContext === "function") {
      return window.getFPlusViewContext();
    }
    return { mode: "manager", tram: "", nhan_su: "" };
  }

  function escHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtQty(n) {
    if (n == null || isNaN(n)) return "0";
    const num = Number(n);
    if (Math.abs(num - Math.round(num)) < 1e-6) {
      return Math.round(num).toLocaleString("vi-VN");
    }
    return num.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
  }

  function stripAccents(s) {
    return String(s == null ? "" : s)
      .replace(/đ/g, "d")
      .replace(/Đ/g, "d")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function splitTokens(normStr) {
    if (!normStr) return [];
    return normStr.split(/[^a-z0-9]+/).filter(Boolean);
  }

  function levenshteinLe1(a, b) {
    if (a === b) return true;
    let la = a.length;
    let lb = b.length;
    if (Math.abs(la - lb) > 1) return false;
    if (la === lb) {
      let diffs = 0;
      for (let i = 0; i < la; i++) {
        if (a.charCodeAt(i) !== b.charCodeAt(i)) {
          diffs++;
          if (diffs > 1) return false;
        }
      }
      return true;
    }
    if (la > lb) {
      const tmp = a; a = b; b = tmp;
      const tl = la; la = lb; lb = tl;
    }
    let i = 0, j = 0, diffs = 0;
    while (i < la && j < lb) {
      if (a.charCodeAt(i) === b.charCodeAt(j)) {
        i++; j++;
      } else {
        diffs++;
        if (diffs > 1) return false;
        j++;
      }
    }
    return true;
  }

  function buildSynLookup(synonyms) {
    const map = {};
    (synonyms || []).forEach(grp => {
      const normGrp = (grp || []).map(stripAccents).filter(Boolean);
      normGrp.forEach(term => {
        if (!map[term]) map[term] = [];
        normGrp.forEach(alt => {
          if (map[term].indexOf(alt) === -1) map[term].push(alt);
        });
      });
    });
    return map;
  }

  function indexPayload(payload) {
    INV_STATE.payload = payload;
    INV_STATE.synLookup = buildSynLookup(payload.search_synonyms || []);
    INV_STATE.indexedItems = (payload.items || []).map(it => {
      const normMa = stripAccents(it.ma_so);
      const normPart = stripAccents(it.part_no);
      const haystack = stripAccents((it.ma_so || "") + " " + (it.part_no || "") + " " + (it.ten_mat_hang || ""));
      return {
        raw: it,
        normMa,
        normPart,
        haystack,
        words: splitTokens(haystack)
      };
    });
  }

  function runSearch() {
    const ctx = getViewContext();
    const isStaff = ctx.mode === "staff";
    const f = INV_STATE.filters;
    const includeMay = isStaff ? false : !!f.include_may;
    const includeCcdc = isStaff ? false : !!f.include_ccdc;
    const includeZero = isStaff ? false : !!f.include_zero;
    const tramFilter = f.tram || "ALL";
    const nccFilter = isStaff ? "ALL" : f.ncc;
    const dotFilter = isStaff
      ? (f.nhom === "Linh kiện rã" ? f.dot_ra : "ALL")
      : f.dot_ra;

    const qNorm = stripAccents(f.q);
    const qTokens = splitTokens(qNorm);
    const tokenGroups = qTokens.map(tok => INV_STATE.synLookup[tok] || [tok]);
    const scored = [];

    for (let idx = 0; idx < INV_STATE.indexedItems.length; idx++) {
      const entry = INV_STATE.indexedItems[idx];
      const it = entry.raw;

      if (it.nhom_hien_thi === "Linh kiện rã" && it.tinh_trang !== "Tốt") continue;
      if (!includeMay && it.nhom_hien_thi === "Máy") continue;
      if (!includeCcdc && it.nhom_hien_thi === "Dụng cụ (CCDC)") continue;
      if (!includeZero && (it.total_qty || 0) <= 0) continue;
      if (f.nhom !== "ALL" && it.nhom_hien_thi !== f.nhom) continue;
      if (tramFilter !== "ALL") {
        const stQty = (it.by_station && it.by_station[tramFilter]) || 0;
        if (stQty <= 0) continue;
      }
      if (nccFilter !== "ALL" && it.ncc_display !== nccFilter && it.ncc_code !== nccFilter) continue;
      if (dotFilter !== "ALL" && it.dot_ra !== dotFilter) continue;

      if (qTokens.length === 0) {
        scored.push({
          exactCode: 0,
          prefixCode: 0,
          exactHits: 0,
          qty: it.total_qty || 0,
          ma: it.ma_so || "",
          item: it
        });
        continue;
      }

      let matchedAll = true;
      let exactHits = 0;
      for (let t = 0; t < qTokens.length; t++) {
        const origTok = qTokens[t];
        const alts = tokenGroups[t];
        let tokMatched = false;
        let tokExact = false;

        for (let a = 0; a < alts.length; a++) {
          const alt = alts[a];
          if (entry.haystack.indexOf(alt) !== -1) {
            tokMatched = true;
            if (alt === origTok || entry.words.indexOf(alt) !== -1) {
              tokExact = true;
            }
            break;
          }
        }
        if (!tokMatched && origTok.length >= 4) {
          for (let w = 0; w < entry.words.length; w++) {
            if (levenshteinLe1(origTok, entry.words[w])) {
              tokMatched = true;
              break;
            }
          }
        }
        if (!tokMatched) {
          matchedAll = false;
          break;
        }
        if (tokExact) exactHits++;
      }

      if (!matchedAll) continue;

      const exactCode = (qNorm === entry.normMa || (entry.normPart && qNorm === entry.normPart)) ? 0 : 1;
      const prefixCode = (entry.normMa.startsWith(qNorm) || (entry.normPart && entry.normPart.startsWith(qNorm))) ? 0 : 1;
      scored.push({
        exactCode,
        prefixCode,
        exactHits,
        qty: it.total_qty || 0,
        ma: it.ma_so || "",
        item: it
      });
    }

    scored.sort((a, b) => {
      if (a.exactCode !== b.exactCode) return a.exactCode - b.exactCode;
      if (a.prefixCode !== b.prefixCode) return a.prefixCode - b.prefixCode;
      if (a.exactHits !== b.exactHits) return b.exactHits - a.exactHits;
      if (a.qty !== b.qty) return b.qty - a.qty;
      return a.ma < b.ma ? -1 : (a.ma > b.ma ? 1 : 0);
    });

    return scored.map(s => s.item);
  }

  function buildExportUrl() {
    const f = INV_STATE.filters;
    const p = new URLSearchParams();
    if (f.q) p.set("q", f.q);
    if (f.nhom !== "ALL") p.set("nhom", f.nhom);
    if (f.tram !== "ALL") p.set("tram", f.tram);
    if (f.ncc !== "ALL") p.set("ncc", f.ncc);
    if (f.dot_ra !== "ALL") p.set("dot_ra", f.dot_ra);
    if (f.include_may) p.set("include_may", "1");
    if (f.include_ccdc) p.set("include_ccdc", "1");
    if (f.include_zero) p.set("include_zero", "1");
    const qs = p.toString();
    return "/api/export-inventory" + (qs ? "?" + qs : "");
  }

  function collectFilterOptions(payload, includeMay) {
    const items = payload.items || [];
    const baseGroups = ["Linh kiện mới", "Linh kiện rã", "Mã dịch vụ NCC"];
    if (includeMay) baseGroups.push("Máy");
    const extraGroups = [];
    const nccSet = new Set();
    const dotSet = new Set();

    items.forEach(it => {
      const g = it.nhom_hien_thi;
      if (
        g &&
        g !== "Dụng cụ (CCDC)" &&
        g !== "Máy" &&
        baseGroups.indexOf(g) === -1 &&
        extraGroups.indexOf(g) === -1
      ) {
        extraGroups.push(g);
      }
      if (it.ncc_display) nccSet.add(it.ncc_display);
      if (it.dot_ra) dotSet.add(it.dot_ra);
    });

    return {
      groups: baseGroups.concat(extraGroups.sort()),
      nccs: Array.from(nccSet).sort(),
      dots: Array.from(dotSet).sort()
    };
  }

  function isNumericSortKey(key) {
    return key === "total_qty" || String(key || "").indexOf("st:") === 0;
  }

  function sortMatches(matches) {
    const key = INV_STATE.sortKey;
    if (!key || key === "default") return matches;
    const dir = INV_STATE.sortDir === "asc" ? 1 : -1;
    const isNum = isNumericSortKey(key);
    const stCode = key.indexOf("st:") === 0 ? key.slice(3) : "";

    const getVal = (it) => {
      if (stCode) return (it.by_station && it.by_station[stCode]) || 0;
      if (key === "total_qty") return it.total_qty || 0;
      const v = it[key];
      if (v == null) return null;
      const s = String(v).trim();
      if (!s || s === "—") return null;
      return s;
    };

    const sorted = matches.slice();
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
        cmp = String(va).localeCompare(String(vb), "vi", { numeric: true, sensitivity: "base" });
      }
      if (cmp !== 0) return cmp * dir;
      return String(a.ma_so || "").localeCompare(String(b.ma_so || ""), "vi", { numeric: true });
    });
    return sorted;
  }

  function updateSortHeadersDom() {
    const tbl = document.getElementById("invDataTable");
    if (!tbl) return;
    tbl.querySelectorAll("th[data-sort-key]").forEach(th => {
      const k = th.dataset.sortKey;
      const active = INV_STATE.sortKey === k;
      th.classList.toggle("sort-asc", active && INV_STATE.sortDir === "asc");
      th.classList.toggle("sort-desc", active && INV_STATE.sortDir === "desc");
      const ind = th.querySelector(".sort-ind");
      if (ind) {
        ind.textContent = active ? (INV_STATE.sortDir === "asc" ? "▲" : "▼") : "⇅";
      }
    });
  }

  function sortBy(key) {
    if (!key) return;
    if (INV_STATE.sortKey === key) {
      INV_STATE.sortDir = INV_STATE.sortDir === "asc" ? "desc" : "asc";
    } else {
      INV_STATE.sortKey = key;
      INV_STATE.sortDir = isNumericSortKey(key) ? "desc" : "asc";
    }
    updateSortHeadersDom();
    renderResultsTableOnly();
  }

  function updateStationHeaderHighlight(activeTram) {
    const tbl = document.getElementById("invDataTable");
    if (!tbl) return;
    tbl.querySelectorAll('th[data-sort-key^="st:"]').forEach(th => {
      const stCode = th.dataset.sortKey.slice(3);
      th.classList.toggle("inv-col-hl", Boolean(activeTram && stCode === activeTram));
    });
  }

  function renderResultsTableOnly() {
    const payload = INV_STATE.payload;
    if (!payload) return;
    const activeTram = (INV_STATE.filters.tram && INV_STATE.filters.tram !== "ALL")
      ? INV_STATE.filters.tram
      : "";
    updateStationHeaderHighlight(activeTram);

    const t0 = performance.now();
    const matches = sortMatches(runSearch());
    const elapsedMs = Math.max(0.1, performance.now() - t0);

    const exportBtn = document.getElementById("invExportBtn");
    if (exportBtn) exportBtn.href = buildExportUrl();

    const countEl = document.getElementById("invMatchSummary");
    if (countEl) {
      const totalQtyFiltered = matches.reduce((acc, it) => acc + (it.total_qty || 0), 0);
      countEl.innerHTML = `Tìm thấy <strong class="mono">${matches.length.toLocaleString("vi-VN")}</strong> mã · Tổng SL: <strong class="mono">${fmtQty(totalQtyFiltered)}</strong> <span style="color:#64748B;">(${elapsedMs.toFixed(1)} ms)</span>`;
    }

    const tbody = document.getElementById("invTableBody");
    const moreWrap = document.getElementById("invShowMoreWrap");
    if (!tbody) return;

    const stations = payload.stations || [];
    const slice = matches.slice(0, INV_STATE.limit);

    if (slice.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="${8 + stations.length}" class="td-center" style="padding:28px;color:#64748B;font-family:inherit;">
            Không tìm thấy linh kiện hoặc mặt hàng phù hợp với bộ lọc hiện tại.
          </td>
        </tr>
      `;
    } else {
      const rowsHtml = slice.map(it => {
        const bySt = it.by_station || {};
        const stCells = stations.map(st => {
          const q = bySt[st.short] || 0;
          const isHl = Boolean(activeTram && st.short === activeTram);
          const lbl = `data-label="${escHtml(st.short)}"`;
          if (q > 0) {
            if (isHl) {
              return `<td class="col-nowrap inv-st-col inv-col-hl inv-col-hl-qty" ${lbl}>${fmtQty(q)}</td>`;
            }
            return `<td class="col-nowrap inv-st-col" ${lbl} style="color:#1B8C57;font-weight:700;">${fmtQty(q)}</td>`;
          }
          return `<td class="col-nowrap inv-st-col${isHl ? " inv-col-hl" : ""}" ${lbl} style="text-align:center;"><span class="zero-dash">—</span></td>`;
        }).join("");

        const partCell = it.part_no
          ? `<span class="mono" style="font-size:12px;color:#334155;">${escHtml(it.part_no)}</span>`
          : `<span class="zero-dash">—</span>`;
        const partInlineHtml = it.part_no
          ? `<div class="inv-part-inline mono">${escHtml(it.part_no)}</div>`
          : "";
        const nccCell = it.ncc_display
          ? `<span class="status-pill col-nowrap ${it.ncc_display === "FSC" ? "sp-blue" : "sp-slate"}" style="padding:2px 8px;font-size:11.5px;">${escHtml(it.ncc_display)}</span>`
          : `<span class="zero-dash">—</span>`;
        const dotCell = it.dot_ra
          ? `<span style="font-size:12px;color:${it.dot_ra === "Chưa khai báo đợt" ? "#B45309" : "#334155"};">${escHtml(it.dot_ra)}</span>`
          : `<span class="zero-dash">—</span>`;

        const totQty = it.total_qty || 0;
        const totQtyHtml = totQty > 0
          ? `<span style="color:#1B8C57;font-weight:800;">${fmtQty(totQty)}</span>`
          : `<span class="zero-dash">—</span>`;

        return `
          <tr>
            <td class="td-left mono col-nowrap" data-label="Mã vật tư" style="font-weight:700;color:#0F2A44;">${escHtml(it.ma_so)}${partInlineHtml}</td>
            <td class="td-text inv-wrap inv-part-col" data-label="Part#">${partCell}</td>
            <td class="td-text inv-wrap inv-name-col" data-label="Tên linh kiện">${escHtml(it.ten_mat_hang)}</td>
            <td class="td-text inv-wrap inv-group-col" data-label="Nhóm" style="font-size:12px;font-weight:600;color:#334155;">${escHtml(it.nhom_hien_thi)}</td>
            <td class="td-center col-nowrap" data-label="NCC">${nccCell}</td>
            <td class="td-text col-nowrap" data-label="Đợt rã">${dotCell}</td>
            <td class="td-center gdiv-r col-nowrap" data-label="Đvt" style="color:#475569;font-family:inherit;">${escHtml(it.dvt || "—")}</td>
            ${stCells}
            <td class="col-nowrap" data-label="Tổng tồn" style="border-left:2px solid #94ADC7;">${totQtyHtml}</td>
          </tr>
        `;
      }).join("");
      tbody.innerHTML = rowsHtml;
    }

    if (moreWrap) {
      const remaining = matches.length - slice.length;
      if (remaining > 0) {
        const nextBatch = Math.min(200, remaining);
        moreWrap.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:#F8FAFC;border-top:1px solid #CBD5E1;flex-wrap:wrap;gap:10px;">
            <span style="font-size:12px;color:#475569;">Đang hiển thị <strong class="mono">${slice.length.toLocaleString("vi-VN")}</strong> / <strong class="mono">${matches.length.toLocaleString("vi-VN")}</strong> mã phù hợp</span>
            <button class="btn btn-secondary btn-sm" onclick="window.FPlusInventoryView.showMore()">Xem thêm ${nextBatch} dòng (còn ${remaining.toLocaleString("vi-VN")})</button>
          </div>
        `;
      } else {
        moreWrap.innerHTML = matches.length > 0
          ? `<div style="padding:8px 14px;background:#F8FAFC;border-top:1px solid #CBD5E1;font-size:11.8px;color:#64748B;">Đã hiển thị toàn bộ <strong class="mono">${matches.length.toLocaleString("vi-VN")}</strong> mã phù hợp.</div>`
          : "";
      }
    }
  }

  function renderFullView() {
    ensureStyles();
    const container = INV_STATE.containerEl;
    const payload = INV_STATE.payload;
    if (!container || !payload) return;

    const ctx = getViewContext();
    const isStaff = ctx.mode === "staff";

    const s = payload.summary || {};
    const meta = payload.meta || {};
    const stations = payload.stations || [];
    const f = INV_STATE.filters;
    const activeTram = (f.tram && f.tram !== "ALL") ? f.tram : "";
    const showMayChip = !isStaff && !!f.include_may;
    if (!showMayChip && f.nhom === "Máy") {
      f.nhom = "ALL";
    }
    const opts = collectFilterOptions(payload, showMayChip);

    const lastInv = meta.last_inventory_import;
    const updatedLabel = lastInv && lastInv.imported_at
      ? `Cập nhật: ${lastInv.imported_at}`
      : "Chưa nạp file tồn kho";

    const allLabel = showMayChip ? "Tất cả" : "Tất cả linh kiện";
    const chips = [{ id: "ALL", label: allLabel }]
      .concat(opts.groups.map(g => ({ id: g, label: g })));
    const chipsHtml = chips.map(ch => {
      const active = f.nhom === ch.id;
      const style = active
        ? "background:#0F2A44;color:#FFFFFF;border-color:#0F2A44;"
        : "background:#F8FAFC;color:#334155;border-color:#94A3B8;";
      return `<button type="button" class="btn btn-sm" style="${style}height:28px;border-radius:999px;" onclick="window.FPlusInventoryView._setGroup(${JSON.stringify(ch.id).replace(/"/g, "&quot;")})">${escHtml(ch.label)}</button>`;
    }).join("");

    const tramOpts = `<option value="ALL" ${!activeTram ? "selected" : ""}>Tất cả kho trạm (${stations.length} trạm)</option>` +
      stations.map(st => `<option value="${escHtml(st.short)}" ${f.tram === st.short ? "selected" : ""}>${escHtml(st.name)}</option>`).join("");
    const nccOpts = `<option value="ALL">Tất cả NCC</option>` +
      opts.nccs.map(n => `<option value="${escHtml(n)}" ${f.ncc === n ? "selected" : ""}>${escHtml(n)}</option>`).join("");
    const dotOpts = `<option value="ALL">Tất cả đợt rã</option>` +
      opts.dots.map(d => `<option value="${escHtml(d)}" ${f.dot_ra === d ? "selected" : ""}>${escHtml(d)}</option>`).join("");

    const makeSortTh = (key, labelHtml, cls, styleStr, titleStr) => {
      const active = INV_STATE.sortKey === key;
      const allCls = [cls || "", "th-sort", active ? (INV_STATE.sortDir === "asc" ? "sort-asc" : "sort-desc") : ""].filter(Boolean).join(" ");
      const ind = active ? (INV_STATE.sortDir === "asc" ? "▲" : "▼") : "⇅";
      const keyJs = JSON.stringify(key).replace(/"/g, "&quot;");
      return `<th class="${allCls}" data-sort-key="${escHtml(key)}"${styleStr ? ` style="${styleStr}"` : ""}${titleStr ? ` title="${escHtml(titleStr)}"` : ""} onclick="window.FPlusInventoryView.sortBy(${keyJs})">${labelHtml}<span class="sort-ind">${ind}</span></th>`;
    };

    const stHeaders = stations.map(st => {
      const isHl = Boolean(activeTram && st.short === activeTram);
      const cls = isHl ? "th-center col-nowrap inv-st-col inv-col-hl" : "th-center col-nowrap inv-st-col";
      return makeSortTh("st:" + st.short, escHtml(st.short), cls, "", st.name + " (Bấm để sắp xếp tồn kho)");
    }).join("");

    if ((payload.items || []).length === 0) {
      container.innerHTML = `
        <div class="placeholder-card">
          <h2>Chưa có dữ liệu tồn kho linh kiện</h2>
          <p>Vui lòng vào <strong>Khu 3: Quản trị data</strong> hoặc thả file tồn kho Bravo và file danh mục linh kiện rã vào thư mục Inbox Google Drive để hệ thống tự động nạp.</p>
          <span class="status-pill sp-amber">Chưa nạp dữ liệu</span>
        </div>
      `;
      return;
    }

    const compactPart = typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(min-width: 821px) and (max-width: 1120px)").matches;
    const infoColSpan = compactPart ? 6 : 7;

    const tableSectionHtml = `
      <!-- V3 2-Tier 4-Sided Matrix -->
      <section class="card">
        <div class="grid-wrap">
          <table class="bi-grid inv-table" id="invDataTable" data-custom-sort="1">
            <thead>
              <tr class="grp-row">
                <th colspan="${infoColSpan}" id="invGrpInfoTh" class="grp-station gdiv-r">THÔNG TIN LINH KIỆN / MẶT HÀNG</th>
                <th colspan="${stations.length}" class="grp-rev">SỐ LƯỢNG TỒN KHO THEO TRẠM</th>
                <th class="grp-cmp col-nowrap">TỔNG</th>
              </tr>
              <tr class="sub-row">
                ${makeSortTh("ma_so", "Mã số", "th-left col-nowrap")}
                ${makeSortTh("part_no", "Part#", "th-left inv-part-col")}
                ${makeSortTh("ten_mat_hang", "Tên mặt hàng", "th-left")}
                ${makeSortTh("nhom_hien_thi", "Nhóm", "th-left")}
                ${makeSortTh("ncc_display", "NCC", "th-center col-nowrap")}
                ${makeSortTh("dot_ra", "Đợt rã", "th-left col-nowrap")}
                ${makeSortTh("dvt", "Đvt", "th-center gdiv-r col-nowrap")}
                ${stHeaders}
                ${makeSortTh("total_qty", "Tổng SL", "col-nowrap")}
              </tr>
            </thead>
            <tbody id="invTableBody"></tbody>
          </table>
        </div>
        <div id="invShowMoreWrap"></div>
      </section>
    `;

    if (isStaff) {
      const staffDotHtml = f.nhom === "Linh kiện rã"
        ? `
          <div class="select-box">
            <span class="lbl">Đợt rã:</span>
            <select id="invFltDot" onchange="window.FPlusInventoryView._onFilterChange()">${dotOpts}</select>
          </div>
        `
        : "";

      container.innerHTML = `
        <section class="card">
          <div class="card-head">
            <div class="card-title">Tra cứu linh kiện còn tồn kho (Chỉ hiện linh kiện Tốt &amp; còn hàng)</div>
            <div class="card-sub">
              <span id="invMatchSummary">Đang tính...</span>
            </div>
          </div>
          <div class="card-body" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <div class="inv-search-wrap">
                <input
                  type="text"
                  id="invSearchInput"
                  value="${escHtml(f.q)}"
                  placeholder="Gõ tên linh kiện, mã số hoặc Part#... VD: pin ip 11, mtxt asus, camra, FRT70119311, LKR000300"
                  style="width:100%;height:42px;padding:0 36px 0 14px;border:2px solid #2563EB;border-radius:8px;font-size:14px;font-weight:500;color:#0F172A;background:#FFFFFF;outline:none;"
                  oninput="window.FPlusInventoryView._onSearchInput(this.value)"
                >
                <button
                  type="button"
                  id="invClearBtn"
                  title="Xóa từ khóa"
                  onclick="window.FPlusInventoryView._clearQuery()"
                  style="position:absolute;right:10px;top:50%;transform:translateY(-50%);border:none;background:#E2E8F0;color:#334155;width:24px;height:24px;border-radius:50%;cursor:pointer;font-size:12px;font-weight:700;display:${f.q ? "inline-flex" : "none"};align-items:center;justify-content:center;"
                >✕</button>
              </div>
              <button type="button" class="btn btn-secondary" onclick="window.FPlusInventoryView.resetFilters()">↺ Đặt lại</button>
            </div>

            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span style="font-size:11.5px;font-weight:700;color:#475569;margin-right:4px;">Nhóm hàng:</span>
              ${chipsHtml}
            </div>

            <div class="inv-staff-filters">
              <div class="select-box">
                <span class="lbl">Kho trạm:</span>
                <select id="invFltTram" onchange="window.FPlusInventoryView._onFilterChange()">${tramOpts}</select>
              </div>
              ${staffDotHtml}
            </div>
          </div>
        </section>
        ${tableSectionHtml}
      `;
      renderResultsTableOnly();
      return;
    }

    container.innerHTML = `
      <!-- Row 1: 4 Uniform Navy KPI Cards -->
      <section class="kpi-grid">
        <div class="kpi-card top-navy">
          <div class="kpi-left">
            <div class="kpi-lbl">Tổng mã linh kiện còn tồn</div>
            <div class="kpi-num">${fmtQty(s.in_stock_codes || 0)}</div>
            <span class="kpi-badge kb-slate">Tổng SL: ${fmtQty(s.in_stock_qty || 0)} đơn vị</span>
            <div class="kpi-sub">Đã ẩn ${fmtQty(s.may_codes || 0)} mã Máy &amp; ${fmtQty(s.ccdc_codes || 0)} mã CCDC</div>
          </div>
        </div>

        <div class="kpi-card top-navy">
          <div class="kpi-left">
            <div class="kpi-lbl">Linh kiện mới còn tồn</div>
            <div class="kpi-num">${fmtQty(s.lk_moi_codes || 0)}</div>
            <span class="kpi-badge kb-green">FSC: ${fmtQty(s.lk_moi_fsc_codes || 0)} mã còn tồn</span>
            <div class="kpi-sub">Tổng SL linh kiện mới: ${fmtQty(s.lk_moi_qty || 0)}</div>
          </div>
        </div>

        <div class="kpi-card top-navy">
          <div class="kpi-left">
            <div class="kpi-lbl">Linh kiện rã còn tồn</div>
            <div class="kpi-num">${fmtQty(s.lkr_codes || 0)}</div>
            <span class="kpi-badge kb-green">100% Tình trạng Tốt (đã ẩn LK hỏng)</span>
            <div class="kpi-sub">Tổng SL linh kiện rã: ${fmtQty(s.lkr_qty || 0)}</div>
          </div>
        </div>

        <div class="kpi-card top-navy">
          <div class="kpi-left">
            <div class="kpi-lbl">Mã dịch vụ NCC &amp; Cập nhật</div>
            <div class="kpi-num">${fmtQty(s.dv_ncc_codes || 0)} <span style="font-size:13px;font-weight:700;color:#64748B;">mã DV</span></div>
            <span class="kpi-badge kb-slate">Tổng SL: ${fmtQty(s.dv_ncc_qty || 0)}</span>
            <div class="kpi-sub">${escHtml(updatedLabel)}</div>
          </div>
        </div>
      </section>

      <!-- Row 2: Search & Filter Card -->
      <section class="card">
        <div class="card-head">
          <div class="card-title">Tra cứu linh kiện &amp; tồn kho toàn hệ thống (${stations.length} trạm)</div>
          <div class="card-sub">
            <span id="invMatchSummary">Đang tính...</span>
            <a class="btn-excel" id="invExportBtn" href="${escHtml(buildExportUrl())}">↓ Xuất Excel kết quả đang lọc</a>
          </div>
        </div>
        <div class="card-body" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <div class="inv-search-wrap">
              <input
                type="text"
                id="invSearchInput"
                value="${escHtml(f.q)}"
                placeholder="Gõ tên linh kiện, mã số hoặc Part#... VD: pin ip 11, mtxt asus, camra, FRT70119311, LKR000300"
                style="width:100%;height:38px;padding:0 36px 0 12px;border:1.5px solid #2563EB;border-radius:7px;font-size:13.5px;font-weight:500;color:#0F172A;background:#FFFFFF;outline:none;"
                oninput="window.FPlusInventoryView._onSearchInput(this.value)"
              >
              <button
                type="button"
                id="invClearBtn"
                title="Xóa từ khóa"
                onclick="window.FPlusInventoryView._clearQuery()"
                style="position:absolute;right:8px;top:50%;transform:translateY(-50%);border:none;background:#E2E8F0;color:#334155;width:22px;height:22px;border-radius:50%;cursor:pointer;font-size:12px;font-weight:700;display:${f.q ? "inline-flex" : "none"};align-items:center;justify-content:center;"
              >✕</button>
            </div>
            <button type="button" class="btn btn-secondary" onclick="window.FPlusInventoryView.resetFilters()">↺ Đặt lại bộ lọc</button>
          </div>

          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="font-size:11.5px;font-weight:700;color:#475569;margin-right:4px;">Nhóm hàng:</span>
            ${chipsHtml}
          </div>

          <div class="inv-filter-grid">
            <div class="form-field">
              <label>Trạm còn tồn</label>
              <select id="invFltTram" onchange="window.FPlusInventoryView._onFilterChange()">${tramOpts}</select>
            </div>
            <div class="form-field">
              <label>Nhà cung cấp (NCC)</label>
              <select id="invFltNcc" onchange="window.FPlusInventoryView._onFilterChange()">${nccOpts}</select>
            </div>
            <div class="form-field">
              <label>Đợt rã (LKR)</label>
              <select id="invFltDot" onchange="window.FPlusInventoryView._onFilterChange()">${dotOpts}</select>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding-top:2px;">
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.2px;font-weight:600;color:#334155;cursor:pointer;">
              <input type="checkbox" id="invChkMay" ${f.include_may ? "checked" : ""} onchange="window.FPlusInventoryView._onFilterChange(true)">
              Hiện Máy nguyên chiếc (Sản phẩm)
            </label>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.2px;font-weight:600;color:#334155;cursor:pointer;">
              <input type="checkbox" id="invChkCcdc" ${f.include_ccdc ? "checked" : ""} onchange="window.FPlusInventoryView._onFilterChange()">
              Hiện dụng cụ làm việc (CCDC)
            </label>
            <label style="display:inline-flex;align-items:center;gap:6px;font-size:12.2px;font-weight:600;color:#334155;cursor:pointer;">
              <input type="checkbox" id="invChkZero" ${f.include_zero ? "checked" : ""} onchange="window.FPlusInventoryView._onFilterChange()">
              Hiện hàng đã hết tồn (SL = 0)
            </label>
            <span style="font-size:11.5px;color:#64748B;margin-left:auto;">Hỗ trợ gõ không dấu, từ viết tắt (ip, mtxt, lcd, sac...) và sai chính tả 1 ký tự</span>
          </div>
        </div>
      </section>

      ${tableSectionHtml}
    `;

    renderResultsTableOnly();
  }

  async function loadAndRender(containerEl, forceRefresh) {
    INV_STATE.containerEl = containerEl;
    if (!INV_STATE.payload || forceRefresh) {
      containerEl.innerHTML = `<div class="placeholder-card"><h2>Đang tải kho linh kiện...</h2></div>`;
      const res = await fetch("/api/inventory");
      if (!res.ok) {
        containerEl.innerHTML = `<div class="placeholder-card"><h2>Không tải được dữ liệu tồn kho</h2><p>Vui lòng thử lại sau.</p></div>`;
        return;
      }
      const data = await res.json();
      indexPayload(data);
    }
    renderFullView();
  }

  function _onSearchInput(val) {
    INV_STATE.filters.q = val || "";
    INV_STATE.limit = 200;
    const clr = document.getElementById("invClearBtn");
    if (clr) clr.style.display = INV_STATE.filters.q ? "inline-flex" : "none";
    renderResultsTableOnly();
  }

  function _clearQuery() {
    INV_STATE.filters.q = "";
    INV_STATE.limit = 200;
    const inp = document.getElementById("invSearchInput");
    if (inp) {
      inp.value = "";
      inp.focus();
    }
    const clr = document.getElementById("invClearBtn");
    if (clr) clr.style.display = "none";
    renderResultsTableOnly();
  }

  function _setGroup(nhom) {
    INV_STATE.filters.nhom = nhom;
    INV_STATE.limit = 200;
    renderFullView();
  }

  function _onFilterChange(rebuildUi) {
    const tram = document.getElementById("invFltTram");
    const ncc = document.getElementById("invFltNcc");
    const dot = document.getElementById("invFltDot");
    const may = document.getElementById("invChkMay");
    const ccdc = document.getElementById("invChkCcdc");
    const zero = document.getElementById("invChkZero");
    if (tram) INV_STATE.filters.tram = tram.value;
    if (ncc) INV_STATE.filters.ncc = ncc.value;
    if (dot) INV_STATE.filters.dot_ra = dot.value;
    if (may) {
      INV_STATE.filters.include_may = !!may.checked;
      if (!INV_STATE.filters.include_may && INV_STATE.filters.nhom === "Máy") {
        INV_STATE.filters.nhom = "ALL";
      }
    }
    if (ccdc) INV_STATE.filters.include_ccdc = !!ccdc.checked;
    if (zero) INV_STATE.filters.include_zero = !!zero.checked;
    INV_STATE.limit = 200;
    if (rebuildUi) {
      renderFullView();
    } else {
      renderResultsTableOnly();
    }
  }

  function resetFilters() {
    INV_STATE.filters = {
      q: "",
      nhom: "ALL",
      tram: "ALL",
      ncc: "ALL",
      dot_ra: "ALL",
      include_may: false,
      include_ccdc: false,
      include_zero: false
    };
    INV_STATE.sortKey = "default";
    INV_STATE.sortDir = "desc";
    INV_STATE.limit = 200;
    renderFullView();
  }

  function showMore() {
    INV_STATE.limit += 200;
    renderResultsTableOnly();
  }

  /* ==================== KHU 3: INVENTORY ADMIN CARD ==================== */
  function renderAdminCard(invAdmin) {
    if (!invAdmin) return "";
    const lastInv = invAdmin.last_inventory_import;
    const lastLkr = invAdmin.last_lkr_import;
    const nccNames = invAdmin.ncc_names || {};
    const detected = invAdmin.detected_ncc_prefixes || [];
    const allPrefixes = Array.from(new Set(Object.keys(nccNames).concat(detected))).sort();

    const nccRows = allPrefixes.map(pre => {
      const disp = nccNames[pre] || "";
      return `
        <tr>
          <td class="td-left mono" data-label="Đầu mã Part#" style="font-weight:700;">${escHtml(pre)}</td>
          <td class="td-text" data-label="Tên NCC hiển thị">
            <input
              type="text"
              class="inv-ncc-input"
              data-prefix="${escHtml(pre)}"
              value="${escHtml(disp)}"
              placeholder="Giữ nguyên (${escHtml(pre)})"
              style="width:100%;max-width:220px;height:27px;padding:0 8px;border:1px solid #94A3B8;border-radius:4px;font-size:12px;color:#0F172A;"
            >
          </td>
        </tr>
      `;
    }).join("");

    const synText = (invAdmin.search_synonyms || [])
      .map(grp => (grp || []).join(", "))
      .join("\n");

    const missingCnt = invAdmin.missing_lkr_codes_count || 0;
    const missingList = invAdmin.missing_lkr_codes || [];
    const missingAlert = missingCnt > 0
      ? `
        <div class="alert-box alert-warn" style="margin-bottom:14px;">
          <strong>Cảnh báo: Có ${missingCnt.toLocaleString("vi-VN")} mã linh kiện rã còn tồn nhưng chưa khai báo đợt rã:</strong>
          <div class="mono" style="margin-top:6px;font-size:11.3px;line-height:1.5;word-break:break-word;">
            ${escHtml(missingList.join(", "))}${missingCnt > missingList.length ? " ..." : ""}
          </div>
        </div>
      `
      : `<div class="alert-box alert-ok" style="margin-bottom:14px;">Tất cả mã linh kiện rã đang còn tồn đều đã có thông tin đợt rã đầy đủ.</div>`;

    const invStatusTxt = lastInv
      ? `<strong>${escHtml(lastInv.source_name || "")}</strong> · ${escHtml(lastInv.imported_at || "")} (${fmtQty(lastInv.distinct_codes)} mã, tổng SL ${fmtQty(lastInv.total_qty)})`
      : "Chưa nạp file tồn kho";
    const lkrStatusTxt = lastLkr
      ? `<strong>${escHtml(lastLkr.source_name || "")}</strong> · ${escHtml(lastLkr.imported_at || "")} (${fmtQty(invAdmin.total_lkr_master || 0)} mã LKR)`
      : "Chưa nạp file danh mục LKR";

    return `
      <section class="card" id="khu3-inventory">
        <div class="card-head">
          <div class="card-title">5. Cấu hình Tồn kho Linh kiện &amp; Từ điển Tìm kiếm</div>
          <button class="btn btn-primary btn-sm" id="btnSaveInvCfg" onclick="window.FPlusInventoryView.saveAdminConfig()">💾 Lưu cấu hình Tồn kho &amp; Tìm kiếm</button>
        </div>
        <div class="card-body">
          <div class="grid-2" style="margin-bottom:12px;">
            <div class="path-box" style="font-family:inherit;">
              <div style="font-size:11px;color:#64748B;font-weight:700;margin-bottom:3px;">TỒN KHO BRAVO GẦN NHẤT</div>
              <div style="font-size:12.2px;color:#0F172A;">${invStatusTxt}</div>
            </div>
            <div class="path-box" style="font-family:inherit;">
              <div style="font-size:11px;color:#64748B;font-weight:700;margin-bottom:3px;">DANH MỤC LKR (ĐỢT RÃ &amp; TÌNH TRẠNG) GẦN NHẤT</div>
              <div style="font-size:12.2px;color:#0F172A;">${lkrStatusTxt}</div>
            </div>
          </div>

          ${missingAlert}

          <div class="grid-2">
            <div>
              <div style="font-size:12px;font-weight:700;color:#0F172A;margin-bottom:8px;">
                Bảng đổi tên đầu mã Part# → Tên Nhà cung cấp (NCC)
              </div>
              <div class="grid-wrap" style="max-height:260px;overflow-y:auto;">
                <table class="bi-grid" data-no-autosort="1">
                  <thead>
                    <tr class="sub-row">
                      <th class="th-left">Đầu mã Part#</th>
                      <th class="th-left">Tên NCC hiển thị</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${nccRows || `<tr><td colspan="2" class="td-center" style="color:#64748B;">Chưa phát hiện đầu mã Part# nào.</td></tr>`}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <div style="font-size:12px;font-weight:700;color:#0F172A;margin-bottom:8px;">
                Bảng từ đồng nghĩa tìm kiếm (mỗi dòng 1 nhóm, cách nhau dấu phẩy)
              </div>
              <textarea
                id="invSynonymsBox"
                class="paste-area"
                style="height:260px;font-size:12px;line-height:1.5;"
              >${escHtml(synText)}</textarea>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  async function saveAdminConfig() {
    const btn = document.getElementById("btnSaveInvCfg");
    if (btn) btn.disabled = true;
    try {
      const nccNames = {};
      document.querySelectorAll(".inv-ncc-input").forEach(inp => {
        const pre = (inp.dataset.prefix || "").trim().toUpperCase();
        const val = (inp.value || "").trim();
        if (pre && val) {
          nccNames[pre] = val;
        }
      });

      const synBox = document.getElementById("invSynonymsBox");
      const searchSynonyms = [];
      if (synBox) {
        synBox.value.split(/\r?\n/).forEach(line => {
          const parts = line.split(",").map(x => x.trim()).filter(Boolean);
          if (parts.length >= 2) {
            searchSynonyms.push(parts);
          }
        });
      }

      const res = await fetch("/api/admin/inventory-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ncc_names: nccNames,
          search_synonyms: searchSynonyms
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lưu cấu hình tồn kho thất bại.");

      // Invalidate cached payload so next visit to Inventory screen picks up new NCC/synonyms
      INV_STATE.payload = null;
      if (typeof window.showToast === "function") {
        window.showToast("Đã lưu cấu hình Nhà cung cấp & Từ đồng nghĩa tìm kiếm!", true);
      }
      if (typeof window.loadKhu3 === "function") {
        await window.loadKhu3();
      }
    } catch (err) {
      if (typeof window.showToast === "function") {
        window.showToast(err.message, false);
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  window.FPlusInventoryView = {
    loadAndRender,
    renderAdminCard,
    saveAdminConfig,
    resetFilters,
    showMore,
    sortBy,
    _onSearchInput,
    _clearQuery,
    _setGroup,
    _onFilterChange
  };
})();
