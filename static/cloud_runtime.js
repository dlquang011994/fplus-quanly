/* F.Plus Cloud Runtime — AES-256-GCM + Gzip WebCrypto Runtime for GitHub Pages */
(function () {
  "use strict";

  var cfg = window.FPLUS_CLOUD_CONFIG;
  if (!cfg || !cfg.bundleUrl) return;

  var ROLE = cfg.role === "staff" ? "staff" : "manager";
  var STORAGE_KEY = "fplus_cloud_code_" + ROLE;
  var META_STORAGE_KEY = "fplus_cloud_meta_" + ROLE;
  var CACHE_NAME = "fplus-dashboard-cache-v1";
  var META_URL = cfg.metaUrl || "./data/meta.json";
  var BUILD_TIME = String(cfg.buildTime || "");
  var USING_OFFLINE_CACHE = false;

  // Configure index.html session flags BEFORE inline scripts execute
  window.__FPLUS_SESSION_ROLE__ = ROLE;
  window.__FPLUS_IS_REMOTE__ = true;
  window.__FPLUS_CLOUD_MODE__ = true;

  var BUNDLE = null;
  var rawFetch = window.fetch.bind(window);
  var resolveReady = null;
  var readyPromise = new Promise(function (resolve) {
    resolveReady = resolve;
  });

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  async function gunzipBytes(u8) {
    if (typeof DecompressionStream === "function") {
      var ds = new DecompressionStream("gzip");
      var stream = new Blob([u8]).stream().pipeThrough(ds);
      return await new Response(stream).text();
    }
    throw new Error("Trình duyệt quá cũ, không hỗ trợ giải nén gzip (cần Chrome/Edge/Safari 16.4+).");
  }

  async function decryptBundle(encObj, rawCode) {
    var code = String(rawCode || "").trim().toUpperCase();
    if (!code) throw new Error("Vui lòng nhập mã truy cập.");
    var enc = new TextEncoder();
    var salt = b64ToBytes(encObj.salt_b64);
    var iv = b64ToBytes(encObj.iv_b64);
    var ct = b64ToBytes(encObj.ct_b64);
    var iter = Number(encObj.iter || 150000);

    var baseKey = await crypto.subtle.importKey(
      "raw",
      enc.encode(code),
      { name: "PBKDF2" },
      false,
      ["deriveKey"]
    );
    var aesKey = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    var plainBuf;
    try {
      plainBuf = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: iv },
        aesKey,
        ct
      );
    } catch (_e) {
      throw new Error("Mã truy cập không đúng");
    }
    var jsonStr = await gunzipBytes(new Uint8Array(plainBuf));
    return JSON.parse(jsonStr);
  }

  var encBundleCache = null;

  function _bundleCacheKey() {
    try {
      return new URL(cfg.bundleUrl, window.location.href).href;
    } catch (_e) {
      return cfg.bundleUrl;
    }
  }

  function _readLocalMeta() {
    try {
      var raw = localStorage.getItem(META_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_e) {
      return null;
    }
  }

  function _saveLocalMeta(metaObj) {
    try {
      localStorage.setItem(META_STORAGE_KEY, JSON.stringify({
        version: String(metaObj.version || ""),
        build_time: String(metaObj.build_time || ""),
        latest_date: String(metaObj.latest_date || "")
      }));
    } catch (_e) {}
  }

  async function _readFromCacheApi() {
    if (typeof caches === "undefined") return null;
    try {
      var cache = await caches.open(CACHE_NAME);
      var key = _bundleCacheKey();
      var hit = await cache.match(key);
      if (!hit) return null;
      return await hit.json();
    } catch (_e) {
      return null;
    }
  }

  async function _writeToCacheApi(rawText) {
    if (typeof caches === "undefined") return;
    try {
      var cache = await caches.open(CACHE_NAME);
      var key = _bundleCacheKey();
      // Remove any old cached bundle entries for this origin/path
      var keys = await cache.keys();
      for (var i = 0; i < keys.length; i++) {
        if (keys[i].url && keys[i].url.indexOf("bundle.enc.json") >= 0 && keys[i].url !== key) {
          await cache.delete(keys[i]);
        }
      }
      await cache.put(
        key,
        new Response(rawText, {
          status: 200,
          headers: { "Content-Type": "application/json; charset=utf-8" }
        })
      );
    } catch (_e) {}
  }

  async function loadEncBundle() {
    if (encBundleCache) return encBundleCache;
    USING_OFFLINE_CACHE = false;

    var localMeta = _readLocalMeta();
    var remoteMeta = null;

    // 1. Lightweight ~200-byte version check via meta.json
    try {
      var mSep = META_URL.indexOf("?") >= 0 ? "&" : "?";
      var mRes = await rawFetch(META_URL + mSep + "t=" + Date.now(), { cache: "no-store" });
      if (mRes && mRes.ok) {
        remoteMeta = await mRes.json();
        if (remoteMeta && remoteMeta.build_time) {
          BUILD_TIME = String(remoteMeta.build_time);
          if (window.FPlusCloud) window.FPlusCloud.buildTime = BUILD_TIME;
        }
      }
    } catch (_metaErr) {
      // Offline / temporary network error -> try Cache API fallback immediately
      var offlineCached = await _readFromCacheApi();
      if (offlineCached) {
        USING_OFFLINE_CACHE = true;
        if (localMeta && localMeta.build_time) {
          BUILD_TIME = String(localMeta.build_time);
          if (window.FPlusCloud) window.FPlusCloud.buildTime = BUILD_TIME;
        }
        encBundleCache = offlineCached;
        return encBundleCache;
      }
    }

    // 2. If Cache API already holds the exact version from meta.json, read directly from cache!
    if (remoteMeta && remoteMeta.version && localMeta && localMeta.version === remoteMeta.version) {
      var cachedObj = await _readFromCacheApi();
      if (cachedObj) {
        encBundleCache = cachedObj;
        return encBundleCache;
      }
    }

    // 3. Otherwise fetch fresh bundle.enc.json?v=<version>, update Cache API & localStorage
    var sep = cfg.bundleUrl.indexOf("?") >= 0 ? "&" : "?";
    var verParam = remoteMeta && remoteMeta.version
      ? "v=" + encodeURIComponent(remoteMeta.version)
      : "t=" + Date.now();
    try {
      var res = await rawFetch(cfg.bundleUrl + sep + verParam, { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Không tải được gói dữ liệu mã hóa (HTTP " + res.status + ").");
      }
      var rawText = await res.text();
      var parsed = JSON.parse(rawText);
      await _writeToCacheApi(rawText);
      if (remoteMeta && remoteMeta.version) {
        _saveLocalMeta(remoteMeta);
      }
      encBundleCache = parsed;
      return encBundleCache;
    } catch (netErr) {
      var fallbackCached = await _readFromCacheApi();
      if (fallbackCached) {
        USING_OFFLINE_CACHE = true;
        if (localMeta && localMeta.build_time) {
          BUILD_TIME = String(localMeta.build_time);
          if (window.FPlusCloud) window.FPlusCloud.buildTime = BUILD_TIME;
        }
        encBundleCache = fallbackCached;
        return encBundleCache;
      }
      throw netErr;
    }
  }

  function jsonResp(status, obj) {
    return new Response(JSON.stringify(obj), {
      status: status,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }

  function getSavedCode() {
    try {
      return sessionStorage.getItem(STORAGE_KEY) || localStorage.getItem(STORAGE_KEY) || "";
    } catch (_e) {
      return "";
    }
  }

  function saveCode(code, remember) {
    var norm = String(code || "").trim().toUpperCase();
    try {
      sessionStorage.setItem(STORAGE_KEY, norm);
      if (remember) localStorage.setItem(STORAGE_KEY, norm);
      else localStorage.removeItem(STORAGE_KEY);
    } catch (_e) {}
  }

  function clearSavedCode() {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
    } catch (_e) {}
  }

  function logoutCloud() {
    clearSavedCode();
    BUNDLE = null;
    window.location.reload();
  }

  window.FPlusCloud = {
    role: ROLE,
    buildTime: BUILD_TIME,
    logout: logoutCloud
  };

  function handleApiRequest(urlObj, method) {
    var p = urlObj.pathname;
    // Strip GitHub Pages repo subpath if someone passed relative api path
    var apiIdx = p.indexOf("/api/");
    if (apiIdx >= 0) p = p.slice(apiIdx);
    var qs = urlObj.searchParams;
    var m = String(method || "GET").toUpperCase();

    if (p === "/api/remote-logout") {
      clearSavedCode();
      return jsonResp(200, { ok: true });
    }

    if (p === "/api/session" || p === "/api/auth/me" || p === "/api/remote-status") {
      return jsonResp(200, {
        authenticated: true,
        role: ROLE,
        is_remote: true,
        cloud_mode: true,
        build_time: BUILD_TIME
      });
    }

    // Strict Staff isolation: ONLY /api/pending and /api/inventory
    if (ROLE === "staff") {
      if (m === "GET" && p === "/api/pending") {
        return jsonResp(200, BUNDLE.pending || {});
      }
      if (m === "GET" && p === "/api/inventory") {
        return jsonResp(200, BUNDLE.inventory || {});
      }
      return jsonResp(403, {
        error: "Mã truy cập này chỉ dành cho Giao diện Nhân viên."
      });
    }

    // Manager routes (read-only 24/7 snapshot)
    if (m === "GET" && p === "/api/daily") {
      var byDate = BUNDLE.daily_by_date || {};
      var reqDate = (qs.get("date_d") || qs.get("date") || "").trim();
      var payload = (reqDate && byDate[reqDate]) || byDate[BUNDLE.latest_date] || Object.values(byDate)[0] || {};
      return jsonResp(200, payload);
    }

    if (m === "GET" && p === "/api/pending") {
      return jsonResp(200, BUNDLE.pending || {});
    }

    if (m === "GET" && p === "/api/inventory") {
      return jsonResp(200, BUNDLE.inventory || {});
    }

    if (m === "GET" && p === "/api/weekly/weeks") {
      return jsonResp(200, { weeks: BUNDLE.weekly_weeks || [] });
    }

    if (m === "GET" && p === "/api/weekly") {
      var byWeek = BUNDLE.weekly_by_week || {};
      var reqWeek = (qs.get("week") || "latest_complete").trim();
      var wPayload = byWeek[reqWeek] || byWeek["latest_complete"] || Object.values(byWeek)[0] || {};
      return jsonResp(200, wPayload);
    }

    if (p.indexOf("/api/khu3/") === 0 || p.indexOf("/api/admin/") === 0 || m !== "GET") {
      return jsonResp(403, {
        ok: false,
        cloud_readonly: true,
        error: "Bản xem trực tuyến 24/7 — để chỉnh cấu hình quản trị, vui lòng mở trên máy chủ nội bộ"
      });
    }

    return jsonResp(404, { error: "Không tìm thấy đường dẫn trên bản trực tuyến." });
  }

  // Wrap window.fetch immediately before page scripts run
  window.fetch = async function (input, init) {
    var rawUrl = typeof input === "string" ? input : (input && input.url) || "";
    var urlObj;
    try {
      urlObj = new URL(rawUrl, window.location.href);
    } catch (_e) {
      return rawFetch(input, init);
    }
    var pathname = urlObj.pathname || "";
    if (pathname.indexOf("/api/") === 0 || pathname.indexOf("/api/") > 0) {
      var method = (init && init.method) || (typeof input === "object" && input && input.method) || "GET";
      await readyPromise;
      return handleApiRequest(urlObj, method);
    }
    return rawFetch(input, init);
  };

  function injectTopbarBadge() {
    var topRight = document.querySelector(".top-right");
    if (topRight && !document.getElementById("fplusCloudBadge")) {
      var pill = document.createElement("span");
      pill.id = "fplusCloudBadge";
      pill.style.cssText =
        "display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;" +
        "background:rgba(22,119,200,0.22);border:1px solid rgba(147,197,253,0.45);" +
        "color:#E0F2FE;font-size:11.5px;font-weight:700;white-space:nowrap;";
      var dot = document.createElement("span");
      dot.style.cssText = "width:7px;height:7px;border-radius:50%;background:#34D399;display:inline-block;";
      pill.appendChild(dot);
      var lbl = document.createElement("span");
      lbl.textContent =
        "Trực tuyến 24/7" +
        (BUILD_TIME ? " · Cập nhật " + BUILD_TIME : "") +
        (USING_OFFLINE_CACHE ? " (Đang xem bản lưu đệm)" : "");
      pill.appendChild(lbl);
      var logoutBtn = document.getElementById("btnRemoteLogout");
      if (logoutBtn) {
        topRight.insertBefore(pill, logoutBtn);
      } else {
        topRight.appendChild(pill);
      }
    }

    // Rebind logout button so it reloads current GitHub Pages subpath cleanly
    var btnOut = document.getElementById("btnRemoteLogout");
    if (btnOut) {
      btnOut.style.display = "inline-flex";
      btnOut.onclick = function (e) {
        if (e) e.preventDefault();
        logoutCloud();
      };
    }
    window.logoutRemoteSession = logoutCloud;

    // Intercept Excel export links in cloud mode so users don't hit GitHub Pages 404
    document.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a[href*='/api/export']") : null;
      if (!a) return;
      ev.preventDefault();
      if (typeof window.showToast === "function") {
        window.showToast("Bản xem trực tuyến 24/7 — để xuất Excel, vui lòng mở trên máy chủ nội bộ.", false);
      } else {
        alert("Bản xem trực tuyến 24/7 — để xuất Excel, vui lòng mở trên máy chủ nội bộ.");
      }
    }, true);
  }

  function createLoginOverlay() {
    var old = document.getElementById("fplusCloudGate");
    if (old) old.remove();

    var isStaff = ROLE === "staff";
    var titleText = isStaff
      ? "F.Plus — Bàn làm việc Nhân viên"
      : "F.Plus Dashboard — Cổng Quản lý";
    var subtitleText = isStaff
      ? "Nhập Mã Nhân viên để xem danh sách Pending & Tồn kho linh kiện (trực tuyến 24/7)."
      : "Nhập Mã Quản lý để mở báo cáo Doanh thu, Tuần, Pending & Tồn kho (trực tuyến 24/7).";
    var labelText = isStaff ? "Mã truy cập Nhân viên" : "Mã truy cập Quản lý";
    var placeholderText = isStaff ? "Ví dụ: NV-XXXXXX" : "Ví dụ: FP-XXXXXX";

    var wrap = document.createElement("div");
    wrap.id = "fplusCloudGate";
    wrap.style.cssText =
      "position:fixed;inset:0;z-index:999999;display:flex;align-items:center;justify-content:center;" +
      "padding:20px;background:linear-gradient(135deg,#0F2A44 0%,#163A5F 55%,#0B1F33 100%);" +
      "font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',Roboto,sans-serif;";

    wrap.innerHTML =
      '<div style="width:100%;max-width:410px;background:#FFFFFF;color:#0F172A;border-radius:14px;' +
      'box-shadow:0 26px 64px rgba(0,0,0,0.48);overflow:hidden;border:1px solid rgba(148,163,184,0.3);">' +
      '  <div style="background:#0F2A44;color:#F8FAFC;padding:22px 24px 18px;border-bottom:3px solid #1677C8;">' +
      '    <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">' +
      '      <span style="background:#1677C8;color:#FFFFFF;font-weight:800;font-size:13px;padding:4px 10px;border-radius:6px;">F.Plus</span>' +
      '      <span style="font-size:11.5px;color:#93C5FD;font-weight:700;letter-spacing:0.4px;">TRỰC TUYẾN 24/7 · MÃ HÓA AES-256</span>' +
      '    </div>' +
      '    <h1 style="font-size:17.5px;font-weight:800;line-height:1.3;margin:0;">' + titleText + '</h1>' +
      '    <p style="font-size:12.5px;color:#CBD5E1;margin:6px 0 0;line-height:1.45;">' + subtitleText + '</p>' +
      '  </div>' +
      '  <form id="fplusCloudForm" autocomplete="off" style="padding:22px 24px 24px;">' +
      '    <label for="fplusCloudInput" style="display:block;font-size:12px;font-weight:700;color:#334155;text-transform:uppercase;letter-spacing:0.3px;margin-bottom:7px;">' + labelText + '</label>' +
      '    <input id="fplusCloudInput" type="password" placeholder="' + placeholderText + '" required autofocus ' +
      '      style="width:100%;height:44px;padding:0 13px;border:1.5px solid #94A3B8;border-radius:8px;font-size:16px;font-weight:700;letter-spacing:0.8px;color:#0F172A;background:#F8FAFC;outline:none;box-sizing:border-box;font-family:\'SF Mono\',ui-monospace,Menlo,Consolas,monospace;">' +
      '    <div style="display:flex;align-items:center;justify-content:space-between;margin-top:10px;font-size:12.5px;color:#334155;">' +
      '      <label style="display:inline-flex;align-items:center;gap:7px;cursor:pointer;font-weight:600;">' +
      '        <input id="fplusCloudRemember" type="checkbox" checked style="width:15px;height:15px;accent-color:#1677C8;">' +
      '        <span>Ghi nhớ trên thiết bị này</span>' +
      '      </label>' +
      '      <button type="button" id="fplusCloudToggleVis" style="border:none;background:transparent;color:#1677C8;font-weight:700;cursor:pointer;font-size:12px;padding:2px 0;">Hiện mã</button>' +
      '    </div>' +
      '    <button type="submit" id="fplusCloudSubmit" ' +
      '      style="width:100%;height:44px;margin-top:14px;background:#1677C8;color:#FFFFFF;border:none;border-radius:8px;font-size:14.5px;font-weight:800;cursor:pointer;box-shadow:0 4px 12px rgba(22,119,200,0.35);">Mở Dashboard</button>' +
      '    <div id="fplusCloudErr" style="display:none;margin-top:12px;padding:10px 12px;border-radius:7px;background:#FEE2E2;border:1px solid #FCA5A5;color:#991B1B;font-size:12.8px;font-weight:600;line-height:1.4;"></div>' +
      (BUILD_TIME ? '<div style="margin-top:14px;font-size:11.5px;color:#64748B;text-align:center;">Dữ liệu cập nhật lúc: <strong>' + BUILD_TIME + '</strong></div>' : '') +
      '  </form>' +
      '</div>';

    document.body.appendChild(wrap);

    var inp = document.getElementById("fplusCloudInput");
    var rem = document.getElementById("fplusCloudRemember");
    var btn = document.getElementById("fplusCloudSubmit");
    var err = document.getElementById("fplusCloudErr");
    var tog = document.getElementById("fplusCloudToggleVis");

    tog.addEventListener("click", function () {
      var isPwd = inp.type === "password";
      inp.type = isPwd ? "text" : "password";
      tog.textContent = isPwd ? "Ẩn mã" : "Hiện mã";
      inp.focus();
    });

    document.getElementById("fplusCloudForm").addEventListener("submit", async function (e) {
      e.preventDefault();
      err.style.display = "none";
      var code = (inp.value || "").trim();
      if (!code) {
        err.textContent = "Vui lòng nhập mã truy cập.";
        err.style.display = "block";
        return;
      }
      btn.disabled = true;
      btn.textContent = "Đang giải mã dữ liệu...";
      try {
        var encObj = await loadEncBundle();
        var decrypted = await decryptBundle(encObj, code);
        BUNDLE = decrypted;
        saveCode(code, !!(rem && rem.checked));
        wrap.remove();
        injectTopbarBadge();
        resolveReady(true);
      } catch (ex) {
        err.textContent = (ex && ex.message) || "Mã truy cập không đúng";
        err.style.display = "block";
        inp.select();
      } finally {
        btn.disabled = false;
        btn.textContent = "Mở Dashboard";
      }
    });

    setTimeout(function () {
      if (inp) inp.focus();
    }, 50);
  }

  async function bootCloudGate() {
    var saved = getSavedCode();
    if (saved) {
      try {
        var encObj = await loadEncBundle();
        BUNDLE = await decryptBundle(encObj, saved);
        injectTopbarBadge();
        resolveReady(true);
        return;
      } catch (_e) {
        clearSavedCode();
      }
    }
    createLoginOverlay();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootCloudGate);
  } else {
    bootCloudGate();
  }
})();
