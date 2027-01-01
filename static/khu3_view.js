/* Khu 3: Quản trị data — 5-Tier Smart Admin Module (100% Vanilla JS, Vietnamese UI) */
window.FPlusKhu3 = (function () {
  "use strict";

  const K3 = {
    data: null,
    bravoAuto: null,
    bravoPollTimer: null,
    bravoLiveTimer: null,
    bravoSelectedSnap: "",
    bravoHeaded: false,
    period: "",
    week: "",
    errQuery: "",
    showExportPanel: false,
    showHistoryPanel: false,
    leavePeriodType: "week",
    leaveTram: "",
    container: null,
    stylesInjected: false
  };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtInt(n) {
    if (n == null || n === "" || isNaN(n)) return "—";
    return Math.round(Number(n)).toLocaleString("vi-VN");
  }

  function fmtDec(n, d) {
    if (n == null || n === "" || isNaN(n)) return "—";
    return Number(n).toLocaleString("vi-VN", {
      minimumFractionDigits: d == null ? 1 : d,
      maximumFractionDigits: d == null ? 1 : d
    });
  }

  function toast(msg, ok) {
    if (typeof window.showToast === "function") {
      window.showToast(msg, ok !== false);
    }
  }

  function injectStyles() {
    if (K3.stylesInjected || typeof document === "undefined") return;
    K3.stylesInjected = true;
    const style = document.createElement("style");
    style.id = "khu3ViewStyles";
    style.textContent = `
      .k3-toolbar {
        background: #FFFFFF;
        border: 1px solid #B8C4D4;
        border-radius: 8px;
        padding: 10px 14px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        box-shadow: 0 3px 10px rgba(15, 23, 42, 0.06);
      }
      .k3-toolbar-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .k3-toolbar-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        font-size: 11.8px;
        color: #475569;
      }
      .k3-drawer {
        background: #F8FAFC;
        border: 1px solid #CBD5E1;
        border-radius: 8px;
        padding: 12px 14px;
      }
      .k3-alert-card {
        background: #FFFBEB;
        border: 1.5px solid #F59E0B;
        border-radius: 8px;
        padding: 12px 14px;
        box-shadow: 0 3px 10px rgba(245, 158, 11, 0.14);
      }
      .k3-alert-title {
        font-size: 13.5px;
        font-weight: 800;
        color: #92400E;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 8px;
      }
      .k3-alert-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        background: #FFFFFF;
        border: 1px solid #FDE68A;
        border-radius: 6px;
        padding: 8px 10px;
        margin-bottom: 6px;
      }
      .k3-live-stage {
        background: #0F172A;
        border: 1px solid #CBD5E1;
        border-radius: 8px;
        overflow: hidden;
        min-height: 170px;
        display: flex;
        align-items: center;
        justify-content: center;
        position: relative;
      }
      .k3-live-stage img {
        width: 100%;
        max-width: 100%;
        height: auto;
        max-height: 460px;
        object-fit: contain;
        display: block;
        cursor: zoom-in;
      }
      .k3-live-empty {
        color: #94A3B8;
        font-size: 12.5px;
        text-align: center;
        padding: 36px 16px;
        line-height: 1.5;
      }
      .k3-snap-strip {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 10px;
      }
      .k3-snap-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 9px;
        border-radius: 6px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        border: 1.5px solid #CBD5E1;
        background: #FFFFFF;
        color: #1E293B;
        max-width: 100%;
        text-align: left;
        transition: box-shadow 0.12s ease, transform 0.08s ease;
      }
      .k3-snap-btn:hover {
        filter: brightness(0.97);
      }
      .k3-snap-btn.st-ok {
        border-color: #10B981;
        background: #ECFDF5;
        color: #065F46;
      }
      .k3-snap-btn.st-running {
        border-color: #F59E0B;
        background: #FFFBEB;
        color: #92400E;
      }
      .k3-snap-btn.st-error {
        border-color: #EF4444;
        background: #FEF2F2;
        color: #991B1B;
      }
      .k3-snap-btn.active {
        box-shadow: 0 0 0 2px #2563EB;
      }
      .k3-live-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        font-weight: 700;
        padding: 2px 8px;
        border-radius: 999px;
        background: #FEF3C7;
        color: #92400E;
        border: 1px solid #F59E0B;
      }
      .k3-live-modal {
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.9);
        z-index: 9999;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 16px;
        gap: 10px;
      }
      .k3-live-modal img {
        max-width: 96vw;
        max-height: 82vh;
        object-fit: contain;
        border-radius: 8px;
        box-shadow: 0 12px 36px rgba(0, 0, 0, 0.5);
        background: #0F172A;
      }
      .k3-live-modal-bar {
        width: min(96vw, 1100px);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        color: #F8FAFC;
        font-size: 13px;
        font-weight: 600;
      }
      details.k3-tier {
        background: #FFFFFF;
        border: 1px solid #B8C4D4;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(15, 23, 42, 0.07);
        overflow: hidden;
      }
      details.k3-tier > summary {
        list-style: none;
        cursor: pointer;
        background: #F8FAFC;
        border-bottom: 1px solid transparent;
        padding: 11px 15px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        user-select: none;
      }
      details.k3-tier[open] > summary {
        border-bottom-color: #CBD5E1;
      }
      details.k3-tier > summary::-webkit-details-marker { display: none; }
      .k3-sum-left {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14.5px;
        font-weight: 800;
        color: #0F172A;
      }
      .k3-tier-badge {
        background: #DBEAFE;
        color: #1E3A8A;
        font-size: 10.8px;
        font-weight: 800;
        padding: 2px 7px;
        border-radius: 999px;
      }
      .k3-sum-right {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 11.5px;
        color: #475569;
      }
      .k3-chevron {
        display: inline-block;
        transition: transform 0.15s;
        font-size: 11px;
        color: #64748B;
      }
      details.k3-tier[open] .k3-chevron { transform: rotate(90deg); }
      .k3-tier-body { padding: 14px 15px; }
      .k3-eff-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        flex-wrap: wrap;
        background: #EFF6FF;
        border: 1px solid #BFDBFE;
        border-radius: 6px;
        padding: 8px 12px;
        margin-bottom: 12px;
      }
      .k3-eff-left {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        font-size: 12px;
        color: #1E3A8A;
        font-weight: 600;
      }
      .k3-eff-left input[type="date"] {
        height: 28px;
        padding: 0 8px;
        border: 1px solid #93C5FD;
        border-radius: 5px;
        background: #FFFFFF;
        font-weight: 700;
        color: #0F172A;
        font-size: 12px;
      }
      .k3-split {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
        gap: 14px;
      }
      .k3-subcard {
        background: #F8FAFC;
        border: 1px solid #CBD5E1;
        border-radius: 7px;
        padding: 12px;
      }
      .k3-subcard-title {
        font-size: 13.5px;
        font-weight: 700;
        color: #0F172A;
        margin-bottom: 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .k3-mini-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
      }
      .k3-inline-input {
        height: 28px;
        padding: 0 7px;
        border: 1px solid #94A3B8;
        border-radius: 4px;
        font-size: 12px;
        color: #0F172A;
        background: #FFFFFF;
        width: 100%;
        min-width: 60px;
      }
      .k3-pill-list {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 6px;
      }
      .k3-tag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        background: #EFF6FF;
        border: 1px solid #BFDBFE;
        color: #1E3A8A;
        padding: 3px 8px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 600;
      }
      .k3-tag button {
        border: none;
        background: transparent;
        color: #DC2626;
        font-weight: 800;
        cursor: pointer;
        font-size: 12px;
        padding: 0 2px;
      }
      .k3-sum-kpi {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: #ECFDF5;
        border: 1px solid #86EFAC;
        color: #14532D;
        padding: 4px 10px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 700;
      }
      @media (max-width: 960px) {
        .k3-split { grid-template-columns: 1fr; }
        .k3-mini-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 560px) {
        .k3-mini-grid { grid-template-columns: 1fr; }
        .k3-toolbar { padding: 8px 10px; }
        .k3-tier-body { padding: 10px; }
      }
    `;
    document.head.appendChild(style);
  }

  function renderAlertsHtml(alerts, errorGroups) {
    const a = alerts || { total_alerts: 0, muc_do: [], tram: [], nha_cung_cap: [], ma_loi: [] };
    const total = Number(a.total_alerts || 0);
    const displayStyle = total > 0 ? "display:block;" : "display:none;";
    if (total === 0) {
      return `<section class="k3-alert-card" id="k3AlertBox" style="${displayStyle}" data-total-alerts="0"></section>`;
    }

    const itemsHtml = [];
    (a.muc_do || []).forEach((it, idx) => {
      itemsHtml.push(`
        <div class="k3-alert-item">
          <div>
            <span class="status-pill sp-amber">Mức độ giao dịch mới</span>
            <strong style="margin-left:6px;">${esc(it.code)}</strong>
            <span style="color:#64748B;font-size:11.5px;">(${fmtInt(it.count)} phiếu)</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <input type="number" step="0.5" min="0" value="1.0" id="k3NewMd_${idx}" class="k3-inline-input" style="width:74px;" title="Hệ số quy đổi KTV">
            <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.assignNewCode('muc_do', ${JSON.stringify(it.code).replace(/"/g, "&quot;")}, 'k3NewMd_${idx}')">Gán hệ số</button>
          </div>
        </div>
      `);
    });
    (a.tram || []).forEach((it, idx) => {
      itemsHtml.push(`
        <div class="k3-alert-item">
          <div>
            <span class="status-pill sp-amber">Trạm mới</span>
            <strong style="margin-left:6px;">${esc(it.code)}</strong>
            <span style="color:#64748B;font-size:11.5px;">(${fmtInt(it.count)} phiếu)</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <input type="number" step="0.5" min="1" value="6" id="k3NewTrKtv_${idx}" class="k3-inline-input" style="width:68px;" placeholder="KTV" title="Định mức KTV/ngày">
            <input type="number" step="0.5" min="1" value="6" id="k3NewTrDp_${idx}" class="k3-inline-input" style="width:68px;" placeholder="ĐP" title="Định mức ĐP/ngày">
            <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.assignNewStation(${JSON.stringify(it.code).replace(/"/g, "&quot;")}, 'k3NewTrKtv_${idx}', 'k3NewTrDp_${idx}')">Gán định mức</button>
          </div>
        </div>
      `);
    });
    (a.nha_cung_cap || []).forEach((it, idx) => {
      itemsHtml.push(`
        <div class="k3-alert-item">
          <div>
            <span class="status-pill sp-amber">Đối tác mới</span>
            <strong style="margin-left:6px;">${esc(it.code)}</strong>
            <span style="color:#64748B;font-size:11.5px;">(${fmtInt(it.count)} phiếu)</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <input type="text" value="" placeholder="Mã viết tắt" id="k3NewNcc_${idx}" class="k3-inline-input" style="width:96px;">
            <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.assignNewCode('nha_cung_cap', ${JSON.stringify(it.code).replace(/"/g, "&quot;")}, 'k3NewNcc_${idx}')">Lưu đối tác</button>
          </div>
        </div>
      `);
    });
    const grpOpts = (errorGroups || ["Khác"]).map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join("");
    (a.ma_loi || []).forEach((it, idx) => {
      itemsHtml.push(`
        <div class="k3-alert-item">
          <div>
            <span class="status-pill sp-amber">Mã lỗi mới</span>
            <strong style="margin-left:6px;">${esc(it.code)}</strong>
            <span style="color:#64748B;font-size:11.5px;">(${fmtInt(it.count)} phiếu)</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <select id="k3NewErr_${idx}" class="k3-inline-input" style="width:150px;">${grpOpts}</select>
            <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.assignNewCode('ma_loi', ${JSON.stringify(it.code).replace(/"/g, "&quot;")}, 'k3NewErr_${idx}')">Gán nhóm lỗi</button>
          </div>
        </div>
      `);
    });
    (a.lkr_codes || []).forEach((it) => {
      const codeStr = typeof it === "string" ? it : (it.code || it.batch_key || "");
      const cntStr = (it && it.count != null) ? ` (${fmtInt(it.count)} dòng)` : "";
      itemsHtml.push(`
        <div class="k3-alert-item">
          <div>
            <span class="status-pill sp-amber">Mã LK rã mới chưa gán lô</span>
            <strong style="margin-left:6px;">${esc(codeStr)}</strong>
            <span style="color:#64748B;font-size:11.5px;">${cntStr}</span>
          </div>
          <div>
            <button type="button" class="btn btn-secondary btn-sm" onclick="var el=document.getElementById('khu3-recovery');if(el){el.open=true;el.scrollIntoView({behavior:'smooth'});}">Mở danh mục lô thu hồi</button>
          </div>
        </div>
      `);
    });

    return `
      <section class="k3-alert-card" id="k3AlertBox" style="${displayStyle}" data-total-alerts="${total}">
        <div class="k3-alert-title">
          <span>⚠️ Phát hiện mã mới phát sinh (${total} mã chưa có trong danh mục chuẩn)</span>
          <span style="font-size:11.5px;font-weight:600;color:#78350F;">Gán nhanh 1 chạm để báo cáo tính chính xác ngay</span>
        </div>
        ${itemsHtml.join("")}
      </section>
    `;
  }

  function renderHTML(state) {
    const d = state || {};
    const meta = d.meta || {};
    const drv = d.drive_info || {};
    const t1 = d.tier1_targets || { rows: [], available_periods: [] };
    const t2 = d.tier2_workdays_leaves || { recent_weeks: [], leaves: [] };
    const t3 = d.tier3_stations_norms || { stations: [] };
    const t4 = d.tier4_weights_sla || { tx_weights: {}, ncc_list: [], warranty_kks_reasons: [], error_map: { items: [], groups: [] } };
    const t5 = d.tier5_base_cycle || {};
    const rem = d.remote_info || d.remote_access || {};
    const staffOpts = d.staff_options || {};
    const hist = Array.isArray(d.history) ? d.history : [];

    const activeStations = (t3.stations || []).map(s => s.tram);
    const selPeriod = t1.selected_period || meta.selected_period || "2026-12";
    const periodOpts = (t1.available_periods || [selPeriod]).map(pk => {
      const lbl = `Tháng ${parseInt(pk.slice(5, 7), 10)}/${pk.slice(0, 4)} (${pk})`;
      return `<option value="${esc(pk)}" ${pk === selPeriod ? "selected" : ""}>${esc(lbl)}</option>`;
    }).join("");

    let monthDtSum = 0;
    let monthVolSum = 0;
    const t1RowsHtml = (t1.rows || []).map(r => {
      if (r.dt_target != null && !isNaN(r.dt_target)) monthDtSum += Number(r.dt_target);
      if (r.vol_target != null && !isNaN(r.vol_target)) monthVolSum += Number(r.vol_target);
      const kindBadge = r.kind === "Shop"
        ? `<span class="status-pill sp-amber" style="padding:1px 7px;font-size:10.5px;">Shop</span>`
        : `<span class="status-pill sp-blue" style="padding:1px 7px;font-size:10.5px;">Hub</span>`;
      return `
        <tr data-pk="${esc(selPeriod)}" data-tram="${esc(r.tram)}">
          <td class="td-left" data-label="Trạm">${esc(r.tram)}</td>
          <td class="td-center" data-label="Loại">${kindBadge}</td>
          <td data-label="Mục tiêu DT (đ)"><input class="tbl-input k3-t-dt" type="number" step="1000000" value="${r.dt_target != null ? r.dt_target : ""}"></td>
          <td data-label="Mục tiêu SL (máy)"><input class="tbl-input k3-t-vol" type="number" step="1" value="${r.vol_target != null ? r.vol_target : ""}"></td>
          <td data-label="DT Tháng trước (đ)"><input class="tbl-input k3-t-m1r" type="number" step="1000000" value="${r.m1_rev_override != null ? r.m1_rev_override : ""}"></td>
          <td data-label="SL Tháng trước (máy)"><input class="tbl-input k3-t-m1v" type="number" step="1" value="${r.m1_vol_override != null ? r.m1_vol_override : ""}"></td>
        </tr>
      `;
    }).join("");

    // Export dropdown panel (hidden by default)
    const expStOpts = `<option value="ALL">Toàn hệ thống</option>` +
      activeStations.map(tr => `<option value="${esc(tr)}">${esc(tr)}</option>`).join("");
    const defExpGran = K3.expGranularity || "week";
    const defExpPeriod = K3.expPeriod || (defExpGran === "week" ? "2026-W52" : defExpGran === "month" ? "2026-12" : defExpGran === "quarter" ? "2026-Q4" : "2026");
    const exportPanelHtml = K3.showExportPanel ? `
      <div class="k3-drawer" id="k3ExportDrawer">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <strong style="font-size:12.5px;color:#0F172A;">📥 Xuất báo cáo Excel tổng hợp (Tuần / Tháng / Quý / Năm)</strong>
          <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.toggleExportPanel()">✕ Đóng</button>
        </div>
        <div class="grid-4">
          <div class="form-field">
            <label>Mốc thời gian</label>
            <select id="k3ExpGranularity" onchange="FPlusKhu3.onExpGranularityChange(this.value)">
              <option value="week" ${defExpGran === "week" ? "selected" : ""}>Theo Tuần (VD: 2026-W52)</option>
              <option value="month" ${defExpGran === "month" ? "selected" : ""}>Theo Tháng (VD: 2026-12)</option>
              <option value="quarter" ${defExpGran === "quarter" ? "selected" : ""}>Theo Quý (VD: 2026-Q4)</option>
              <option value="year" ${defExpGran === "year" ? "selected" : ""}>Theo Năm (VD: 2026)</option>
            </select>
          </div>
          <div class="form-field">
            <label>Kỳ trích xuất</label>
            <input type="text" id="k3ExpPeriod" value="${esc(defExpPeriod)}" placeholder="2026-W52 / 2026-12 / 2026-Q4 / 2026">
          </div>
          <div class="form-field">
            <label>Tính theo ngày</label>
            <select id="k3ExpDateField">
              <option value="ngay_tra">Ngày xuất trả</option>
              <option value="ngay_nhan">Ngày nhận</option>
            </select>
          </div>
          <div class="form-field">
            <label>Lọc Trạm</label>
            <select id="k3ExpTram">${expStOpts}</select>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px;">
          <button type="button" class="btn btn-green" onclick="FPlusKhu3.doExportExcel()">📥 Tải file Excel 4 sheet</button>
        </div>
      </div>
    ` : "";

    // History & Rollback panel (closed by default)
    const histRowsHtml = hist.length
      ? hist.slice(0, 20).map(h => `
          <tr>
            <td class="td-left mono" data-label="Thời gian">${esc(h.created_at || "")}</td>
            <td class="td-center" data-label="Nguồn">${esc(h.origin || "Khởi tạo")}</td>
            <td class="td-left" data-label="Tên file">${esc(h.source_name || "")}</td>
            <td class="td-center mono" data-label="Mới / Cập nhật">+${fmtInt(h.inserted_count)} / ${fmtInt(h.updated_count)}</td>
            <td class="td-center mono" data-label="Ngày D">${esc(h.resulting_date_d || "—")}</td>
            <td class="td-center" data-label="Khôi phục">
              ${(h.import_mode !== "baseline" && (h.has_backup || h.backup_file))
                ? `<button type="button" class="btn btn-danger btn-sm" onclick="FPlusKhu3.doRollback(${Number(h.id)}, ${JSON.stringify(h.source_name || "").replace(/"/g, "&quot;")})">↺ Khôi phục</button>`
                : `<span style="color:#94A3B8;font-size:11px;">${h.import_mode === "baseline" ? "Mốc gốc" : "—"}</span>`}
            </td>
          </tr>
        `).join("")
      : `<tr><td colspan="6" class="td-center" style="color:#64748B;">Chưa có lịch sử nạp dữ liệu.</td></tr>`;

    const historyPanelHtml = K3.showHistoryPanel ? `
      <div class="k3-drawer" id="k3HistoryDrawer">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <strong style="font-size:12.5px;color:#0F172A;">🕒 Lịch sử nạp dữ liệu &amp; Khôi phục 1 chạm (${hist.length} mốc)</strong>
          <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.toggleHistoryPanel()">✕ Đóng</button>
        </div>
        <div class="grid-wrap">
          <table class="bi-grid" data-no-autosort="1">
            <thead>
              <tr class="sub-row">
                <th class="th-left">Thời gian</th>
                <th class="th-center">Nguồn</th>
                <th class="th-left">Tên file</th>
                <th class="th-center">Mới / Cập nhật</th>
                <th class="th-center">Ngày D</th>
                <th class="th-center no-sort">Khôi phục</th>
              </tr>
            </thead>
            <tbody>${histRowsHtml}</tbody>
          </table>
        </div>
      </div>
    ` : "";

    // Tier 2: Leaves controls & table
    const leaveTramList = Object.keys(staffOpts).length ? Object.keys(staffOpts) : activeStations;
    const curLeaveTram = (K3.leaveTram && leaveTramList.includes(K3.leaveTram)) ? K3.leaveTram : (leaveTramList[0] || "");
    const staffForTram = staffOpts[curLeaveTram] || [];
    const weekOptsHtml = (t2.recent_weeks || []).map(w =>
      `<option value="${esc(w.week_start)}" ${w.week_start === (t2.selected_week || "") ? "selected" : ""}>${esc(w.label)}</option>`
    ).join("");
    const leavePeriodInputHtml = K3.leavePeriodType === "week"
      ? `<select id="k3LeavePeriodKey" class="k3-inline-input">${weekOptsHtml}</select>`
      : `<select id="k3LeavePeriodKey" class="k3-inline-input">${periodOpts}</select>`;

    const leaveRowsHtml = (t2.leaves || []).length
      ? t2.leaves.map(lv => `
          <tr>
            <td class="td-left mono" data-label="Kỳ">${lv.period_type === "week" ? "Tuần " : "Tháng "}${esc(lv.period_key)}</td>
            <td class="td-left" data-label="Trạm">${esc(lv.tram)}</td>
            <td class="td-left" data-label="Nhân sự">${esc(lv.staff_name)}${lv.role ? ` <span style="color:#64748B;font-size:11px;">(${esc(lv.role)})</span>` : ""}</td>
            <td class="mono" data-label="Số ngày phép">${fmtDec(lv.leave_days, 1)}</td>
            <td class="td-text" data-label="Ghi chú">${esc(lv.note || "—")}</td>
            <td class="td-center" data-label="Thao tác">
              <button type="button" class="btn btn-danger btn-sm" onclick="FPlusKhu3.deleteLeave(${Number(lv.id)})">Xóa</button>
            </td>
          </tr>
        `).join("")
      : `<tr><td colspan="6" class="td-center" style="color:#64748B;padding:12px;">Chưa có lịch nghỉ phép riêng nào được nhập.</td></tr>`;

    // Tier 3: Stations & Norms table
    const t3RowsHtml = (t3.stations || []).map((s, idx) => `
      <tr class="k3-st-row" data-idx="${idx}">
        <td class="td-left" data-label="Tên Trạm / Shop"><input type="text" class="k3-inline-input k3-st-name" value="${esc(s.tram)}"></td>
        <td class="td-center" data-label="Loại">
          <select class="k3-inline-input k3-st-kind">
            <option value="Hub" ${s.kind !== "Shop" ? "selected" : ""}>Hub</option>
            <option value="Shop" ${s.kind === "Shop" ? "selected" : ""}>Shop</option>
          </select>
        </td>
        <td class="td-left" data-label="Phân hạng"><input type="text" class="k3-inline-input k3-st-tier" value="${esc(s.tier || "")}"></td>
        <td data-label="Định mức KTV/ngày"><input type="number" step="0.5" min="0.5" class="tbl-input k3-st-ktv" value="${s.ktv_norm != null ? s.ktv_norm : 6}"></td>
        <td data-label="Định mức ĐP/ngày"><input type="number" step="0.5" min="0.5" class="tbl-input k3-st-dp" value="${s.dp_norm != null ? s.dp_norm : 6}"></td>
        <td class="td-center" data-label="Kiêm nhiệm"><input type="checkbox" class="k3-st-conc" ${s.concurrent ? "checked" : ""}></td>
        <td class="td-center" data-label="Đang mở"><input type="checkbox" class="k3-st-active" ${s.active ? "checked" : ""}></td>
      </tr>
    `).join("");

    // Tier 4: Weights, SLA, NCCs, Warranty reasons, Error map
    const txEntries = Object.entries(t4.tx_weights || {});
    const txRowsHtml = txEntries.map(([k, v]) => `
      <tr class="k3-tx-row">
        <td class="td-left" data-label="Mức độ giao dịch"><input type="text" class="k3-inline-input k3-tx-key" value="${esc(k)}"></td>
        <td data-label="Hệ số quy đổi KTV"><input type="number" step="0.1" min="0" class="tbl-input k3-tx-val" value="${v}"></td>
      </tr>
    `).join("");

    const nccRowsHtml = (t4.ncc_list || []).map(n => `
      <tr class="k3-ncc-row" data-standard="${n.standard ? "1" : "0"}">
        <td class="td-left mono" data-label="Mã viết tắt"><input type="text" class="k3-inline-input k3-ncc-code" value="${esc(n.code)}"></td>
        <td class="td-left" data-label="Tên Đối tác sửa ngoài"><input type="text" class="k3-inline-input k3-ncc-name" value="${esc(n.name)}"></td>
        <td class="td-center" data-label="Phân loại">${n.standard ? '<span class="status-pill sp-blue" style="padding:1px 6px;font-size:10.5px;">14 chuẩn</span>' : '<span class="status-pill sp-slate" style="padding:1px 6px;font-size:10.5px;">Phát sinh</span>'}</td>
      </tr>
    `).join("");

    const warReasons = (t4.warranty_kks_reasons || []).join("\n");
    const errMap = t4.error_map || { total: 0, groups: [], items: [] };
    const errRowsHtml = (errMap.items || []).map(e => `
      <tr>
        <td class="td-left mono" data-label="Mã lỗi hệ thống">${esc(e.ma_loi_he_thong)}</td>
        <td class="td-left" data-label="Diễn giải tiếng Việt">${esc(e.ma_loi_tv)}</td>
        <td class="td-left" data-label="Nhóm mã lỗi">${esc(e.nhom_ma_loi)}</td>
      </tr>
    `).join("");

    const todayIso = meta.active_date_d || new Date().toISOString().slice(0, 10);
    const remCodesHtml = (rem.passcode || rem.staff_passcode)
      ? `<span class="status-pill sp-blue mono" title="Mã truy cập từ xa">🔑 Mã Quản lý: <strong>${esc(rem.passcode || "—")}</strong> · Mã Nhân viên: <strong>${esc(rem.staff_passcode || "—")}</strong></span>`
      : "";

    return `
      <!-- Thanh công cụ mảnh trên đầu (1 dòng) -->
      <section class="k3-toolbar" id="khu3-toolbar">
        <div class="k3-toolbar-actions">
          <button type="button" class="btn btn-primary btn-sm" id="k3BtnOpenDrive" onclick="FPlusKhu3.openDrive()">📂 Mở thư mục Google Drive</button>
          <button type="button" class="btn btn-green btn-sm" id="k3BtnScanDrive" onclick="FPlusKhu3.scanDrive()">🔄 Quét dữ liệu mới từ Drive</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.toggleExportPanel()">📥 Xuất báo cáo Excel (Tháng/Quý/Năm)</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.toggleHistoryPanel()">🕒 Lịch sử nạp &amp; Khôi phục</button>
        </div>
        <div class="k3-toolbar-meta">
          ${remCodesHtml}
          <span class="status-pill sp-green"><span class="dot-glow"></span>${drv.running ? "Drive đang tự động theo dõi" : "Drive sẵn sàng"}</span>
          <span class="mono"><strong>${fmtInt(meta.total_tickets)}</strong> phiếu · Ngày D: <strong>${esc(meta.active_date_d || "—")}</strong></span>
        </div>
      </section>

      ${exportPanelHtml}
      ${historyPanelHtml}

      <!-- Hộp cảnh báo thông minh: tự ẩn hoàn toàn khi total_alerts === 0 -->
      ${renderAlertsHtml(d.alerts, errMap.groups)}

      <!-- Tầng 1 (Mở sẵn): Mục tiêu Doanh thu & Sản lượng theo Tháng -->
      <details class="k3-tier" id="khu3-tier1" open>
        <summary>
          <div class="k3-sum-left">
            <span class="k3-chevron">▶</span>
            <span class="k3-tier-badge">Tầng 1</span>
            <span>Mục tiêu Doanh thu &amp; Sản lượng theo Tháng</span>
          </div>
          <div class="k3-sum-right">
            <span class="k3-sum-kpi">Mục tiêu năm ${esc(t1.selected_year || "")}: <span class="mono">${fmtInt(t1.annual_dt_target)} đ</span></span>
          </div>
        </summary>
        <div class="k3-tier-body">
          <div class="grid-2" style="margin-bottom:10px;padding:8px 10px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;">
            <div class="form-field">
              <label>Mục tiêu Doanh thu Năm 2026 (đ)</label>
              <input type="number" step="100000000" id="k3AnnualDt2026" value="${(t1.annual_targets && t1.annual_targets['2026'] != null) ? t1.annual_targets['2026'] : 20000000000}">
            </div>
            <div class="form-field">
              <label>Mục tiêu Doanh thu Năm 2027 (đ)</label>
              <input type="number" step="100000000" id="k3AnnualDt2027" value="${(t1.annual_targets && t1.annual_targets['2027'] != null) ? t1.annual_targets['2027'] : 31480000000}">
            </div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <label style="font-size:12px;font-weight:700;color:#475569;">Chọn kỳ tháng:</label>
              <select id="k3TargetPeriodSel" onchange="FPlusKhu3.changePeriod(this.value)" style="height:30px;padding:0 10px;border:1px solid #94A3B8;border-radius:6px;font-weight:700;font-size:12px;">
                ${periodOpts}
              </select>
              <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.copyPrevTargets()">📋 Sao chép từ tháng trước</button>
            </div>
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <span style="font-size:12px;color:#334155;">Tổng kỳ <strong>${esc(selPeriod)}</strong>: <strong class="mono">${fmtInt(monthDtSum)} đ</strong> · <strong class="mono">${fmtInt(monthVolSum)}</strong> máy</span>
              <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.saveTargets()">💾 Lưu chỉ tiêu tháng</button>
            </div>
          </div>
          <div class="grid-wrap">
            <table class="bi-grid" id="k3TargetsTable" data-no-autosort="1">
              <thead>
                <tr class="sub-row">
                  <th class="th-left">Trạm / Shop</th>
                  <th class="th-center">Loại</th>
                  <th>Mục tiêu DT (đ)</th>
                  <th>Mục tiêu SL (máy)</th>
                  <th>DT Tháng trước (đ)</th>
                  <th>SL Tháng trước (máy)</th>
                </tr>
              </thead>
              <tbody>${t1RowsHtml}</tbody>
            </table>
          </div>
        </div>
      </details>

      <!-- Tầng 2 (Mở sẵn): Ngày công, Lịch nghỉ lễ & Nghỉ phép riêng từng Nhân sự -->
      <details class="k3-tier" id="khu3-tier2" open>
        <summary>
          <div class="k3-sum-left">
            <span class="k3-chevron">▶</span>
            <span class="k3-tier-badge">Tầng 2</span>
            <span>Ngày công, Lịch nghỉ lễ &amp; Nghỉ phép riêng từng Nhân sự</span>
          </div>
          <div class="k3-sum-right">
            <span>Đang lưu <strong>${(t2.leaves || []).length}</strong> lượt nghỉ phép</span>
          </div>
        </summary>
        <div class="k3-tier-body">
          <div class="k3-split">
            <!-- Trái: Lịch nghỉ lễ -->
            <div class="k3-subcard">
              <div class="k3-subcard-title">
                <span>📅 Ngày công chuẩn &amp; Lịch nghỉ lễ chung</span>
                <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.saveHolidays()">💾 Lưu lịch lễ</button>
              </div>
              <div class="k3-mini-grid" style="margin-bottom:10px;">
                <div class="form-field">
                  <label>Ngày công tham chiếu (Daily)</label>
                  <input type="number" step="0.5" min="1" max="31" id="k3StdWorkdays" value="${t2.std_month_workdays != null ? t2.std_month_workdays : 24}">
                </div>
                <div class="form-field">
                  <label>Ngày công chuẩn tháng DL (Tuần)</label>
                  <input type="number" step="0.5" min="1" max="31" id="k3WeeklyCalStdWd" value="${t2.weekly_calendar_std_workdays != null ? t2.weekly_calendar_std_workdays : 23}">
                </div>
                <div class="form-field">
                  <label>Điều chỉnh nghỉ lễ thêm</label>
                  <input type="number" step="0.5" min="0" max="15" id="k3HolidayAdj" value="${t2.holiday_adjust_days != null ? t2.holiday_adjust_days : 0}">
                </div>
              </div>
              <div class="form-field">
                <label>Danh sách ngày nghỉ lễ (YYYY-MM-DD hoặc từ..đến)</label>
                <textarea class="paste-area" id="k3HolidayDates" style="height:96px;font-size:12px;">${esc(t2.holiday_dates || "")}</textarea>
                <span style="font-size:11px;color:#64748B;">Hệ thống tự trừ ngày nghỉ lễ khi tính ngày công thực tế và thời gian xử lý đúng hạn.</span>
              </div>
            </div>

            <!-- Phải: Nghỉ phép riêng từng Nhân sự -->
            <div class="k3-subcard">
              <div class="k3-subcard-title">
                <span>🧑‍🔧 Nghỉ phép riêng từng Nhân sự (tự trừ ngày công khi tính NSLĐ)</span>
              </div>
              <div class="k3-mini-grid" style="margin-bottom:8px;">
                <div class="form-field">
                  <label>Áp dụng theo</label>
                  <select id="k3LeavePeriodType" onchange="FPlusKhu3.onLeaveTypeChange(this.value)">
                    <option value="week" ${K3.leavePeriodType === "week" ? "selected" : ""}>Theo Tuần</option>
                    <option value="month" ${K3.leavePeriodType === "month" ? "selected" : ""}>Theo Tháng</option>
                  </select>
                </div>
                <div class="form-field">
                  <label>Chọn kỳ</label>
                  ${leavePeriodInputHtml}
                </div>
                <div class="form-field">
                  <label>Trạm</label>
                  <select id="k3LeaveTram" onchange="FPlusKhu3.onLeaveTramChange(this.value)">
                    ${leaveTramList.map(tr => `<option value="${esc(tr)}" ${tr === curLeaveTram ? "selected" : ""}>${esc(tr)}</option>`).join("")}
                  </select>
                </div>
              </div>
              <div class="k3-mini-grid" style="margin-bottom:10px;">
                <div class="form-field">
                  <label>Nhân sự</label>
                  <select id="k3LeaveStaff">
                    ${staffForTram.length
                      ? staffForTram.map(s => `<option value="${esc(s.staff_name)}" data-role="${esc(s.role)}">${esc(s.staff_name)} (${esc(s.role)})</option>`).join("")
                      : `<option value="">Chưa có dữ liệu nhân sự</option>`}
                  </select>
                </div>
                <div class="form-field">
                  <label>Số ngày nghỉ phép</label>
                  <input type="number" step="0.5" min="0.5" max="15" value="1" id="k3LeaveDays">
                </div>
                <div class="form-field">
                  <label>Ghi chú</label>
                  <div style="display:flex;gap:6px;">
                    <input type="text" id="k3LeaveNote" placeholder="VD: Nghỉ phép năm" style="flex:1;min-width:0;">
                    <button type="button" class="btn btn-green btn-sm" style="height:34px;" onclick="FPlusKhu3.saveLeave()">+ Lưu</button>
                  </div>
                </div>
              </div>
              <div class="grid-wrap">
                <table class="bi-grid" data-no-autosort="1">
                  <thead>
                    <tr class="sub-row">
                      <th class="th-left">Kỳ</th>
                      <th class="th-left">Trạm</th>
                      <th class="th-left">Nhân sự</th>
                      <th>Số ngày phép</th>
                      <th class="th-left">Ghi chú</th>
                      <th class="th-center no-sort">Xóa</th>
                    </tr>
                  </thead>
                  <tbody>${leaveRowsHtml}</tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </details>

      <!-- Tầng 3 (Thu gọn mặc định): Danh sách Trạm & Định mức NSLĐ -->
      <details class="k3-tier" id="khu3-tier3">
        <summary>
          <div class="k3-sum-left">
            <span class="k3-chevron">▶</span>
            <span class="k3-tier-badge">Tầng 3</span>
            <span>Danh sách Trạm (Hub &amp; Shop) &amp; Định mức Năng suất KTV / Điều phối</span>
          </div>
          <div class="k3-sum-right">
            <span>${(t3.stations || []).length} đơn vị · Hiệu lực từ <strong class="mono">${esc(t3.effective_from || "2025-01-01")}</strong></span>
          </div>
        </summary>
        <div class="k3-tier-body">
          <div class="k3-eff-bar">
            <div class="k3-eff-left">
              <span>📅 Áp dụng từ ngày:</span>
              <input type="date" id="k3T3EffFrom" value="${esc(todayIso)}">
              <span style="font-weight:500;color:#475569;">(Số liệu lịch sử trước ngày này giữ nguyên không đổi)</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.addStationRow()">+ Thêm Trạm / Shop</button>
              <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.saveStationsNorms()">💾 Lưu định mức trạm</button>
            </div>
          </div>
          <div class="grid-wrap">
            <table class="bi-grid" id="k3StationsTable" data-no-autosort="1">
              <thead>
                <tr class="sub-row">
                  <th class="th-left">Tên Trạm / Shop</th>
                  <th class="th-center">Loại</th>
                  <th class="th-left">Phân hạng</th>
                  <th>Định mức KTV/ngày</th>
                  <th>Định mức ĐP/ngày</th>
                  <th class="th-center">Kiêm nhiệm</th>
                  <th class="th-center">Đang mở</th>
                </tr>
              </thead>
              <tbody id="k3StationsTbody">${t3RowsHtml}</tbody>
            </table>
          </div>
        </div>
      </details>

      <!-- Tầng 4 (Thu gọn mặc định): Hệ số công, Mốc Đúng hạn, Đối tác & Mã lỗi -->
      <details class="k3-tier" id="khu3-tier4">
        <summary>
          <div class="k3-sum-left">
            <span class="k3-chevron">▶</span>
            <span class="k3-tier-badge">Tầng 4</span>
            <span>Hệ số công kỹ thuật, Mốc Đúng hạn (5/7 ngày), Đối tác &amp; Danh mục Mã lỗi</span>
          </div>
          <div class="k3-sum-right">
            <span>Hiệu lực từ <strong class="mono">${esc(t4.effective_from || "2025-01-01")}</strong> · ${fmtInt(errMap.total)} mã lỗi</span>
          </div>
        </summary>
        <div class="k3-tier-body">
          <div class="k3-eff-bar">
            <div class="k3-eff-left">
              <span>📅 Áp dụng từ ngày:</span>
              <input type="date" id="k3T4EffFrom" value="${esc(todayIso)}">
            </div>
            <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.saveWeightsSla()">💾 Lưu hệ số, mốc đúng hạn &amp; đối tác</button>
          </div>

          <div class="k3-split" style="margin-bottom:14px;">
            <div class="k3-subcard">
              <div class="k3-subcard-title">
                <span>⚙️ Hệ số công kỹ thuật (theo Mức độ giao dịch)</span>
                <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.addTxRow()">+ Thêm mã</button>
              </div>
              <div class="grid-wrap" style="margin-bottom:10px;">
                <table class="bi-grid" data-no-autosort="1">
                  <thead>
                    <tr class="sub-row">
                      <th class="th-left">Mức độ giao dịch</th>
                      <th>Hệ số quy đổi KTV</th>
                    </tr>
                  </thead>
                  <tbody id="k3TxTbody">${txRowsHtml}</tbody>
                </table>
              </div>
              <div class="k3-mini-grid">
                <div class="form-field">
                  <label>Hệ số Điều phối</label>
                  <input type="number" step="0.1" min="0.1" id="k3DpWeight" value="${t4.dp_weight != null ? t4.dp_weight : 1.0}">
                </div>
                <div class="form-field">
                  <label>Mốc Đúng hạn nhanh (ngày)</label>
                  <input type="number" step="1" min="1" id="k3SlaFast" value="${t4.sla_fast_days != null ? t4.sla_fast_days : 5}">
                </div>
                <div class="form-field">
                  <label>Mốc Đúng hạn chuẩn (ngày)</label>
                  <input type="number" step="1" min="1" id="k3SlaStd" value="${t4.sla_standard_days != null ? t4.sla_standard_days : 7}">
                </div>
              </div>
              <div class="k3-mini-grid" style="margin-top:8px;">
                <div class="form-field">
                  <label>Mục tiêu Nội bộ ≤ 5 ngày (%)</label>
                  <input type="number" step="0.5" min="0" max="100" id="k3SlaFastPct" value="${t4.sla_fast_target_pct != null ? t4.sla_fast_target_pct : 90}">
                </div>
                <div class="form-field">
                  <label>Mục tiêu Nội bộ ≤ 7 ngày (%)</label>
                  <input type="number" step="0.5" min="0" max="100" id="k3SlaStdPct" value="${t4.sla_standard_target_pct != null ? t4.sla_standard_target_pct : 97}">
                </div>
                <div class="form-field">
                  <label>Mục tiêu Toàn trình FPT Shop (%)</label>
                  <input type="number" step="0.5" min="0" max="100" id="k3FrtSlaPct" value="${t4.frt_sla_target_pct != null ? t4.frt_sla_target_pct : 95}">
                </div>
              </div>
              <div class="form-field" style="margin-top:10px;">
                <label>Lý do Bảo hành loại trừ khi tính tỷ lệ KKS (mỗi dòng 1 lý do)</label>
                <textarea class="paste-area" id="k3WarReasons" style="height:64px;font-size:12px;">${esc(warReasons)}</textarea>
              </div>
            </div>

            <div class="k3-subcard">
              <div class="k3-subcard-title">
                <span>🤝 Danh sách Đối tác sửa ngoài (${(t4.ncc_list || []).length} đơn vị)</span>
                <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.addNccRow()">+ Thêm đối tác</button>
              </div>
              <div class="grid-wrap" style="max-height:310px;overflow-y:auto;">
                <table class="bi-grid" data-no-autosort="1">
                  <thead>
                    <tr class="sub-row">
                      <th class="th-left">Mã viết tắt</th>
                      <th class="th-left">Tên Đối tác sửa ngoài</th>
                      <th class="th-center">Phân loại</th>
                    </tr>
                  </thead>
                  <tbody id="k3NccTbody">${nccRowsHtml}</tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- Tra cứu & thêm nhanh Nhóm Mã lỗi -->
          <div class="k3-subcard">
            <div class="k3-subcard-title">
              <span>🔎 Tra cứu &amp; thêm nhanh Danh mục Nhóm Mã lỗi (${fmtInt(errMap.total)} mã đã phân nhóm)</span>
            </div>
            <div class="grid-4" style="margin-bottom:10px;">
              <div class="form-field">
                <label>Tìm mã lỗi</label>
                <div style="display:flex;gap:6px;">
                  <input type="text" id="k3ErrSearch" value="${esc(K3.errQuery)}" placeholder="Nhập mã hoặc nhóm..." style="flex:1;min-width:0;">
                  <button type="button" class="btn btn-secondary btn-sm" style="height:34px;" onclick="FPlusKhu3.searchErrorMap()">Tìm</button>
                </div>
              </div>
              <div class="form-field">
                <label>Mã lỗi hệ thống</label>
                <input type="text" id="k3AddErrCode" placeholder="VD: B01 - Battery...">
              </div>
              <div class="form-field">
                <label>Diễn giải tiếng Việt</label>
                <input type="text" id="k3AddErrTv" placeholder="VD: Lỗi pin...">
              </div>
              <div class="form-field">
                <label>Nhóm mã lỗi</label>
                <div style="display:flex;gap:6px;">
                  <input type="text" id="k3AddErrGrp" list="k3ErrGrpList" placeholder="Chọn hoặc nhập nhóm" style="flex:1;min-width:0;">
                  <datalist id="k3ErrGrpList">${(errMap.groups || []).map(g => `<option value="${esc(g)}">`).join("")}</datalist>
                  <button type="button" class="btn btn-green btn-sm" style="height:34px;" onclick="FPlusKhu3.saveErrorMap()">+ Lưu</button>
                </div>
              </div>
            </div>
            <div class="grid-wrap" style="max-height:220px;overflow-y:auto;">
              <table class="bi-grid" data-no-autosort="1">
                <thead>
                  <tr class="sub-row">
                    <th class="th-left">Mã lỗi hệ thống</th>
                    <th class="th-left">Diễn giải tiếng Việt</th>
                    <th class="th-left">Nhóm mã lỗi</th>
                  </tr>
                </thead>
                <tbody>${errRowsHtml || '<tr><td colspan="3" class="td-center" style="color:#64748B;">Không tìm thấy mã lỗi phù hợp.</td></tr>'}</tbody>
              </table>
            </div>
          </div>
        </div>
      </details>

      <!-- Tự động tải báo cáo Bravo & Chụp ảnh 22:00 -->
      ${renderBravoAutoHtml(K3.bravoAuto)}

      <!-- Danh mục Lô Kho Thu hồi đầu kỳ (FSC & Linh kiện rã) -->
      <details class="k3-tier" id="khu3-recovery">
        <summary>
          <div class="k3-sum-left">
            <span class="k3-chevron">▶</span>
            <span class="k3-tier-badge">Kho thu hồi</span>
            <span>Danh mục Lô Kho Thu hồi đầu kỳ (FSC &amp; Linh kiện rã)</span>
          </div>
          <div class="k3-sum-right">
            <span>Đang cấu hình <strong>${(d.recovery_batches || []).length}</strong> lô</span>
          </div>
        </summary>
        <div class="k3-tier-body">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <span style="font-size:12px;color:#475569;">Quản lý số lượng &amp; giá trị đầu kỳ, tiền bán nguyên và tồn tham chiếu cho Tab 6 Báo cáo Tuần.</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.addRecoveryBatchRow()">+ Thêm lô linh kiện rã mới</button>
              <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.saveRecoveryBatches()">💾 Lưu danh mục lô thu hồi</button>
            </div>
          </div>
          <div class="grid-wrap">
            <table class="bi-grid" id="k3RecoveryTable" data-no-autosort="1">
              <thead>
                <tr class="sub-row">
                  <th class="th-center">Loại</th>
                  <th class="th-left">Tên nhóm / Lô</th>
                  <th>SL đầu kỳ</th>
                  <th>Giá trị đầu kỳ (đ)</th>
                  <th>Tiền bán nguyên (đ)</th>
                  <th>SL tồn TK</th>
                  <th>Giá nhập tồn TK (đ)</th>
                </tr>
              </thead>
              <tbody id="k3RecoveryTbody">
                ${(d.recovery_batches || []).map((b, i) => `
                  <tr class="k3-rec-row" data-order="${b.display_order != null ? b.display_order : (i + 1)}">
                    <td class="td-center" data-label="Loại">
                      <select class="k3-inline-input k3-rec-type" style="width:76px;">
                        <option value="fsc" ${b.batch_type === "fsc" ? "selected" : ""}>FSC</option>
                        <option value="lkr" ${b.batch_type !== "fsc" ? "selected" : ""}>LK rã</option>
                      </select>
                    </td>
                    <td class="td-left" data-label="Tên nhóm / Lô"><input type="text" class="k3-inline-input k3-rec-key" value="${esc(b.batch_key || "")}"></td>
                    <td data-label="SL đầu kỳ"><input type="number" step="1" class="tbl-input k3-rec-sldk" value="${b.sl_dau_ky != null ? b.sl_dau_ky : 0}"></td>
                    <td data-label="Giá trị đầu kỳ"><input type="number" step="100000" class="tbl-input k3-rec-giadk" value="${b.gia_dau_ky != null ? b.gia_dau_ky : 0}"></td>
                    <td data-label="Tiền bán nguyên"><input type="number" step="100000" class="tbl-input k3-rec-banng" value="${b.ban_nguyen != null ? b.ban_nguyen : 0}"></td>
                    <td data-label="SL tồn TK"><input type="number" step="1" class="tbl-input k3-rec-slref" value="${b.so_luong_ton_ref != null ? b.so_luong_ton_ref : 0}"></td>
                    <td data-label="Giá nhập tồn TK"><input type="number" step="100000" class="tbl-input k3-rec-gnref" value="${b.gia_nhap_ton_ref != null ? b.gia_nhap_ton_ref : 0}"></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </details>

      <!-- Tầng 5 (Thu gọn dưới cùng): Quy tắc nền Chu kỳ, Ngày công & Nguồn Doanh thu -->
      <details class="k3-tier" id="khu3-tier5">
        <summary>
          <div class="k3-sum-left">
            <span class="k3-chevron">▶</span>
            <span class="k3-tier-badge">Tầng 5</span>
            <span>Quy tắc nền: Chu kỳ tháng (${t5.cycle_start_day || 25} → ${t5.cycle_end_day || 24}), Ngày công &amp; Nguồn cột Doanh thu</span>
          </div>
          <div class="k3-sum-right">
            <span>Hiệu lực từ <strong class="mono">${esc(t5.effective_from || "2025-01-01")}</strong></span>
          </div>
        </summary>
        <div class="k3-tier-body">
          <div class="k3-eff-bar">
            <div class="k3-eff-left">
              <span>📅 Áp dụng từ ngày:</span>
              <input type="date" id="k3T5EffFrom" value="${esc(todayIso)}">
            </div>
            <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.saveBaseCycle()">💾 Lưu quy tắc nền</button>
          </div>
          <div class="grid-4" style="margin-bottom:10px;">
            <div class="form-field">
              <label>Ngày bắt đầu chu kỳ</label>
              <input type="number" min="1" max="28" id="k3CycStart" value="${t5.cycle_start_day != null ? t5.cycle_start_day : 25}">
            </div>
            <div class="form-field">
              <label>Ngày kết thúc chu kỳ</label>
              <input type="number" min="1" max="28" id="k3CycEnd" value="${t5.cycle_end_day != null ? t5.cycle_end_day : 24}">
            </div>
            <div class="form-field">
              <label>Nguồn cột Doanh thu</label>
              <select id="k3RevField">
                <option value="tien_bg_chot" ${t5.revenue_field === "tien_bg_chot" ? "selected" : ""}>Số tiền báo giá chốt</option>
                <option value="con_phai_tt" ${t5.revenue_field === "con_phai_tt" ? "selected" : ""}>Còn phải thanh toán</option>
              </select>
            </div>
            <div class="form-field">
              <label>Ngày D mặc định</label>
              <input type="date" id="k3ActiveDateD" value="${esc(t5.active_date_d || meta.active_date_d || "2026-12-25")}">
            </div>
          </div>
          <div class="k3-mini-grid">
            <div class="form-field">
              <label>Ngày công Thứ 2 – Thứ 6</label>
              <input type="number" step="0.5" min="0" max="1" id="k3WdWeekday" value="${t5.weekday_workday != null ? t5.weekday_workday : 1.0}">
            </div>
            <div class="form-field">
              <label>Ngày công Thứ 7</label>
              <input type="number" step="0.5" min="0" max="1" id="k3WdSat" value="${t5.saturday_workday != null ? t5.saturday_workday : 0.5}">
            </div>
            <div class="form-field">
              <label>Ngày công Chủ Nhật</label>
              <input type="number" step="0.5" min="0" max="1" id="k3WdSun" value="${t5.sunday_workday != null ? t5.sunday_workday : 0.0}">
            </div>
          </div>
        </div>
      </details>
    `;
  }

  function renderBravoAutoHtml(ba) {
    const cfg = (ba && ba.config) || {
      schedule_time: "22:00",
      weekly_so_weekday: 3,
      unit_code: "G00",
      capture_screenshots: true
    };
    const cred = (ba && ba.credentials) || { username: "", has_password: false };
    const cloud = (ba && ba.cloud_sync) || {
      has_token: false,
      manager_url: "https://dlquang011994.github.io/fplus-quanly/",
      staff_url: "https://dlquang011994.github.io/fplus-nhanvien/"
    };
    const st = (ba && ba.state) || {
      running: false,
      step: "",
      last_run_at: "",
      last_status: "idle",
      last_message: "Chưa chạy lần nào.",
      last_files: [],
      last_screenshot_dir: ""
    };
    const sched = (ba && ba.schedule) || { installed: false, time: "", detail: "Chưa kiểm tra lịch." };

    let statusPill = `<span class="status-pill sp-slate">Chưa chạy</span>`;
    if (st.running) {
      statusPill = `<span class="status-pill sp-amber">Đang chạy...</span>`;
    } else if (st.last_status === "success") {
      statusPill = `<span class="status-pill sp-green">Thành công</span>`;
    } else if (st.last_status === "partial") {
      statusPill = `<span class="status-pill sp-amber">Chưa cập nhật được 2 Link Online</span>`;
    } else if (st.last_status === "error") {
      statusPill = `<span class="status-pill sp-red">Có lỗi</span>`;
    }

    const cloudPill = cloud.has_token
      ? `<span class="status-pill sp-green">Đã kết nối — tự động đẩy số mới mỗi đêm</span>`
      : `<span class="status-pill sp-amber">Chưa có mã khóa — cần dán 1 lần để tự đẩy online</span>`;
    const ghPlaceholder = cloud.has_token
      ? "Đã lưu mã khóa đồng bộ (để trống nếu không đổi)"
      : "Dán Mã khóa GitHub (chỉ cần nhập 1 lần)";

    const schedPill = sched.installed
      ? `<span class="status-pill sp-green">Lịch tự động: Đang bật (${esc(sched.time || cfg.schedule_time || "22:00")})</span>`
      : `<span class="status-pill sp-slate">Lịch tự động: Đang tắt</span>`;

    const weekdays = [
      { v: 0, t: "Thứ Hai" },
      { v: 1, t: "Thứ Ba" },
      { v: 2, t: "Thứ Tư" },
      { v: 3, t: "Thứ Năm (mặc định)" },
      { v: 4, t: "Thứ Sáu" },
      { v: 5, t: "Thứ Bảy" },
      { v: 6, t: "Chủ Nhật" }
    ];
    const wdVal = cfg.weekly_so_weekday != null ? Number(cfg.weekly_so_weekday) : 3;
    const wdOpts = weekdays
      .map(w => `<option value="${w.v}" ${wdVal === w.v ? "selected" : ""}>${w.t}</option>`)
      .join("");

    const disabledAttr = st.running ? "disabled" : "";
    const pwdPlaceholder = cred.has_password
      ? "Đã lưu mật khẩu (để trống nếu không đổi)"
      : "Nhập mật khẩu Bravo (lưu bảo mật trên máy)";

    return `
      <details class="k3-tier" id="khu3-bravo-auto">
        <summary>
          <div class="k3-sum-left">
            <span class="k3-chevron">▶</span>
            <span class="k3-tier-badge">Tự động 22:00</span>
            <span>Tự động tải báo cáo Bravo &amp; Chụp ảnh 22:00</span>
          </div>
          <div class="k3-sum-right">
            ${schedPill}
            ${statusPill}
          </div>
        </summary>
        <div class="k3-tier-body">
          <div class="k3-subcard" style="margin-bottom:12px;">
            <div class="k3-subcard-title">
              <span>Trạng thái gần nhất</span>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                ${schedPill}
                ${statusPill}
                <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.refreshBravoAutoStatus()">🔄 Làm mới</button>
              </div>
            </div>
            <div style="font-size:12.5px;color:#1E293B;line-height:1.55;">
              <div><strong>Tiến trình:</strong> ${esc(st.running ? (st.step || "Đang thực hiện...") : (st.last_message || "Chưa chạy lần nào."))}</div>
              ${st.last_run_at ? `<div><strong>Thời điểm chạy gần nhất:</strong> <span class="mono">${esc(st.last_run_at)}</span></div>` : ""}
              ${(st.last_files && st.last_files.length) ? `<div><strong>File đã tải:</strong> ${esc(st.last_files.join(", "))}</div>` : ""}
              ${st.last_screenshot_dir ? `<div><strong>Thư mục ảnh báo cáo:</strong> <span class="mono">${esc(st.last_screenshot_dir)}</span></div>` : ""}
              <div style="color:#64748B;font-size:11.5px;margin-top:4px;">${esc(sched.detail || "")}</div>
            </div>
          </div>

          <div class="k3-split" style="margin-bottom:12px;">
            <div class="k3-subcard">
              <div class="k3-subcard-title"><span>1. Tài khoản đăng nhập Bravo (chỉ cần nhập 1 lần)</span></div>
              <div class="form-field" style="margin-bottom:8px;">
                <label>Tên đăng nhập Bravo</label>
                <input type="text" id="k3BravoUser" value="${esc(cred.username || "")}" placeholder="Nhập tên đăng nhập Bravo">
              </div>
              <div class="form-field" style="margin-bottom:8px;">
                <label>Mật khẩu Bravo</label>
                <input type="password" id="k3BravoPass" value="" autocomplete="new-password" placeholder="${esc(pwdPlaceholder)}">
              </div>
              <div class="form-field" style="margin-bottom:10px;">
                <label>Mã đơn vị Bravo</label>
                <input type="text" id="k3BravoUnit" value="${esc(cfg.unit_code || "G00")}" placeholder="G00">
              </div>
              <div class="form-field" style="padding-top:8px;border-top:1px dashed #E2E8F0;">
                <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                  <span>Mã khóa đồng bộ lên 2 Link Online (GitHub)</span>
                  ${cloudPill}
                </label>
                <input type="password" id="k3GithubToken" value="" autocomplete="new-password" placeholder="${esc(ghPlaceholder)}">
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:6px;font-size:12px;">
                  <a href="${esc(cloud.manager_url)}" target="_blank" rel="noopener" style="color:#0F62FE;font-weight:600;text-decoration:none;">🔗 Mở trang Quản lý Online</a>
                  <a href="${esc(cloud.staff_url)}" target="_blank" rel="noopener" style="color:#0F62FE;font-weight:600;text-decoration:none;">🔗 Mở trang Nhân viên Online</a>
                </div>
              </div>
            </div>

            <div class="k3-subcard">
              <div class="k3-subcard-title"><span>2. Lịch chạy tự động &amp; Chụp ảnh báo cáo</span></div>
              <div class="form-field" style="margin-bottom:8px;">
                <label>Giờ tự động tải báo cáo mỗi tối</label>
                <input type="time" id="k3BravoTime" value="${esc(cfg.schedule_time || "22:00")}">
              </div>
              <div class="form-field" style="margin-bottom:8px;">
                <label>Ngày tải thêm Sổ theo dõi Đơn đặt hàng bán (mỗi tuần 1 lần)</label>
                <select id="k3BravoWeekday">${wdOpts}</select>
              </div>
              <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:#0F172A;cursor:pointer;margin-top:8px;">
                <input type="checkbox" id="k3BravoCapShot" ${cfg.capture_screenshots !== false ? "checked" : ""}>
                <span>Tự động chụp 2 ảnh báo cáo nét lưu vào Google Drive theo ngày sau khi nạp xong</span>
              </label>
              <div style="color:#64748B;font-size:11.5px;margin-top:6px;">Kỳ dữ liệu tự động: từ mùng 1 của 2 tháng trước → hôm nay (toàn quốc G00).</div>
            </div>
          </div>

          <div style="margin-bottom:10px;">
            <label style="display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:#0F172A;cursor:pointer;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:7px 10px;">
              <input type="checkbox" id="k3BravoHeaded" ${K3.bravoHeaded ? "checked" : ""} onchange="FPlusKhu3.toggleBravoHeaded(this.checked)">
              <span>Mở cửa sổ trình duyệt lên màn hình máy tính khi chạy thử (để xem trực tiếp thao tác)</span>
            </label>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" onclick="FPlusKhu3.saveBravoAutoConfig('install')">💾 Lưu cài đặt &amp; Bật lịch tự động</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.saveBravoAutoConfig('')">💾 Chỉ lưu cài đặt</button>
              ${sched.installed ? `<button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.saveBravoAutoConfig('uninstall')">Tắt lịch tự động</button>` : ""}
            </div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" ${disabledAttr} onclick="FPlusKhu3.runBravoAutoNow('daily')">▶ Chạy tải báo cáo ngay</button>
              <button type="button" class="btn btn-secondary btn-sm" ${disabledAttr} onclick="FPlusKhu3.runBravoAutoNow('weekly_so')">📦 Tải Đơn đặt hàng bán</button>
              <button type="button" class="btn btn-secondary btn-sm" ${disabledAttr} onclick="FPlusKhu3.runBravoAutoNow('screenshot_only')">📸 Chụp 2 ảnh báo cáo ngay</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnK3PublishCloud" onclick="FPlusKhu3.publishCloudNow()">☁️ Đẩy số mới lên 2 Link Online ngay</button>
            </div>
          </div>

          ${renderBravoLivePanelHtml(st)}
        </div>
      </details>
    `;
  }

  function renderBravoLivePanelHtml(st) {
    const snaps = Array.isArray(st.snapshots) ? st.snapshots : [];
    const isRunning = !!st.running;
    let activeFile = K3.bravoSelectedSnap || "";
    if (activeFile && activeFile !== "latest.jpg" && !snaps.some(s => s.file === activeFile)) {
      activeFile = "";
    }
    if (!activeFile) {
      if (isRunning) activeFile = "latest.jpg";
      else if (snaps.length) activeFile = snaps[snaps.length - 1].file;
    }

    const activeSnap = snaps.find(s => s.file === activeFile) || null;
    const caption = activeFile === "latest.jpg"
      ? (st.step || "Đang quan sát màn hình trình duyệt Bravo trực tiếp...")
      : (activeSnap ? `[${activeSnap.time || ""}] ${activeSnap.title || ""}` : "Chưa có hình ảnh ghi lại.");

    const imgUrl = activeFile
      ? `/api/khu3/bravo-auto/live-frame?file=${encodeURIComponent(activeFile)}&t=${Date.now()}`
      : "";

    const badgeHtml = isRunning
      ? `<span class="k3-live-badge">● Đang ghi hình trực tiếp (tự làm mới mỗi 2 giây)</span>`
      : (snaps.length ? `<span class="pill ok" style="font-size:11px;">Đã lưu ${snaps.length} mốc hình ảnh</span>` : "");

    const snapButtons = [];
    if (isRunning) {
      snapButtons.push(
        `<button type="button" class="k3-snap-btn st-running ${activeFile === "latest.jpg" ? "active" : ""}" onclick="FPlusKhu3.selectBravoSnap('latest.jpg')">🔴 Trực tiếp (mới nhất)</button>`
      );
    }
    snaps.forEach((s, idx) => {
      const stCls = s.status === "ok" ? "st-ok" : (s.status === "error" ? "st-error" : "st-running");
      const icon = s.status === "ok" ? "✓" : (s.status === "error" ? "✕" : "●");
      const isAct = activeFile === s.file ? "active" : "";
      snapButtons.push(
        `<button type="button" class="k3-snap-btn ${stCls} ${isAct}" onclick="FPlusKhu3.selectBravoSnap('${esc(s.file)}')"><span>${icon} Bước ${idx + 1}</span><span class="mono" style="opacity:0.75;">${esc(s.time || "")}</span><span>${esc(s.title || "")}</span></button>`
      );
    });

    return `
      <div class="k3-subcard" id="k3BravoLivePanel">
        <div class="k3-subcard-title">
          <span>Màn hình quan sát trực tiếp &amp; Nhật ký hình ảnh từng bước</span>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            ${badgeHtml}
            ${imgUrl ? `<button type="button" class="btn btn-secondary btn-sm" onclick="FPlusKhu3.openBravoLightbox()">🔍 Phóng to ảnh</button>` : ""}
          </div>
        </div>
        <div id="k3BravoLiveCaption" style="font-size:12px;color:#334155;margin-bottom:8px;">${esc(caption)}</div>
        <div class="k3-live-stage">
          ${imgUrl
            ? `<img id="k3BravoLiveImg" src="${imgUrl}" alt="Màn hình Bravo" onclick="FPlusKhu3.openBravoLightbox()" onerror="this.style.display='none';var e=document.getElementById('k3BravoLiveErr');if(e)e.style.display='block';"><div id="k3BravoLiveErr" class="k3-live-empty" style="display:none;">Chưa có khung hình nào cho mốc này. Hãy đợi vài giây hoặc bấm Làm mới.</div>`
            : `<div class="k3-live-empty">Chưa có ảnh quan sát nào. Bấm <strong>▶ Chạy tải báo cáo ngay</strong> để xem trực tiếp từng bước đăng nhập và tải file trên Bravo.</div>`
          }
        </div>
        ${snapButtons.length ? `<div class="k3-snap-strip">${snapButtons.join("")}</div>` : ""}
      </div>
    `;
  }

  function toggleBravoHeaded(checked) {
    K3.bravoHeaded = !!checked;
  }

  function selectBravoSnap(fileName) {
    K3.bravoSelectedSnap = fileName || "";
    const st = (K3.bravoAuto && K3.bravoAuto.state) || {};
    const panel = document.getElementById("k3BravoLivePanel");
    if (panel) {
      const tmp = document.createElement("div");
      tmp.innerHTML = renderBravoLivePanelHtml(st).trim();
      if (tmp.firstElementChild) panel.replaceWith(tmp.firstElementChild);
    }
    if (st.running && (!K3.bravoSelectedSnap || K3.bravoSelectedSnap === "latest.jpg")) {
      startBravoLiveRefresh();
    } else {
      stopBravoLiveRefresh();
    }
  }

  function openBravoLightbox() {
    const img = document.getElementById("k3BravoLiveImg");
    if (!img || !img.src) return;
    const capEl = document.getElementById("k3BravoLiveCaption");
    const cap = capEl ? capEl.textContent : "Màn hình quan sát Bravo";
    const old = document.getElementById("k3BravoLightbox");
    if (old) old.remove();
    const modal = document.createElement("div");
    modal.id = "k3BravoLightbox";
    modal.className = "k3-live-modal";
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    modal.innerHTML = `
      <div class="k3-live-modal-bar">
        <span>${esc(cap)}</span>
        <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('k3BravoLightbox').remove()">✕ Đóng</button>
      </div>
      <img src="${esc(img.src)}" alt="Ảnh phóng to màn hình Bravo">
    `;
    document.body.appendChild(modal);
  }

  function stopBravoLiveRefresh() {
    if (K3.bravoLiveTimer) {
      clearInterval(K3.bravoLiveTimer);
      K3.bravoLiveTimer = null;
    }
  }

  function startBravoLiveRefresh() {
    stopBravoLiveRefresh();
    K3.bravoLiveTimer = setInterval(() => {
      const st = (K3.bravoAuto && K3.bravoAuto.state) || {};
      if (!st.running) {
        stopBravoLiveRefresh();
        return;
      }
      if (K3.bravoSelectedSnap && K3.bravoSelectedSnap !== "latest.jpg") return;
      const img = document.getElementById("k3BravoLiveImg");
      if (img) {
        img.style.display = "block";
        const err = document.getElementById("k3BravoLiveErr");
        if (err) err.style.display = "none";
        img.src = `/api/khu3/bravo-auto/live-frame?file=latest.jpg&t=${Date.now()}`;
      }
    }, 2000);
  }

  async function fetchBravoAutoStatus() {
    try {
      const res = await fetch("/api/khu3/bravo-auto/status");
      if (!res.ok) return null;
      K3.bravoAuto = await res.json();
      if (K3.bravoAuto && K3.bravoAuto.state && K3.bravoAuto.state.running) {
        scheduleBravoPoll();
        startBravoLiveRefresh();
      } else {
        stopBravoPoll();
        stopBravoLiveRefresh();
      }
      return K3.bravoAuto;
    } catch (_e) {
      return null;
    }
  }

  function stopBravoPoll() {
    if (K3.bravoPollTimer) {
      clearTimeout(K3.bravoPollTimer);
      K3.bravoPollTimer = null;
    }
  }

  function scheduleBravoPoll() {
    stopBravoPoll();
    K3.bravoPollTimer = setTimeout(async () => {
      const wasOpen = !!(document.getElementById("khu3-bravo-auto") && document.getElementById("khu3-bravo-auto").open);
      await fetchBravoAutoStatus();
      const box = document.getElementById("khu3-bravo-auto");
      if (box) {
        const tmp = document.createElement("div");
        tmp.innerHTML = renderBravoAutoHtml(K3.bravoAuto).trim();
        const fresh = tmp.firstElementChild;
        if (fresh) {
          fresh.open = wasOpen;
          box.replaceWith(fresh);
        }
      }
    }, 3000);
  }

  async function refreshBravoAutoStatus() {
    const wasOpen = !!(document.getElementById("khu3-bravo-auto") && document.getElementById("khu3-bravo-auto").open);
    await fetchBravoAutoStatus();
    const box = document.getElementById("khu3-bravo-auto");
    if (box) {
      const tmp = document.createElement("div");
      tmp.innerHTML = renderBravoAutoHtml(K3.bravoAuto).trim();
      const fresh = tmp.firstElementChild;
      if (fresh) {
        fresh.open = wasOpen;
        box.replaceWith(fresh);
      }
    }
  }

  async function saveBravoAutoConfig(scheduleAction) {
    const payload = {
      username: ((document.getElementById("k3BravoUser") || {}).value || "").trim(),
      password: (document.getElementById("k3BravoPass") || {}).value || "",
      github_token: ((document.getElementById("k3GithubToken") || {}).value || "").trim(),
      unit_code: ((document.getElementById("k3BravoUnit") || {}).value || "G00").trim(),
      schedule_time: (document.getElementById("k3BravoTime") || {}).value || "22:00",
      weekly_so_weekday: parseInt((document.getElementById("k3BravoWeekday") || {}).value || "3", 10),
      capture_screenshots: !!(document.getElementById("k3BravoCapShot") && document.getElementById("k3BravoCapShot").checked),
      schedule_action: scheduleAction || ""
    };
    try {
      const res = await fetch("/api/khu3/bravo-auto/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || "Lưu cài đặt tự động Bravo thất bại.");
      }
      K3.bravoAuto = data.status || K3.bravoAuto;
      toast(data.message || "Đã lưu cài đặt tự động Bravo!", true);
      await refreshBravoAutoStatus();
    } catch (err) {
      toast(err.message || "Lưu cài đặt thất bại.", false);
    }
  }

  async function runBravoAutoNow(mode) {
    const headed = !!(document.getElementById("k3BravoHeaded") && document.getElementById("k3BravoHeaded").checked);
    K3.bravoHeaded = headed;
    K3.bravoSelectedSnap = "";
    try {
      const res = await fetch("/api/khu3/bravo-auto/run-now", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: mode || "daily", headed })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || "Không thể khởi chạy tự động tải báo cáo.");
      }
      toast(data.message || "Đã bắt đầu chạy!", true);
      setTimeout(() => {
        refreshBravoAutoStatus();
        scheduleBravoPoll();
        startBravoLiveRefresh();
      }, 800);
    } catch (err) {
      toast(err.message || "Khởi chạy thất bại.", false);
    }
  }

  async function publishCloudNow() {
    const btn = document.getElementById("btnK3PublishCloud");
    const origText = btn ? btn.textContent : "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "⏳ Đang mã hóa & đẩy lên 2 Link Online...";
    }
    try {
      const res = await fetch("/api/khu3/bravo-auto/publish-cloud", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        throw new Error(data.error || "Đồng bộ 2 Link Online thất bại.");
      }
      toast(data.message || "Đã đẩy số mới lên 2 Link Online 24/7!", true);
    } catch (err) {
      toast(err.message || "Đồng bộ 2 Link Online thất bại.", false);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = origText || "☁️ Đẩy số mới lên 2 Link Online ngay";
      }
    }
  }

  function render() {
    injectStyles();
    const target = K3.container || (typeof document !== "undefined" ? document.getElementById("mainCanvas") : null);
    if (!target) return;
    if (!K3.data) {
      target.innerHTML = `<div class="placeholder-card"><h2>Đang tải Khu 3: Quản trị data...</h2></div>`;
      return;
    }
    target.innerHTML = renderHTML(K3.data);
    if (typeof window.FPlusAttachDataLabels === "function") {
      window.FPlusAttachDataLabels(target);
    }
  }

  async function fetchState() {
    const p = new URLSearchParams();
    if (K3.period) p.set("period", K3.period);
    if (K3.week) p.set("week", K3.week);
    if (K3.errQuery) p.set("err_q", K3.errQuery);
    const qs = p.toString();
    const res = await fetch("/api/khu3/state" + (qs ? "?" + qs : ""));
    if (!res.ok) throw new Error("Không tải được dữ liệu Khu 3.");
    K3.data = await res.json();
    K3.period = (K3.data.tier1_targets && K3.data.tier1_targets.selected_period) || K3.period;
    K3.week = (K3.data.tier2_workdays_leaves && K3.data.tier2_workdays_leaves.selected_week) || K3.week;
    return K3.data;
  }

  async function loadAndRender(container) {
    if (container) K3.container = container;
    injectStyles();
    if (K3.container && !K3.data) {
      K3.container.innerHTML = `<div class="placeholder-card"><h2>Đang tải Khu 3: Quản trị data...</h2></div>`;
    }
    try {
      await Promise.all([fetchState(), fetchBravoAutoStatus()]);
      if (typeof window.STATE !== "undefined" && window.STATE) {
        window.STATE.adminState = {
          total_tickets: K3.data.meta.total_tickets,
          settings: { active_date_d: K3.data.meta.active_date_d }
        };
      }
      if (typeof window.renderSidebar === "function") window.renderSidebar();
      render();
    } catch (err) {
      toast(err.message || "Lỗi tải Khu 3.", false);
    }
  }

  async function postSave(payload, refreshDaily) {
    const res = await fetch("/api/khu3/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || "Lưu thay đổi thất bại.");
    }
    toast(data.message || "Đã lưu thành công!", true);
    if (refreshDaily && typeof window.fetchDaily === "function") {
      await window.fetchDaily();
    }
    await loadAndRender();
  }

  async function openDrive() {
    const btn = document.getElementById("k3BtnOpenDrive");
    if (btn) btn.disabled = true;
    try {
      const res = await fetch("/api/khu3/open-drive", { method: "POST" });
      const data = await res.json();
      if (data.opened) {
        toast("Đã mở thư mục Google Drive trên máy!", true);
      } else if (data.inbox_url) {
        window.open(data.inbox_url, "_blank", "noopener,noreferrer");
        toast(data.note || "Đã mở thư mục Google Drive trên trình duyệt.", true);
      } else {
        toast(data.note || "Thư mục Drive: " + (data.path || ""), true);
      }
    } catch (err) {
      toast(err.message || "Không mở được thư mục Google Drive.", false);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function scanDrive() {
    const btn = document.getElementById("k3BtnScanDrive");
    if (btn) btn.disabled = true;
    try {
      const res = await fetch("/api/admin/scan-now", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Quét thư mục Drive thất bại.");
      const okCnt = (data.processed || []).length;
      const errCnt = (data.errors || []).length;
      if (okCnt > 0) {
        toast(`Đã tự động nạp xong ${okCnt} file mới từ Google Drive!`, true);
        if (typeof window.fetchDaily === "function") await window.fetchDaily();
      } else if (errCnt > 0) {
        toast(`Có ${errCnt} file lỗi đã chuyển sang thư mục File lỗi trên Drive.`, false);
      } else {
        toast("Thư mục Google Drive hiện chưa có file mới nào cần nạp.", true);
      }
      await loadAndRender();
    } catch (err) {
      toast(err.message || "Quét Drive thất bại.", false);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function toggleExportPanel() {
    K3.showExportPanel = !K3.showExportPanel;
    if (K3.showExportPanel) K3.showHistoryPanel = false;
    render();
  }

  function toggleHistoryPanel() {
    K3.showHistoryPanel = !K3.showHistoryPanel;
    if (K3.showHistoryPanel) K3.showExportPanel = false;
    render();
  }

  function onExpGranularityChange(val) {
    K3.expGranularity = val || "week";
    const inp = document.getElementById("k3ExpPeriod");
    if (inp) {
      if (val === "week") inp.value = "2026-W52";
      else if (val === "month") inp.value = "2026-12";
      else if (val === "quarter") inp.value = "2026-Q4";
      else if (val === "year") inp.value = "2026";
      K3.expPeriod = inp.value;
    }
  }

  function onExpPresetChange(val) {
    const row = document.getElementById("k3ExpCustomRow");
    if (row) row.style.display = val === "custom" ? "grid" : "none";
  }

  function doExportExcel() {
    const granularity = (document.getElementById("k3ExpGranularity") || {}).value || "week";
    const period = ((document.getElementById("k3ExpPeriod") || {}).value || "").trim();
    const dateField = (document.getElementById("k3ExpDateField") || {}).value || "ngay_tra";
    const tram = (document.getElementById("k3ExpTram") || {}).value || "ALL";
    if (!period) {
      toast("Vui lòng nhập kỳ trích xuất (VD: 2026-W52, 2026-12, 2026-Q4 hoặc 2026).", false);
      return;
    }
    K3.expGranularity = granularity;
    K3.expPeriod = period;
    const params = new URLSearchParams({ granularity, period, date_field: dateField, tram });
    window.location.href = "/api/export/tickets-range?" + params.toString();
  }

  async function doRollback(hid, sourceName) {
    if (!confirm(`Khôi phục toàn bộ dữ liệu về thời điểm trước khi nạp "${sourceName}"?`)) return;
    try {
      const res = await fetch("/api/admin/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ history_id: hid })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Khôi phục thất bại.");
      toast("Đã khôi phục dữ liệu thành công!", true);
      if (typeof window.fetchDaily === "function") await window.fetchDaily();
      await loadAndRender();
    } catch (err) {
      toast(err.message, false);
    }
  }

  async function changePeriod(pk) {
    K3.period = pk;
    await loadAndRender();
  }

  async function copyPrevTargets() {
    try {
      const res = await fetch("/api/admin/copy-targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target_period_key: K3.period })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sao chép mục tiêu thất bại.");
      toast(`Đã sao chép mục tiêu ${data.copied_count} trạm từ ${data.source_period} sang ${data.target_period}!`, true);
      if (typeof window.fetchDaily === "function") await window.fetchDaily();
      await loadAndRender();
    } catch (err) {
      toast(err.message, false);
    }
  }

  async function saveTargets() {
    const targets = [];
    document.querySelectorAll("#k3TargetsTable tbody tr").forEach(tr => {
      targets.push({
        period_key: tr.dataset.pk,
        tram: tr.dataset.tram,
        dt_target: tr.querySelector(".k3-t-dt").value,
        vol_target: tr.querySelector(".k3-t-vol").value,
        m1_rev_override: tr.querySelector(".k3-t-m1r").value,
        m1_vol_override: tr.querySelector(".k3-t-m1v").value
      });
    });
    const annual_targets = {};
    const dt26 = document.getElementById("k3AnnualDt2026");
    const dt27 = document.getElementById("k3AnnualDt2027");
    if (dt26 && dt26.value !== "") annual_targets["2026"] = parseFloat(dt26.value);
    if (dt27 && dt27.value !== "") annual_targets["2027"] = parseFloat(dt27.value);
    try {
      await postSave({ section: "targets", targets, annual_targets }, true);
    } catch (err) {
      toast(err.message, false);
    }
  }

  async function saveHolidays() {
    try {
      await postSave({
        section: "holidays",
        std_month_workdays: parseFloat(document.getElementById("k3StdWorkdays").value || "24"),
        weekly_calendar_std_workdays: parseFloat((document.getElementById("k3WeeklyCalStdWd") || {}).value || "23"),
        holiday_adjust_days: parseFloat(document.getElementById("k3HolidayAdj").value || "0"),
        holiday_dates: document.getElementById("k3HolidayDates").value || ""
      }, true);
    } catch (err) {
      toast(err.message, false);
    }
  }

  function onLeaveTypeChange(val) {
    K3.leavePeriodType = val === "month" ? "month" : "week";
    render();
  }

  function onLeaveTramChange(val) {
    K3.leaveTram = val;
    render();
  }

  async function saveLeave() {
    const staffSel = document.getElementById("k3LeaveStaff");
    const staffName = staffSel ? staffSel.value : "";
    const opt = staffSel && staffSel.selectedOptions && staffSel.selectedOptions[0];
    const role = opt ? (opt.dataset.role || "") : "";
    try {
      await postSave({
        section: "staff_leave_upsert",
        period_type: K3.leavePeriodType,
        period_key: document.getElementById("k3LeavePeriodKey").value,
        tram: document.getElementById("k3LeaveTram").value,
        staff_name: staffName,
        role,
        leave_days: parseFloat(document.getElementById("k3LeaveDays").value || "0"),
        note: document.getElementById("k3LeaveNote").value || ""
      }, false);
    } catch (err) {
      toast(err.message, false);
    }
  }

  async function deleteLeave(id) {
    if (!confirm("Xóa bản ghi nghỉ phép này?")) return;
    try {
      await postSave({ section: "staff_leave_delete", id }, false);
    } catch (err) {
      toast(err.message, false);
    }
  }

  function addStationRow() {
    const tbody = document.getElementById("k3StationsTbody");
    if (!tbody) return;
    const tr = document.createElement("tr");
    tr.className = "k3-st-row";
    tr.innerHTML = `
      <td class="td-left" data-label="Tên Trạm / Shop"><input type="text" class="k3-inline-input k3-st-name" placeholder="VD: Shop Cần Thơ"></td>
      <td class="td-center" data-label="Loại"><select class="k3-inline-input k3-st-kind"><option value="Hub">Hub</option><option value="Shop" selected>Shop</option></select></td>
      <td class="td-left" data-label="Phân hạng"><input type="text" class="k3-inline-input k3-st-tier" value="Shop 2027"></td>
      <td data-label="Định mức KTV/ngày"><input type="number" step="0.5" min="0.5" class="tbl-input k3-st-ktv" value="6"></td>
      <td data-label="Định mức ĐP/ngày"><input type="number" step="0.5" min="0.5" class="tbl-input k3-st-dp" value="6"></td>
      <td class="td-center" data-label="Kiêm nhiệm"><input type="checkbox" class="k3-st-conc" checked></td>
      <td class="td-center" data-label="Đang mở"><input type="checkbox" class="k3-st-active" checked></td>
    `;
    tbody.appendChild(tr);
  }

  async function saveStationsNorms() {
    const stations = [];
    document.querySelectorAll("#k3StationsTbody tr.k3-st-row").forEach(tr => {
      const name = (tr.querySelector(".k3-st-name").value || "").trim();
      if (!name) return;
      stations.push({
        tram: name,
        kind: tr.querySelector(".k3-st-kind").value,
        tier: tr.querySelector(".k3-st-tier").value,
        ktv_norm: parseFloat(tr.querySelector(".k3-st-ktv").value || "6"),
        dp_norm: parseFloat(tr.querySelector(".k3-st-dp").value || "6"),
        concurrent: tr.querySelector(".k3-st-conc").checked,
        active: tr.querySelector(".k3-st-active").checked
      });
    });
    try {
      await postSave({
        section: "stations_norms",
        effective_from: document.getElementById("k3T3EffFrom").value,
        stations
      }, false);
    } catch (err) {
      toast(err.message, false);
    }
  }

  function addTxRow() {
    const tbody = document.getElementById("k3TxTbody");
    if (!tbody) return;
    const tr = document.createElement("tr");
    tr.className = "k3-tx-row";
    tr.innerHTML = `
      <td class="td-left" data-label="Mức độ giao dịch"><input type="text" class="k3-inline-input k3-tx-key" placeholder="VD: L3"></td>
      <td data-label="Hệ số quy đổi KTV"><input type="number" step="0.1" min="0" class="tbl-input k3-tx-val" value="1.0"></td>
    `;
    tbody.appendChild(tr);
  }

  function addNccRow() {
    const tbody = document.getElementById("k3NccTbody");
    if (!tbody) return;
    const tr = document.createElement("tr");
    tr.className = "k3-ncc-row";
    tr.dataset.standard = "0";
    tr.innerHTML = `
      <td class="td-left mono" data-label="Mã viết tắt"><input type="text" class="k3-inline-input k3-ncc-code" placeholder="VD: ABC"></td>
      <td class="td-left" data-label="Tên Đối tác sửa ngoài"><input type="text" class="k3-inline-input k3-ncc-name" placeholder="Tên công ty đối tác"></td>
      <td class="td-center" data-label="Phân loại"><span class="status-pill sp-slate" style="padding:1px 6px;font-size:10.5px;">Mới</span></td>
    `;
    tbody.appendChild(tr);
  }

  async function saveWeightsSla() {
    const tx_weights = {};
    document.querySelectorAll("#k3TxTbody tr.k3-tx-row").forEach(tr => {
      const k = (tr.querySelector(".k3-tx-key").value || "").trim();
      if (k) tx_weights[k] = parseFloat(tr.querySelector(".k3-tx-val").value || "1.0");
    });
    const ncc_list = [];
    document.querySelectorAll("#k3NccTbody tr.k3-ncc-row").forEach(tr => {
      const code = (tr.querySelector(".k3-ncc-code").value || "").trim();
      const name = (tr.querySelector(".k3-ncc-name").value || "").trim();
      if (code && name) {
        ncc_list.push({ code, name, standard: tr.dataset.standard === "1" });
      }
    });
    const warRaw = (document.getElementById("k3WarReasons").value || "").split("\n").map(x => x.trim()).filter(Boolean);
    try {
      await postSave({
        section: "weights_sla_dicts",
        effective_from: document.getElementById("k3T4EffFrom").value,
        tx_weights,
        dp_weight: parseFloat(document.getElementById("k3DpWeight").value || "1.0"),
        sla_fast_days: parseInt(document.getElementById("k3SlaFast").value || "5", 10),
        sla_standard_days: parseInt(document.getElementById("k3SlaStd").value || "7", 10),
        sla_fast_target_pct: parseFloat((document.getElementById("k3SlaFastPct") || {}).value || "90"),
        sla_standard_target_pct: parseFloat((document.getElementById("k3SlaStdPct") || {}).value || "97"),
        frt_sla_target_pct: parseFloat((document.getElementById("k3FrtSlaPct") || {}).value || "95"),
        ncc_list,
        warranty_kks_reasons: warRaw
      }, false);
    } catch (err) {
      toast(err.message, false);
    }
  }

  function addRecoveryBatchRow() {
    const tbody = document.getElementById("k3RecoveryTbody");
    if (!tbody) return;
    const order = tbody.querySelectorAll("tr.k3-rec-row").length + 1;
    const tr = document.createElement("tr");
    tr.className = "k3-rec-row";
    tr.dataset.order = String(order);
    tr.innerHTML = `
      <td class="td-center" data-label="Loại">
        <select class="k3-inline-input k3-rec-type" style="width:76px;">
          <option value="fsc">FSC</option>
          <option value="lkr" selected>LK rã</option>
        </select>
      </td>
      <td class="td-left" data-label="Tên nhóm / Lô"><input type="text" class="k3-inline-input k3-rec-key" placeholder="VD: Linh kiện rã T6 2026"></td>
      <td data-label="SL đầu kỳ"><input type="number" step="1" class="tbl-input k3-rec-sldk" value="0"></td>
      <td data-label="Giá trị đầu kỳ"><input type="number" step="100000" class="tbl-input k3-rec-giadk" value="0"></td>
      <td data-label="Tiền bán nguyên"><input type="number" step="100000" class="tbl-input k3-rec-banng" value="0"></td>
      <td data-label="SL tồn TK"><input type="number" step="1" class="tbl-input k3-rec-slref" value="0"></td>
      <td data-label="Giá nhập tồn TK"><input type="number" step="100000" class="tbl-input k3-rec-gnref" value="0"></td>
    `;
    tbody.appendChild(tr);
  }

  async function saveRecoveryBatches() {
    const batches = [];
    document.querySelectorAll("#k3RecoveryTbody tr.k3-rec-row").forEach((tr, idx) => {
      const bkey = (tr.querySelector(".k3-rec-key").value || "").trim();
      if (!bkey) return;
      batches.push({
        batch_type: tr.querySelector(".k3-rec-type").value || "lkr",
        batch_key: bkey,
        display_order: parseInt(tr.dataset.order || String(idx + 1), 10),
        sl_dau_ky: parseFloat(tr.querySelector(".k3-rec-sldk").value || "0"),
        gia_dau_ky: parseFloat(tr.querySelector(".k3-rec-giadk").value || "0"),
        ban_nguyen: parseFloat(tr.querySelector(".k3-rec-banng").value || "0"),
        so_luong_ton_ref: parseFloat(tr.querySelector(".k3-rec-slref").value || "0"),
        gia_nhap_ton_ref: parseFloat(tr.querySelector(".k3-rec-gnref").value || "0")
      });
    });
    try {
      const res = await fetch("/api/khu3/recovery-batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batches })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Lưu danh mục lô thu hồi thất bại.");
      toast(data.message || "Đã lưu danh mục lô thu hồi!", true);
      await loadAndRender();
      const det = document.getElementById("khu3-recovery");
      if (det) det.open = true;
    } catch (err) {
      toast(err.message, false);
    }
  }

  async function searchErrorMap() {
    K3.errQuery = (document.getElementById("k3ErrSearch").value || "").trim();
    await loadAndRender();
    const det = document.getElementById("khu3-tier4");
    if (det) det.open = true;
  }

  async function saveErrorMap() {
    try {
      await postSave({
        section: "error_map_upsert",
        ma_loi_he_thong: document.getElementById("k3AddErrCode").value,
        ma_loi_tv: document.getElementById("k3AddErrTv").value,
        nhom_ma_loi: document.getElementById("k3AddErrGrp").value
      }, false);
      const det = document.getElementById("khu3-tier4");
      if (det) det.open = true;
    } catch (err) {
      toast(err.message, false);
    }
  }

  async function saveBaseCycle() {
    try {
      await postSave({
        section: "base_cycle",
        effective_from: document.getElementById("k3T5EffFrom").value,
        cycle_start_day: parseInt(document.getElementById("k3CycStart").value || "25", 10),
        cycle_end_day: parseInt(document.getElementById("k3CycEnd").value || "24", 10),
        weekday_workday: parseFloat(document.getElementById("k3WdWeekday").value || "1.0"),
        saturday_workday: parseFloat(document.getElementById("k3WdSat").value || "0.5"),
        sunday_workday: parseFloat(document.getElementById("k3WdSun").value || "0.0"),
        revenue_field: document.getElementById("k3RevField").value,
        active_date_d: document.getElementById("k3ActiveDateD").value
      }, true);
    } catch (err) {
      toast(err.message, false);
    }
  }

  async function assignNewCode(kind, code, inputId) {
    const el = document.getElementById(inputId);
    const val = el ? el.value : "";
    const payload = { section: "assign_new_code", kind, code };
    if (kind === "muc_do") payload.weight = parseFloat(val || "1.0");
    else if (kind === "nha_cung_cap") payload.ncc_code = val;
    else if (kind === "ma_loi") payload.nhom_ma_loi = val || "Khác";
    try {
      await postSave(payload, false);
    } catch (err) {
      toast(err.message, false);
    }
  }

  async function assignNewStation(code, ktvId, dpId) {
    const ktvVal = parseFloat((document.getElementById(ktvId) || {}).value || "6");
    const dpVal = parseFloat((document.getElementById(dpId) || {}).value || "6");
    try {
      await postSave({
        section: "assign_new_code",
        kind: "tram",
        code,
        ktv_norm: ktvVal,
        dp_norm: dpVal,
        concurrent: ktvVal < 12
      }, false);
    } catch (err) {
      toast(err.message, false);
    }
  }

  return {
    loadAndRender,
    render,
    renderHTML,
    openDrive,
    scanDrive,
    toggleExportPanel,
    toggleHistoryPanel,
    onExpGranularityChange,
    onExpPresetChange,
    doExportExcel,
    doRollback,
    changePeriod,
    copyPrevTargets,
    saveTargets,
    saveHolidays,
    onLeaveTypeChange,
    onLeaveTramChange,
    saveLeave,
    deleteLeave,
    addStationRow,
    saveStationsNorms,
    addTxRow,
    addNccRow,
    saveWeightsSla,
    addRecoveryBatchRow,
    saveRecoveryBatches,
    searchErrorMap,
    saveErrorMap,
    saveBaseCycle,
    assignNewCode,
    assignNewStation,
    refreshBravoAutoStatus,
    saveBravoAutoConfig,
    runBravoAutoNow,
    publishCloudNow,
    toggleBravoHeaded,
    selectBravoSnap,
    openBravoLightbox
  };
})();
