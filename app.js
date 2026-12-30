"use strict";
/* ====== TETAPAN: tampal URL Web App Apps Script (/exec) di sini ====== */
var API_URL = "https://script.google.com/macros/s/AKfycbx1VXJc-HK8hlY3P74UPq1phum8q7x5DlOre5WU8nHixfWW075rx4d8klEeh0hyRIMLoQ/exec";
var SALT = "mrsm-arau-aset";

var $ = function (id) { return document.getElementById(id); };
var TOKEN = "", USER = null, VER = "", DB = {aset: [], lupus: [], pm: [], jadual: [], users: [], staf: [], vlan: []};
try { TOKEN = sessionStorage.getItem("tok") || ""; } catch (e) {}
var BULAN = ["Jan - Feb", "Mac - Apr", "Mei - Jun", "Jul - Ogos", "Sep - Okt", "Nov - Dis"];
var CK = {
  pc: ["Keadaan fizikal", "Cuci habuk / kipas", "Boot & sistem operasi", "Kemas kini OS", "Antivirus", "Sambungan rangkaian", "Papan kekunci, tetikus & monitor"],
  lcd: ["Keadaan fizikal", "Cuci penapis (filter)", "Lampu / kecerahan", "Paparan & warna", "Kabel HDMI / VGA", "Alat kawalan jauh"],
  prn: ["Keadaan fizikal", "Cuci dalaman", "Toner / dakwat", "Cetakan ujian", "Sambungan rangkaian / USB"],
  net: ["Keadaan fizikal & LED", "Kabel & penyambung", "Firmware", "Suhu & pengudaraan", "Ujian sambungan"],
  lain: ["Keadaan fizikal", "Fungsi", "Kebersihan"]
};
var CKN = {pc: "Komputer", lcd: "Projektor", prn: "Pencetak", net: "Rangkaian & server", lain: "Lain-lain"};
function grp(j) {
  j = String(j || "").toLowerCase();
  if (/desktop|notebook|tablet|komputer|laptop/.test(j)) return "pc";
  if (/projektor|skrin/.test(j)) return "lcd";
  if (/pencetak|printer/.test(j)) return "prn";
  if (/access|switch|server|firewall|fiber|rak|wireless|router/.test(j)) return "net";
  return "lain";
}

/* ---------- util ---------- */
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]; }); }
function toast(m) { var t = $("toast"); t.textContent = m; t.classList.remove("hide"); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.add("hide"); }, 3500); }
function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
function fd(s) { if (!s) return ""; var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); return m ? m[3] + "/" + m[2] + "/" + m[1] : esc(s); }
function rm(n) { return n === "" || n == null || isNaN(Number(n)) ? "" : Number(n).toLocaleString("ms-MY", {minimumFractionDigits: 2, maximumFractionDigits: 2}); }
function kit(s) { var m = /^(\d{4})-(\d{2})/.exec(s || ""); return m ? {y: +m[1], k: Math.floor((+m[2] - 1) / 2) + 1} : null; }
function curKit() { var d = new Date(); return {y: d.getFullYear(), k: Math.floor(d.getMonth() / 2) + 1}; }
function uniq(a) { return Array.from(new Set(a.filter(function (x) { return x !== "" && x != null; }))).sort(function (a, b) { return String(a).localeCompare(String(b), "ms"); }); }
function opts(sel, arr, all, keep) { var v = keep ? sel.value : ""; sel.innerHTML = (all ? '<option value="">' + all + "</option>" : "") + arr.map(function (x) { return '<option value="' + esc(x) + '">' + esc(x) + "</option>"; }).join(""); if (v && arr.indexOf(v) >= 0) sel.value = v; }
function stTag(s) { return '<span class="tag ' + (s === "Rosak" ? "t-bad" : s === "Lupus" ? "t-mut" : s === "Proses Lupus" ? "t-amb" : "t-ok") + '">' + esc(s || "Aktif") + "</span>"; }
function kpTag(s) { return '<span class="tag ' + (s === "Rosak" ? "t-bad" : s === "Ada masalah" ? "t-amb" : "t-ok") + '">' + esc(s) + "</span>"; }
function tahunList() { var y = new Date().getFullYear(), s = [y, y - 1, y + 1]; DB.pm.forEach(function (p) { if (p.TAHUN) s.push(+p.TAHUN); }); DB.jadual.forEach(function (j) { s.push(+j.TAHUN); }); return uniq(s).sort(function (a, b) { return b - a; }); }
async function sha(s) { var b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map(function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }

/* ---------- API (JSONP, sama seperti e-Kenderaan) ---------- */
var cbn = 0;
/* fetch tanpa kuki: elak masalah bila banyak akaun Google log masuk dalam pelayar
   (JSONP hantar kuki Google dan Apps Script redirect ke /u/1/ lalu gagal). */
function api(body) {
  if (API_URL.indexOf("PASTE") === 0) return Promise.reject(new Error("Alamat API belum ditetapkan dalam app.js"));
  var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 30000);
  return fetch(API_URL + "?q=" + encodeURIComponent(JSON.stringify(body)), {method: "GET", credentials: "omit", redirect: "follow", cache: "no-store", signal: ctl.signal})
    .then(function (r) { clearTimeout(t); if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
    .then(function (s) { try { return JSON.parse(s); } catch (e) { throw new Error("jawapan bukan JSON"); } })
    .catch(function (e) { clearTimeout(t); return apiJsonp(body).catch(function () { throw new Error(e.name === "AbortError" ? "tiada jawapan" : (e.message || "rangkaian")); }); });
}
function apiJsonp(body) {
  return new Promise(function (res, rej) {
    if (API_URL.indexOf("PASTE") === 0) return rej(new Error("Alamat API belum ditetapkan dalam app.js"));
    var name = "__cb" + Date.now().toString(36) + (cbn++), sc = document.createElement("script"), done = false;
    var t = setTimeout(function () { if (!done) { fin(); rej(new Error("tiada jawapan")); } }, 30000);
    function fin() { done = true; clearTimeout(t); try { delete window[name]; } catch (e) { window[name] = undefined; } if (sc.parentNode) sc.parentNode.removeChild(sc); }
    window[name] = function (j) { if (!done) { fin(); res(j); } };
    sc.onerror = function () { if (!done) { fin(); rej(new Error("rangkaian")); } };
    sc.src = API_URL + "?cb=" + name + "&q=" + encodeURIComponent(JSON.stringify(body));
    document.head.appendChild(sc);
  });
}
async function call(action, data) {
  var j = await api(Object.assign({action: action, token: TOKEN}, data || {}));
  if (j && j.error === "auth") { logout(true); throw new Error("Sesi tamat. Sila log masuk semula."); }
  if (!j || !j.ok) throw new Error((j && (j.msg || j.error)) || "Ralat pelayan");
  return j;
}
async function load(force) {
  var j = await call("all", {ver: force ? "" : VER});
  if (!j.same) { VER = j.ver; DB = Object.assign({aset: [], lupus: [], pm: [], jadual: [], users: [], staf: [], vlan: []}, j.data); USER = j.user || USER; render(); }
}

/* ---------- login ---------- */
var pendPw = null;
$("lgo").onclick = async function () {
  var id = $("lid").value.trim().toLowerCase(), pw = $("lpw").value, e = $("lerr"); e.textContent = "";
  if (!/^[a-z0-9._-]{1,30}$/.test(id) || !pw) { e.textContent = "ID atau kata laluan salah."; return; }
  this.disabled = true;
  try {
    var j = await api({action: "login", id: id, h: await sha(SALT + ":" + id + ":" + pw)});
    if (j && j.ok) {
      TOKEN = j.token; USER = j.user; try { sessionStorage.setItem("tok", TOKEN); } catch (x) {}
      $("lpw").value = "";
      if (USER.mustChange) { pendPw = id; show("vPw"); } else enter();
    } else e.textContent = j && j.error === "locked" ? "Terlalu banyak percubaan. Cuba lagi selepas 10 minit." : j && j.error === "server" ? "Ralat pelayan: " + (j.msg || "") : "ID atau kata laluan salah.";
  } catch (x) { e.textContent = x.message.indexOf("API") >= 0 ? x.message : "Tidak dapat menghubungi pelayan (" + x.message + "). Cuba Ctrl+F5 atau semak sambungan internet."; }
  this.disabled = false;
};
$("lpw").onkeydown = function (ev) { if (ev.key === "Enter") $("lgo").click(); };
$("npok").onclick = async function () {
  var a = $("np1").value, b = $("np2").value, e = $("nperr"); e.textContent = "";
  if (a !== b) { e.textContent = "Kata laluan tidak sama."; return; }
  if (a.length < 10 || !/[a-z]/.test(a) || !/[A-Z]/.test(a) || !/\d/.test(a)) { e.textContent = "Kata laluan terlalu lemah."; return; }
  try { var j = await call("chpw", {h: await sha(SALT + ":" + pendPw + ":" + a)}); USER = j.user; $("np1").value = $("np2").value = ""; enter(); }
  catch (x) { e.textContent = x.message; }
};
function show(id) { ["vLogin", "vPw", "vApp"].forEach(function (v) { $(v).classList.toggle("hide", v !== id); }); $("hout").classList.toggle("hide", id === "vLogin"); }
function enter() { show("vApp"); go("dash"); load(true).catch(function (e) { toast(e.message); }); }
function logout(lost) {
  if (TOKEN && !lost) api({action: "logout", token: TOKEN}).catch(function () {});
  TOKEN = ""; USER = null; VER = ""; P3.ok = false; P3.err = 0; P3.built = ""; P3.n2 = null; P3.yInit = 0; P3.tetapan = []; P3.staf = []; P3.nilai = []; P3.edit = null; KL.key = null; KL.dec = {}; KL.loaded = false; KL.rows = []; try { sessionStorage.removeItem("tok"); } catch (e) {}
  show("vLogin"); if (lost) toast("Sesi tamat. Sila log masuk semula.");
}
$("hout").onclick = $("sout").onclick = function () { logout(false); };

var KAT_MAP = {
  "Komputer Desktop":"Komputer", "Notebook":"Komputer", "Tablet":"Komputer",
  "Access Point":"Rangkaian", "Switch":"Rangkaian", "Wireless Controller":"Rangkaian", "Firewall":"Rangkaian", "Router":"Rangkaian",
  "Fiber (FTU/FDC)":"Rangkaian", "Wireless Outdoor (P2P)":"Rangkaian", "SFP Transceiver":"Rangkaian", "UPS":"Rangkaian", "Rak Rangkaian":"Rangkaian",
  "Server":"Server & Storan", "Rak Server":"Server & Storan", "Storan":"Server & Storan",
  "Pencetak":"Pencetak & Pengimbas", "Pengimbas":"Pencetak & Pengimbas",
  "Projektor LCD":"Audio Visual", "Skrin Projektor":"Audio Visual", "Video Conference":"Audio Visual", "Kamera Web":"Audio Visual"
};
var KATS = ["Komputer", "Rangkaian", "Server & Storan", "Pencetak & Pengimbas", "Audio Visual", "Lain-lain"];
function kat(a) { return a.KATEGORI || KAT_MAP[String(a.JENIS || "").trim()] || "Lain-lain"; }

/* ---------- navigasi ---------- */
var VIEW = "dash";
function go(v) {
  VIEW = v;
  ["dash", "aset", "pm", "ip", "lupus", "lap", "mp", "p3p", "sku", "em", "kl", "usr"].forEach(function (x) { $("v-" + x).classList.toggle("hide", x !== v); });
  $("nav").querySelectorAll("a").forEach(function (a) { a.classList.toggle("on", a.dataset.v === v); });
  var on = $("nav").querySelector('a[data-v="' + v + '"]'), g = on && on.closest(".grp"); if (g) g.classList.remove("shut");
  var sd = $("mnu").closest(".side"); sd.classList.remove("open"); $("mnu").setAttribute("aria-expanded", false); $("mnuV").textContent = on ? on.textContent.replace(/^\W+\s*/, "") : "";
  if (window.innerWidth < 900) $("nav").querySelectorAll(".grp").forEach(function (x) { if (x !== g) x.classList.add("shut"); });
  render();
}
$("mnu").onclick = function () { var sd = this.closest(".side"), o = sd.classList.toggle("open"); this.setAttribute("aria-expanded", o); };
$("nav").onclick = function (e) { var h = e.target.closest(".grp>b"); if (h) { h.parentNode.classList.toggle("shut"); return; } var a = e.target.closest("a"); if (a) go(a.dataset.v); };
document.addEventListener("visibilitychange", function () { if (!document.hidden && TOKEN && USER && !USER.mustChange) load(false).catch(function () {}); });

function render() {
  if (!USER) return;
  $("navMyp").classList.toggle("hide", USER.peranan !== "pentadbir"); $("navAdm").classList.toggle("hide", USER.peranan !== "pentadbir"); $("navEm").classList.toggle("hide", USER.peranan !== "pentadbir");
  var J = uniq(DB.aset.map(function (a) { return a.JENIS; })), L = uniq(DB.aset.map(function (a) { return a.LOKASI; }));
  var ak = $("ak").value; opts($("ak"), KATS.filter(function (k) { return DB.aset.some(function (a) { return kat(a) === k; }); }), "Semua kategori", 1);
  opts($("aj"), ak ? uniq(DB.aset.filter(function (a) { return kat(a) === $("ak").value; }).map(function (a) { return a.JENIS; })) : J, "Semua jenis", 1); opts($("al"), L, "Semua lokasi", 1); opts($("r1L"), L, "Semua lokasi", 1);
  $("lJ").innerHTML = J.map(function (x) { return '<option value="' + esc(x) + '">'; }).join("");
  $("lL").innerHTML = L.map(function (x) { return '<option value="' + esc(x) + '">'; }).join("");
  var Y = tahunList();
  ["jY", "rY", "r3Y", "r4Y", "r5Y"].forEach(function (id) { var s = $(id), v = s.value; opts(s, Y.map(String)); s.value = v || String(curKit().y); });
  var LY = uniq(DB.lupus.map(function (l) { return (l.TARIKH_LUPUS || "").slice(0, 4); })).reverse();
  opts($("ly"), LY, "Semua tahun", 1); opts($("r6Y"), LY, "Semua tahun", 1);
  if (!$("rK").options.length) { $("rK").innerHTML = '<option value="">Semua kitaran</option>' + BULAN.map(function (b, i) { return '<option value="' + (i + 1) + '">Kitaran ' + (i + 1) + " (" + b + ")</option>"; }).join(""); $("r3K").innerHTML = BULAN.map(function (b, i) { return '<option value="' + (i + 1) + '">Kitaran ' + (i + 1) + " (" + b + ")</option>"; }).join(""); $("r3K").value = String(curKit().k); }
  if (VIEW === "dash") rDash();
  if (VIEW === "aset") rAset();
  if (VIEW === "pm") rPM();
  if (VIEW === "ip") rIP();
  if (VIEW === "lupus") rLupus();
  if (VIEW === "usr") rUsr();
  if (VIEW === "kl") rKl();
  if (VIEW === "p3p") rP3p();
  if (VIEW === "sku") rSku();
  if (VIEW === "em" && !EMA.ok && !EMA.busy) emALoad();
  if (VIEW === "mp") { if (!MP.ok && !MP.busy) mpLoad(); else rMp(); }
}

/* ---------- PM helpers ---------- */
var lastPM = {};
function idxPM() { lastPM = {}; DB.pm.forEach(function (p) { var o = lastPM[p.ID_ASET]; if (!o || p.TARIKH > o.TARIKH) lastPM[p.ID_ASET] = p; }); }
function pmIn(y, k) { var s = {}; DB.pm.forEach(function (p) { if (+p.TAHUN === y && (!k || +p.KITARAN === k)) s[p.ID_ASET] = p; }); return s; }
function jadual(y) { var r = []; for (var k = 1; k <= 6; k++) { var j = DB.jadual.find(function (x) { return +x.TAHUN === y && +x.KITARAN === k; }) || {}; r.push({k: k, BULAN: j.BULAN || BULAN[k - 1], LOKASI: j.LOKASI || "", CATATAN: j.CATATAN || ""}); } return r; }
function splitL(s) { return String(s || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean); }
function inLok(a, l) { return String(a.LOKASI || "").toLowerCase() === l.toLowerCase(); }

/* ---------- papan pemuka ---------- */
function rDash() {
  idxPM();
  var A = DB.aset, c = curKit(), pk = pmIn(c.y, c.k), py = pmIn(c.y);
  $("wel").textContent = "Selamat datang, " + (USER.nama || USER.id);
  var nilai = A.reduce(function (s, a) { return s + (Number(a.HARGA) || 0); }, 0);
  $("stats").innerHTML = [["Aset aktif", A.filter(function (a) { return a.STATUS !== "Rosak" && a.STATUS !== "Proses Lupus"; }).length, "var(--ac)"], ["Aset rosak", A.filter(function (a) { return a.STATUS === "Rosak"; }).length, "#d9534f"], ["Proses lupus", A.filter(function (a) { return a.STATUS === "Proses Lupus"; }).length, "#e0a23a"], ["Telah dilupus", DB.lupus.length, "#7c8a80"], ["Aset di-PM tahun " + c.y, Object.keys(py).length, "#3b82c4"], ["Nilai perolehan (RM)", Math.round(nilai).toLocaleString("ms-MY"), "#f5b335"]]
    .map(function (x) { return '<div class="st" style="--c:' + x[2] + '"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>"; }).join("");
  var j = jadual(c.y)[c.k - 1], L = splitL(j.LOKASI);
  $("kitT").textContent = "Kitaran PM semasa: Kitaran " + c.k + " (" + j.BULAN + " " + c.y + ")";
  if (!L.length) $("kitB").innerHTML = '<p class="small">Lokasi untuk kitaran ini belum ditetapkan. Isi dalam menu Senggaraan (PM) &gt; Jadual PM tahunan.</p>' + (Object.keys(pk).length ? '<p class="small">' + Object.keys(pk).length + " aset sudah di-PM dalam kitaran ini.</p>" : "");
  else $("kitB").innerHTML = L.map(function (l) { var as = A.filter(function (a) { return inLok(a, l); }), d = as.filter(function (a) { return pk[a.ID]; }).length; return hb(l, d, as.length, d + "/" + as.length + " siap"); }).join("");
  var bj = {}; A.forEach(function (a) { var k = kat(a); bj[k] = (bj[k] || 0) + 1; });
  var mx = Math.max.apply(null, Object.values(bj).concat(1));
  $("byJ").innerHTML = Object.keys(bj).sort(function (a, b) { return bj[b] - bj[a]; }).map(function (k) { return hb(k, bj[k], mx, bj[k]); }).join("");
  var bl = {}; A.forEach(function (a) { if (a.LOKASI) bl[a.LOKASI] = (bl[a.LOKASI] || 0) + 1; });
  var ks = Object.keys(bl).sort(function (a, b) { return bl[b] - bl[a]; }).slice(0, 10), ml = bl[ks[0]] || 1;
  $("byL").innerHTML = ks.map(function (k) { return hb(k, bl[k], ml, bl[k]); }).join("");
  var now = new Date(), lim = new Date(now.getTime() + 90 * 864e5), tn = today(), tl = lim.toISOString().slice(0, 10);
  var w = A.filter(function (a) { return a.TAMAT_JAMINAN && a.TAMAT_JAMINAN >= tn && a.TAMAT_JAMINAN <= tl; });
  $("warr").innerHTML = w.length ? w.map(function (a) { return esc(a.JENIS + " " + a.JENAMA_MODEL + " (" + (a.NO_SIRI || a.ID) + ") di " + (a.LOKASI || "-")) + " tamat " + fd(a.TAMAT_JAMINAN); }).join("<br>") : "Tiada.";
  dashMyp(); dashEm();
}
function hb(t, v, m, lbl) { return '<div class="hb"><div class="t"><span>' + esc(t) + "</span><b>" + esc(lbl) + '</b></div><div class="tr"><i style="width:' + Math.round(100 * v / (m || 1)) + '%"></i></div></div>'; }

/* ---------- senarai aset ---------- */
var aLim = 100;
function aFilter() {
  var q = $("aq").value.trim().toLowerCase(), k = $("ak").value, j = $("aj").value, l = $("al").value, s = $("as").value;
  return DB.aset.filter(function (a) {
    if (k && kat(a) !== k) return false; if (j && a.JENIS !== j) return false; if (l && a.LOKASI !== l) return false; if (s && (a.STATUS || "Aktif") !== s) return false;
    if (!q) return true;
    return [a.ID, a.NO_SIRI, a.NO_HARTA, a.JENAMA_MODEL, a.LOKASI, a.PENGGUNA, a.NO_GAJI, a.NO_SIRI_MONITOR, a.CATATAN, a.HOSTNAME, a.ALAMAT_IP, a.MAC].join(" ").toLowerCase().indexOf(q) >= 0;
  });
}
function rAset() {
  idxPM();
  var R = aFilter();
  $("aCnt").textContent = R.length + " aset";
  $("aBody").innerHTML = R.slice(0, aLim).map(function (a) {
    var p = lastPM[a.ID];
    return '<tr class="ck" data-id="' + esc(a.ID) + '"><td>' + esc(a.ID) + "</td><td>" + esc(a.JENIS) + "</td><td>" + esc(a.JENAMA_MODEL) + (a.ALAMAT_IP ? '<div class="small">IP ' + esc(a.ALAMAT_IP) + "</div>" : "") + "</td><td>" + esc(a.NO_SIRI) + "</td><td>" + esc(a.NO_HARTA) + "</td><td>" + esc(a.LOKASI) + (a.PENGGUNA ? '<div class="small">' + esc(a.PENGGUNA) + "</div>" : "") + "</td><td>" + (p ? fd(p.TARIKH) : '<span class="small">-</span>') + "</td><td>" + stTag(a.STATUS) + "</td></tr>";
  }).join("") || '<tr><td colspan="8" class="small">Tiada aset.</td></tr>';
  $("aMore").classList.toggle("hide", R.length <= aLim);
}
["aq", "aj", "al", "as"].forEach(function (id) { $(id)[id === "aq" ? "oninput" : "onchange"] = function () { aLim = 100; rAset(); }; });
$("ak").onchange = function () { aLim = 100; $("aj").value = ""; render(); };
$("aMore").onclick = function () { aLim += 200; rAset(); };
$("aBody").onclick = function (e) { var tr = e.target.closest("tr[data-id]"); if (tr) openAset(tr.dataset.id); };
$("aAdd").onclick = function () { openAset(null); };
document.querySelectorAll("[data-close]").forEach(function (b) { b.onclick = function () { $(b.dataset.close).classList.add("hide"); }; });

var F = ["JENIS", "JENAMA_MODEL", "NO_SIRI", "NO_HARTA", "MODEL_MONITOR", "NO_SIRI_MONITOR", "LOKASI", "PENGGUNA", "NO_GAJI", "PEROLEHAN", "RUJUKAN_PEROLEHAN", "TARIKH_BELI", "TAMAT_JAMINAN", "HARGA", "PEMBEKAL", "STATUS", "CATATAN", "HOSTNAME", "ALAMAT_IP", "MAC", "KATEGORI"];
function normN(s) { return String(s || "").toUpperCase().replace(/\b(BINTI|BIN|BT|B|A\/L|A\/P)\b/g, " ").replace(/[^A-Z@ ]/g, " ").replace(/\s+/g, " ").trim(); }
function cariStaf(v, gaji) {
  var S = DB.staf || [], g = String(gaji || "").trim(), d = String(v || "").replace(/\D/g, "");
  return (g && S.find(function (s) { return String(s.NO_GAJI) === g; })) || (d.length >= 4 && d === String(v).trim() && S.find(function (s) { return String(s.NO_GAJI) === d; })) || (v && S.find(function (s) { return normN(s.NAMA) === normN(v); })) || null;
}
function stafMsg() {
  if ((DB.staf || []).length) return "Tiada dalam rekod staf (disimpan sebagai teks).";
  if (DB.stafErr === undefined) return "Rekod staf belum dimuatkan: Apps Script belum dikemaskini (Deploy > New version).";
  return "Rekod staf gagal dibaca" + (DB.stafErr ? ": " + DB.stafErr : "") + ". Jalankan setup dalam Apps Script dan tekan Allow.";
}
function stafInfo(e) {
  var v = $("fPENGGUNA").value.trim(), s = cariStaf(v, "");
  if (s) { if ((!e || e.type !== "input") && $("fPENGGUNA").value !== s.NAMA) $("fPENGGUNA").value = s.NAMA; $("fNO_GAJI").value = s.NO_GAJI; $("fStaf").innerHTML = '<span class="tag t-ok">Staf</span> ' + esc([s.JAWATAN, s.JABATAN, "No. gaji " + s.NO_GAJI].filter(Boolean).join(" · ")); }
  else { $("fNO_GAJI").value = ""; $("fStaf").textContent = v ? stafMsg() : ""; }
}
var sugI = -1, sugL = [];
function sugShow() {
  var q = normN($("fPENGGUNA").value), d = $("fPENGGUNA").value.replace(/\D/g, ""), w = q.split(" ").filter(Boolean), box = $("fSug");
  sugL = (!w.length && !d) ? [] : (DB.staf || []).filter(function (s) { var n = normN(s.NAMA); return (w.length && w.every(function (x) { return n.indexOf(x) >= 0; })) || (d.length >= 3 && String(s.NO_GAJI).indexOf(d) === 0); }).slice(0, 10);
  sugI = -1;
  if (!sugL.length || (sugL.length === 1 && sugL[0].NAMA === $("fPENGGUNA").value)) { box.classList.add("hide"); return; }
  box.innerHTML = sugL.map(function (s, i) { return '<div data-i="' + i + '">' + esc((s.GELARAN ? s.GELARAN + " " : "") + s.NAMA) + "<small>" + esc([s.JAWATAN, s.JABATAN, s.NO_GAJI].filter(Boolean).join(" · ")) + "</small></div>"; }).join("");
  box.classList.remove("hide");
}
function sugPick(i) { var s = sugL[i]; if (!s) return; $("fPENGGUNA").value = s.NAMA; $("fSug").classList.add("hide"); stafInfo(); }
$("fPENGGUNA").oninput = function (e) { stafInfo(e); sugShow(); };
$("fPENGGUNA").onchange = stafInfo;
$("fPENGGUNA").onfocus = sugShow;
$("fPENGGUNA").onblur = function () { setTimeout(function () { $("fSug").classList.add("hide"); }, 150); };
$("fPENGGUNA").onkeydown = function (e) {
  var box = $("fSug"); if (box.classList.contains("hide")) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sugI = (sugI + (e.key === "ArrowDown" ? 1 : -1) + sugL.length) % sugL.length; [].forEach.call(box.children, function (c, i) { c.classList.toggle("on", i === sugI); }); }
  else if (e.key === "Enter") { e.preventDefault(); sugPick(sugI < 0 ? 0 : sugI); }
  else if (e.key === "Escape") box.classList.add("hide");
};
$("fSug").onmousedown = function (e) { var t = e.target.closest("[data-i]"); if (t) { e.preventDefault(); sugPick(+t.dataset.i); } };
var curA = null;
function openAset(id) {
  curA = id ? DB.aset.find(function (a) { return a.ID === id; }) : null;
  $("dAh").textContent = curA ? curA.ID + " · " + (curA.JENIS || "") : "Tambah Aset";
  F.forEach(function (k) { $("f" + k).value = curA ? (curA[k] == null ? "" : curA[k]) : k === "PEROLEHAN" ? "Beli" : k === "STATUS" ? "Aktif" : ""; });
  $("dAv").innerHTML = curA ? '<p class="small">Dikemaskini ' + fd(curA.TARIKH_KEMASKINI) + " oleh " + esc(curA.DIKEMASKINI_OLEH || "-") + "</p>" : "";
  $("fMsg").textContent = ""; stafInfo();
  ["fPM", "fLupus", "dAh2"].forEach(function (x) { $(x).classList.toggle("hide", !curA); });
  if (curA) {
    var H = DB.pm.filter(function (p) { return p.ID_ASET === curA.ID; }).sort(function (a, b) { return a.TARIKH < b.TARIKH ? 1 : -1; });
    $("dAhist").innerHTML = H.map(function (p) { return "<tr><td>" + fd(p.TARIKH) + "</td><td>" + esc(p.JENIS_KERJA) + "</td><td>" + kpTag(p.KEPUTUSAN) + '</td><td class="small">' + esc(p.SEMAKAN) + "</td><td>" + esc([p.TINDAKAN, p.CATATAN].filter(Boolean).join(" · ")) + (p.JURUTEKNIK ? '<div class="small">' + esc(p.JURUTEKNIK) + "</div>" : "") + "</td><td>" + rm(p.KOS) + "</td></tr>"; }).join("") || '<tr><td colspan="6" class="small">Belum ada rekod.</td></tr>';
  }
  $("dA").classList.remove("hide"); $("dA").scrollTop = 0;
}
$("fSave").onclick = async function () {
  var d = {}; F.forEach(function (k) { d[k] = $("f" + k).value.trim(); });
  if (!d.JENIS) { $("fMsg").textContent = "Jenis aset wajib diisi."; return; }
  if (curA) d.ID = curA.ID;
  this.disabled = true; $("fMsg").textContent = "";
  try {
    var j = await call("saveAset", {data: d});
    if (j.row && j.row.ID) {
      var ix = DB.aset.findIndex(function (a) { return a.ID === j.row.ID; });
      if (ix >= 0) DB.aset[ix] = j.row; else DB.aset.push(j.row);
      if (j.ver) VER = j.ver; render();
    } else await load(true);
    toast("Aset " + j.id + " disimpan."); openAset(j.id);
  }
  catch (e) { $("fMsg").textContent = e.message; }
  this.disabled = false;
};
$("fLupus").onclick = function () { lupusIds = [curA.ID]; $("dLi").textContent = curA.ID + " · " + curA.JENIS + " " + (curA.JENAMA_MODEL || "") + " · No siri " + (curA.NO_SIRI || "-"); $("lT").value = today(); $("lS").value = "Rosak tidak boleh dibaiki"; $("lS2").value = ""; $("lS2").classList.add("hide"); $("lR").value = ""; $("lMsg").textContent = ""; $("dL").classList.remove("hide"); };
$("fPM").onclick = function () { openPM1(curA); };


/* ---------- rangkaian & IP ---------- */
function ipN(s) { var m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(String(s || "").trim()); return m ? ((+m[1] * 256 + +m[2]) * 256 + +m[3]) * 256 + +m[4] : -1; }
function maskB(m) { var x = /\/(\d+)/.exec(String(m || "")); if (x) return +x[1]; var n = ipN(String(m || "").split(" ")[0]); if (n < 0) return -1; var b = 0; while (b < 32 && (n & (0x80000000 >>> b)) >>> 0) b++; return b; }
function vlanOf(ip) {
  var n = ipN(ip); if (n < 0) return null;
  return (DB.vlan || []).find(function (v) { var s = ipN(v.SUBNET), b = maskB(v.MASK); if (s < 0 || b < 0) return false; var sz = Math.pow(2, 32 - b); return n >= s && n < s + sz; }) || null;
}
function vLbl(v) { return v ? "VLAN " + v.VLAN_ID + " " + v.NAMA : "Luar skim VLAN"; }
function ipList() { return DB.aset.filter(function (a) { return a.ALAMAT_IP; }).sort(function (a, b) { return ipN(a.ALAMAT_IP) - ipN(b.ALAMAT_IP); }); }
function ipDup() { var c = {}; DB.aset.forEach(function (a) { if (a.ALAMAT_IP) c[a.ALAMAT_IP] = (c[a.ALAMAT_IP] || 0) + 1; }); return c; }
var iLim = 150;
function iFilter() {
  var q = $("iq").value.trim().toLowerCase(), v = $("iv").value, j = $("ij").value;
  return ipList().filter(function (a) {
    if (j && a.JENIS !== j) return false;
    if (v && vLbl(vlanOf(a.ALAMAT_IP)) !== v) return false;
    return !q || [a.ALAMAT_IP, a.HOSTNAME, a.MAC, a.LOKASI, a.NO_SIRI, a.JENAMA_MODEL, a.CATATAN, a.ID].join(" ").toLowerCase().indexOf(q) >= 0;
  });
}
function rIP() {
  var L = ipList(), cnt = {};
  L.forEach(function (a) { var k = vLbl(vlanOf(a.ALAMAT_IP)); cnt[k] = (cnt[k] || 0) + 1; });
  $("vBody").innerHTML = (DB.vlan || []).map(function (v) { return "<tr><td>" + esc(v.VLAN_ID) + "</td><td>" + esc(v.NAMA) + "</td><td>" + esc(v.SUBNET) + "</td><td>" + esc(v.JULAT_IP) + "</td><td>" + esc(v.MASK) + "</td><td>" + esc(v.GATEWAY) + "</td><td>" + (cnt[vLbl(v)] || 0) + "</td></tr>"; }).join("") || '<tr><td colspan="7" class="small">Tiada rekod VLAN. Isi tab VLAN dalam Google Sheet.</td></tr>';
  var vs = (DB.vlan || []).map(vLbl).filter(function (k) { return cnt[k]; }); if (cnt["Luar skim VLAN"]) vs.push("Luar skim VLAN");
  var keep = $("iv").value, keepJ = $("ij").value;
  opts($("iv"), vs, "Semua subnet", 1); $("iv").value = keep;
  opts($("ij"), uniq(L.map(function (a) { return a.JENIS; })), "Semua jenis", 1); $("ij").value = keepJ;
  var R = iFilter(), D = ipDup();
  $("iCnt").textContent = R.length + " alamat IP" + (Object.keys(D).some(function (k) { return D[k] > 1; }) ? " · ada IP berganda (merah)" : "");
  $("iBody").innerHTML = R.slice(0, iLim).map(function (a) {
    return '<tr class="ck" data-id="' + esc(a.ID) + '"' + (D[a.ALAMAT_IP] > 1 ? ' style="background:#fde8e8"' : "") + "><td><b>" + esc(a.ALAMAT_IP) + "</b></td><td>" + esc(a.HOSTNAME) + "</td><td>" + esc(a.MAC) + "</td><td>" + esc(a.JENIS) + '<div class="small">' + esc(a.JENAMA_MODEL) + "</div></td><td>" + esc(a.NO_SIRI) + "</td><td>" + esc(a.LOKASI) + "</td></tr>";
  }).join("") || '<tr><td colspan="6" class="small">Tiada aset dengan alamat IP.</td></tr>';
  $("iMore").classList.toggle("hide", R.length <= iLim);
}
["iq", "iv", "ij"].forEach(function (id) { $(id)[id === "iq" ? "oninput" : "onchange"] = function () { iLim = 150; rIP(); }; });
$("iMore").onclick = function () { iLim += 300; rIP(); };
$("iBody").onclick = function (e) { var tr = e.target.closest("tr[data-id]"); if (tr) openAset(tr.dataset.id); };
$("iPrn").onclick = function () { doPrint("ipF"); };
$("iXls").onclick = function () { doXls("ipF"); };


/* ---------- peti kata laluan (enkripsi dalam pelayar) ---------- */
var KL = {key: null, salt: "", check: "", rows: [], dec: {}, loaded: false, t: null, edit: null, pending: [], hint: ""};
var KL_ITER = 310000, KL_CHECK = "e-aset-mrsm-arau-ok";
function b64(u8) { var s = ""; for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); }
function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function klKey(pw, saltB64) {
  var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name: "PBKDF2", salt: unb64(saltB64), iterations: KL_ITER, hash: "SHA-256"}, base, {name: "AES-GCM", length: 256}, false, ["encrypt", "decrypt"]);
}
async function klEnc(key, obj) {
  var iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({name: "AES-GCM", iv: iv}, key, new TextEncoder().encode(JSON.stringify(obj))));
  var out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return b64(out);
}
async function klDec(key, s) { var u = unb64(s); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: "AES-GCM", iv: u.slice(0, 12)}, key, u.slice(12)))); }
function klTouch() { clearTimeout(KL.t); KL.t = setTimeout(function () { klLock(); toast("Peti kata laluan dikunci (tiada aktiviti 10 minit)."); }, 600000); }
function klLock() { KL.key = null; KL.dec = {}; clearTimeout(KL.t); if (VIEW === "kl") rKl(); }
async function klFetch() { var j = await call("vault"); KL.salt = j.salt; KL.check = j.check; KL.rows = j.rows || []; KL.pending = j.pending || []; KL.hint = j.hint || ""; KL.loaded = true; }
async function rKl() {
  if (!USER || USER.peranan !== "pentadbir") return;
  if (!KL.loaded) { $("klMsg").textContent = "Memuatkan..."; try { await klFetch(); $("klMsg").textContent = ""; } catch (e) { $("klMsg").textContent = e.message; return; } }
  var first = !KL.salt;
  $("klLock").classList.toggle("hide", !!KL.key); $("klBody").classList.toggle("hide", !KL.key);
  if (!KL.key) {
    $("klLockT").textContent = first ? "Tetapkan kata laluan induk" : "Buka peti kata laluan";
    $("klLockP").innerHTML = first ? "Kata laluan induk ini digunakan untuk mengenkrip semua kata laluan dalam pelayar. Ia <b>tidak disimpan di mana-mana</b>. Ia berbeza dengan kata laluan log masuk admin: kata laluan admin boleh di-reset, tetapi jika kata laluan induk terlupa, semua rekod dalam peti ini <b>tidak boleh dipulihkan</b>. Gunakan sekurang-kurangnya 10 aksara." : "Masukkan kata laluan induk. Semua kata laluan dienkrip dalam pelayar ini. Google Sheet hanya simpan teks yang telah dienkrip.";
    $("klM2w").classList.toggle("hide", !first); $("klHw").classList.toggle("hide", !first);
    $("klHint").classList.toggle("hide", first || !KL.hint); $("klHint").textContent = "Petunjuk: " + KL.hint; $("klOpen").textContent = first ? "Tetapkan & buka" : "Buka";
    return;
  }
  klTouch();
  var K = uniq(KL.rows.map(function (r) { return r.KATEGORI; }));
  opts($("klk"), K, "Semua kategori", 1);
  $("lKl").innerHTML = K.map(function (x) { return '<option value="' + esc(x) + '">'; }).join("");
  var q = $("klq").value.trim().toLowerCase(), k = $("klk").value;
  var R = KL.rows.filter(function (r) { var d = KL.dec[r.ID] || {}; return (!k || r.KATEGORI === k) && (!q || [r.ITEM, r.KATEGORI, r.IP_URL, d.u, d.n].join(" ").toLowerCase().indexOf(q) >= 0); })
    .sort(function (a, b) { return (String(a.KATEGORI) + a.ITEM).localeCompare(String(b.KATEGORI) + b.ITEM); });
  $("klCnt").textContent = R.length + " rekod";
  var lastK = null;
  $("klT").innerHTML = R.map(function (r) {
    var d = KL.dec[r.ID] || {}, hd = "";
    if (r.KATEGORI !== lastK) { lastK = r.KATEGORI; hd = '<tr><td colspan="6" style="background:#f1f5f2;font-weight:700">' + esc(r.KATEGORI || "Lain-lain") + "</td></tr>"; }
    return hd + '<tr data-id="' + esc(r.ID) + '"><td><b>' + esc(r.ITEM) + "</b>" + (d.err ? '<div class="small" style="color:#c00">Gagal nyahsulit</div>' : "") + "</td><td>" + esc(r.IP_URL) + '</td><td>' + esc(d.u) + (d.u ? ' <button class="b2" data-c="u" style="padding:2px 8px">Salin</button>' : "") +
      '</td><td><span class="pw" style="font-family:monospace">' + (d.p ? "••••••••" : "") + "</span>" + (d.p ? ' <button class="b2" data-s="1" style="padding:2px 8px">Tunjuk</button> <button class="b2" data-c="p" style="padding:2px 8px">Salin</button>' : "") +
      '</td><td class="small">' + esc(d.n) + '</td><td><button class="b2" data-e="1" style="padding:2px 8px">Ubah</button></td></tr>';
  }).join("") || '<tr><td colspan="6" class="small">Tiada rekod.</td></tr>';
}
$("klOpen").onclick = async function () {
  var p1 = $("klM1").value, m = $("klMsg"), btn = this; m.textContent = "";
  if (!p1) return;
  btn.disabled = true;
  try {
    if (!KL.salt) {
      if (p1.length < 10) throw new Error("Kata laluan induk sekurang-kurangnya 10 aksara.");
      if (p1 !== $("klM2").value) throw new Error("Kata laluan induk tidak sama.");
      var hint = $("klH").value.trim(); hintOk(hint, p1);
      var salt = b64(crypto.getRandomValues(new Uint8Array(16))), key = await klKey(p1, salt), check = await klEnc(key, KL_CHECK);
      await call("vaultInit", {salt: salt, check: check, hint: hint}); KL.hint = hint; KL.salt = salt; KL.check = check; KL.key = key;
    } else {
      m.textContent = "Membuka...";
      var k2 = await klKey(p1, KL.salt);
      try { if (await klDec(k2, KL.check) !== KL_CHECK) throw 0; } catch (e) { throw new Error("Kata laluan induk salah."); }
      KL.key = k2;
    }
    await klFetch(); await klDecAll();
    if (KL.pending.length) {
      m.textContent = "Mengenkrip " + KL.pending.length + " rekod baharu...";
      var rows = [], plain = [];
      for (var i = 0; i < KL.pending.length; i++) { var x = KL.pending[i], pl = {u: x.u, p: x.p, n: x.n}; rows.push({ITEM: x.ITEM, KATEGORI: x.KATEGORI, IP_URL: x.IP_URL, DATA: await klEnc(KL.key, pl)}); plain.push(pl); }
      klMerge(await klSaveRows(rows), plain); await call("vaultClearImport"); toast(rows.length + " rekod dienkrip dan disimpan."); KL.pending = [];
    }
    $("klM1").value = ""; $("klM2").value = ""; m.textContent = "";
  } catch (e) { m.textContent = e.message; }
  btn.disabled = false; rKl();
};
$("klM1").onkeydown = function (e) { if (e.key === "Enter") $("klOpen").click(); };
async function klDecAll() { KL.dec = {}; for (var i = 0; i < KL.rows.length; i++) { var r = KL.rows[i]; try { KL.dec[r.ID] = await klDec(KL.key, r.DATA); } catch (e) { KL.dec[r.ID] = {err: 1}; } } }
$("klLockB").onclick = klLock;
function hintOk(h, pw) { var a = h.toLowerCase().replace(/\s/g, ""), b = pw.toLowerCase(); if (h && (a.indexOf(b) >= 0 || (b.length >= 4 && a.indexOf(b.slice(0, Math.ceil(b.length * 0.6))) >= 0))) throw new Error("Petunjuk terlalu hampir dengan kata laluan induk. Tulis sesuatu yang cuma hang faham."); }
$("klHintB").onclick = async function () {
  var h = prompt("Petunjuk kata laluan induk (jangan tulis kata laluan itu sendiri):", KL.hint); if (h === null) return;
  if (!KL.key) return; h = h.trim();
  try { await call("vaultHint", {hint: h}); KL.hint = h; toast("Petunjuk disimpan."); } catch (e) { toast(e.message); }
};
["klq", "klk"].forEach(function (id) { $(id)[id === "klq" ? "oninput" : "onchange"] = rKl; });
function klPanel(id) { ["klF", "klI", "klR"].forEach(function (x) { $(x).classList.toggle("hide", x !== id); }); }
function klOpenF(r) {
  KL.edit = r || null; var d = r ? KL.dec[r.ID] || {} : {};
  $("klFh").textContent = r ? "Ubah: " + r.ITEM : "Tambah";
  $("kItem").value = r ? r.ITEM : ""; $("kKat").value = r ? r.KATEGORI : ""; $("kIp").value = r ? r.IP_URL : "";
  $("kUser").value = d.u || ""; $("kPass").value = d.p || ""; $("kNote").value = d.n || ""; $("kMsg").textContent = "";
  $("kDel").classList.toggle("hide", !r); klPanel("klF"); $("kItem").focus();
}
$("klAdd").onclick = function () { klOpenF(null); };
$("kCan").onclick = $("kImpCan").onclick = $("kRCan").onclick = function () { klPanel(null); };
async function klSaveRows(list) {
  var out = [];
  for (var i = 0; i < list.length; i += 4) { var j = await call("vaultSave", {rows: list.slice(i, i + 4)}); out = out.concat(j.rows); }
  return out;
}
function klMerge(saved, plain) {
  saved.forEach(function (r, i) { var ix = KL.rows.findIndex(function (x) { return x.ID === r.ID; }); if (ix >= 0) KL.rows[ix] = r; else KL.rows.push(r); KL.dec[r.ID] = plain[i]; });
}
$("kSave").onclick = async function () {
  if (!KL.key) return;
  var item = $("kItem").value.trim(); if (!item) { $("kMsg").textContent = "Nama item wajib diisi."; return; }
  var plain = {u: $("kUser").value, p: $("kPass").value, n: $("kNote").value.trim()};
  this.disabled = true;
  try {
    var row = {ID: KL.edit ? KL.edit.ID : "", ITEM: item, KATEGORI: $("kKat").value.trim(), IP_URL: $("kIp").value.trim(), DATA: await klEnc(KL.key, plain)};
    klMerge(await klSaveRows([row]), [plain]); klPanel(null); toast("Disimpan."); rKl();
  } catch (e) { $("kMsg").textContent = e.message; }
  this.disabled = false;
};
$("kDel").onclick = async function () {
  if (!KL.edit || !confirm("Padam rekod " + KL.edit.ITEM + "?")) return;
  try { await call("vaultDel", {id: KL.edit.ID}); KL.rows = KL.rows.filter(function (r) { return r.ID !== KL.edit.ID; }); klPanel(null); rKl(); }
  catch (e) { $("kMsg").textContent = e.message; }
};
$("klImp").onclick = function () { $("kImpT").value = ""; $("kImpMsg").textContent = ""; klPanel("klI"); };
$("kImpGo").onclick = async function () {
  var lines = $("kImpT").value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l && l.charAt(0) !== "#"; });
  if (!lines.length) return;
  var m = $("kImpMsg"), rows = [], plain = [], btn = this; btn.disabled = true;
  try {
    for (var i = 0; i < lines.length; i++) {
      var c = lines[i].split(lines[i].indexOf("\t") >= 0 ? "\t" : "|").map(function (x) { return x.trim(); });
      if (!c[0]) throw new Error("Baris " + (i + 1) + ": item kosong.");
      var pl = {u: c[3] || "", p: c[4] || "", n: c.slice(5).join(" | ")};
      rows.push({ITEM: c[0], KATEGORI: c[1] || "", IP_URL: c[2] || "", DATA: await klEnc(KL.key, pl)}); plain.push(pl);
    }
    m.textContent = "Menyimpan " + rows.length + " rekod...";
    klMerge(await klSaveRows(rows), plain); $("kImpT").value = ""; klPanel(null); toast(rows.length + " rekod diimport."); rKl();
  } catch (e) { m.textContent = e.message; }
  btn.disabled = false;
};
$("klRekey").onclick = function () { $("kR1").value = $("kR2").value = ""; $("kRH").value = KL.hint; $("kRMsg").textContent = ""; klPanel("klR"); };
$("kRGo").onclick = async function () {
  var p1 = $("kR1").value, m = $("kRMsg"), btn = this;
  if (p1.length < 10) { m.textContent = "Sekurang-kurangnya 10 aksara."; return; }
  if (p1 !== $("kR2").value) { m.textContent = "Kata laluan induk tidak sama."; return; }
  if (KL.rows.some(function (r) { return (KL.dec[r.ID] || {}).err; })) { m.textContent = "Ada rekod yang gagal dinyahsulit. Betulkan dulu."; return; }
  var nh = $("kRH").value.trim(); try { hintOk(nh, p1); } catch (e) { m.textContent = e.message; return; }
  btn.disabled = true;
  try {
    var salt = b64(crypto.getRandomValues(new Uint8Array(16))), key = await klKey(p1, salt), st = [];
    for (var i = 0; i < KL.rows.length; i++) st.push({ID: KL.rows[i].ID, DATA: await klEnc(key, KL.dec[KL.rows[i].ID])});
    for (var j = 0; j < st.length; j += 4) { m.textContent = "Mengenkrip semula " + Math.min(j + 4, st.length) + "/" + st.length + "..."; await call("vaultStage", {rows: st.slice(j, j + 4)}); }
    var check = await klEnc(key, KL_CHECK);
    await call("vaultCommit", {salt: salt, check: check, hint: nh}); KL.hint = nh;
    KL.key = key; KL.salt = salt; KL.check = check; await klFetch(); await klDecAll(); klPanel(null); toast("Kata laluan induk ditukar."); rKl();
  } catch (e) { m.textContent = e.message; }
  btn.disabled = false;
};
function klCopy(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Disalin. Papan klip dikosongkan dalam 30 saat."); setTimeout(function () { navigator.clipboard.writeText("").catch(function () {}); }, 30000); }, function () { prompt("Salin:", t); }); }
$("klT").onclick = function (e) {
  var tr = e.target.closest("tr[data-id]"); if (!tr) return; klTouch();
  var r = KL.rows.find(function (x) { return x.ID === tr.dataset.id; }), d = KL.dec[r.ID] || {}, b = e.target.closest("button"); if (!b) return;
  if (b.dataset.c) klCopy(b.dataset.c === "u" ? d.u : d.p);
  else if (b.dataset.s) { var s = tr.querySelector(".pw"), on = b.textContent === "Tunjuk"; s.textContent = on ? d.p : "••••••••"; b.textContent = on ? "Sorok" : "Tunjuk"; }
  else if (b.dataset.e) klOpenF(r);
};

/* ---------- lupus / pulih ---------- */
var lupusIds = [];
$("lS").onchange = function () { $("lS2").classList.toggle("hide", this.value !== "Lain-lain"); };
$("lOk").onclick = async function () {
  var sebab = $("lS").value === "Lain-lain" ? $("lS2").value.trim() : $("lS").value;
  if (!$("lT").value || !sebab) { $("lMsg").textContent = "Tarikh dan sebab wajib diisi."; return; }
  this.disabled = true;
  try { await call("lupus", {ids: lupusIds, tarikh: $("lT").value, sebab: sebab, rujukan: $("lR").value.trim()}); await load(true); $("dL").classList.add("hide"); $("dA").classList.add("hide"); toast("Aset dipindah ke senarai Pelupusan."); }
  catch (e) { $("lMsg").textContent = e.message; }
  this.disabled = false;
};
function lFilter() {
  var q = $("lq").value.trim().toLowerCase(), y = $("ly").value;
  return DB.lupus.filter(function (a) { if (y && (a.TARIKH_LUPUS || "").slice(0, 4) !== y) return false; return !q || [a.ID, a.NO_SIRI, a.NO_HARTA, a.JENAMA_MODEL, a.JENIS, a.SEBAB_LUPUS, a.NO_RUJUKAN_LUPUS, a.LOKASI].join(" ").toLowerCase().indexOf(q) >= 0; });
}
function rLupus() {
  var R = lFilter(); $("lCnt").textContent = R.length + " rekod";
  $("lBody").innerHTML = R.map(function (a) { return "<tr><td>" + esc(a.ID) + "</td><td>" + esc(a.JENIS) + "</td><td>" + esc(a.JENAMA_MODEL) + "</td><td>" + esc(a.NO_SIRI) + "</td><td>" + esc(a.NO_HARTA) + "</td><td>" + fd(a.TARIKH_LUPUS) + "</td><td>" + esc(a.SEBAB_LUPUS) + "</td><td>" + esc(a.NO_RUJUKAN_LUPUS) + '</td><td><button class="b2 sm" data-pulih="' + esc(a.ID) + '">Pulihkan</button></td></tr>'; }).join("") || '<tr><td colspan="9" class="small">Tiada rekod.</td></tr>';
}
$("lq").oninput = $("ly").onchange = rLupus;
$("lBody").onclick = async function (e) {
  var b = e.target.closest("[data-pulih]"); if (!b) return;
  if (!confirm("Pulihkan aset " + b.dataset.pulih + " ke senarai aktif?")) return;
  b.disabled = true;
  try { var j = await call("pulih", {id: b.dataset.pulih}); await load(true); toast("Dipulihkan sebagai " + j.id + "."); } catch (x) { toast(x.message); b.disabled = false; }
};

/* ---------- PM ---------- */
function ckHtml(groups, pre) {
  return groups.map(function (g) { return '<label>Senarai semak: ' + CKN[g] + '</label><div class="ckl">' + CK[g].map(function (c, i) { return '<label><input type="checkbox" checked data-g="' + g + '" data-i="' + i + '" class="' + pre + '"> ' + esc(c) + "</label>"; }).join("") + "</div>"; }).join("");
}
function ckText(g, pre) {
  var r = []; document.querySelectorAll("." + pre + '[data-g="' + g + '"]').forEach(function (c) { r.push(CK[g][+c.dataset.i] + (c.checked ? " ✓" : " ✗")); }); return r.join("; ");
}
function rPM() {
  idxPM();
  var c = curKit(), L = uniq(DB.aset.map(function (a) { return a.LOKASI; })), plan = splitL(jadual(c.y)[c.k - 1].LOKASI);
  var pl = plan.filter(function (p) { return L.some(function (l) { return l.toLowerCase() === p.toLowerCase(); }); });
  var sel = $("pL"), v = sel.value, lq = $("pLq").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  var lm = function (x) { x = x.toLowerCase(); return lq.every(function (w) { return x.indexOf(w) >= 0; }); };
  if (lq.length) { pl = pl.filter(lm); L = L.filter(lm); if (pl.concat(L).indexOf(v) < 0) v = L.length === 1 ? L[0] : ""; }
  sel.innerHTML = '<option value="">' + (lq.length ? (L.length ? "Pilih lokasi... (" + L.length + " padanan)" : "Tiada lokasi sepadan") : "Pilih lokasi...") + "</option>" + (pl.length ? '<optgroup label="Dirancang kitaran ini">' + pl.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join("") + "</optgroup>" : "") + '<optgroup label="Semua lokasi">' + L.map(function (x) { return "<option>" + esc(x) + "</option>"; }).join("") + "</optgroup>";
  sel.value = v; if (!$("pD").value) $("pD").value = today();
  pmRows();
  var y = +$("jY").value || c.y;
  $("jBody").innerHTML = jadual(y).map(function (j) { return '<div class="row" style="grid-template-columns:150px 1fr;align-items:end"><div><label>Kitaran ' + j.k + "</label><b>" + esc(j.BULAN) + '</b></div><div><input data-jk="' + j.k + '" list="lL" value="' + esc(j.LOKASI) + '" placeholder="cth: Makmal Komputer 1"></div></div>'; }).join("");
  var ry = +$("rY").value || c.y, rk = +$("rK").value || 0;
  var R = DB.pm.filter(function (p) { return +p.TAHUN === ry && (!rk || +p.KITARAN === rk); }).sort(function (a, b) { return a.TARIKH < b.TARIKH ? 1 : -1; });
  var amap = {}; DB.aset.concat(DB.lupus).forEach(function (a) { amap[a.ID] = a; });
  $("rBody").innerHTML = R.slice(0, 300).map(function (p) { var a = amap[p.ID_ASET] || {}; return "<tr><td>" + fd(p.TARIKH) + "</td><td>" + esc(p.ID_ASET + " · " + (a.JENAMA_MODEL || p.JENIS_ASET || "")) + '<div class="small">' + esc(p.NO_SIRI) + "</div></td><td>" + esc(p.LOKASI) + "</td><td>" + esc(p.JENIS_KERJA) + "</td><td>" + kpTag(p.KEPUTUSAN) + "</td><td>" + esc([p.TINDAKAN, p.CATATAN].filter(Boolean).join(" · ")) + '</td><td><button class="b2 sm red" data-delpm="' + esc(p.ID) + '">Padam</button></td></tr>'; }).join("") || '<tr><td colspan="7" class="small">Tiada rekod.</td></tr>';
}
function pmRows() {
  var l = $("pL").value, d = $("pD").value || today(), k = kit(d) || curKit(), pk = pmIn(k.y, k.k);
  var q = $("pQ").value.trim().toLowerCase(), cari = q.length >= 2;
  var A = (l || cari) ? DB.aset.filter(function (a) {
    if (l && !inLok(a, l)) return false;
    var t = [a.ID, a.NO_SIRI, a.NO_HARTA, a.NO_SIRI_MONITOR, a.PENGGUNA, a.JENAMA_MODEL, a.JENIS, a.HOSTNAME, a.LOKASI].join(" ").toLowerCase();
    return !cari || q.split(/\s+/).every(function (w) { return t.indexOf(w) >= 0; });
  }) : [];
  if (cari && !l) A = A.slice(0, 50);
  var G = uniq(A.map(function (a) { return grp(a.JENIS); }));
  $("pCk").innerHTML = A.length ? ckHtml(G, "pck") : "";
  $("pBody").innerHTML = A.map(function (a) {
    var p = pk[a.ID];
    return '<tr><td><input type="checkbox" style="width:auto" data-pa="' + esc(a.ID) + '"' + (p || (cari && !l && A.length > 1) ? "" : " checked") + "></td><td>" + esc(a.ID + " · " + a.JENIS + " " + (a.JENAMA_MODEL || "")) + '<div class="small">' + esc([a.NO_SIRI, a.NO_HARTA, (cari && !l) ? a.LOKASI : "", a.PENGGUNA].filter(Boolean).join(" · ")) + (a.STATUS === "Rosak" ? " · Rosak" : "") + "</div></td><td>" + (p ? '<span class="tag t-ok">Sudah ' + fd(p.TARIKH) + "</span>" : '<span class="tag t-amb">Belum</span>') + '</td><td><select data-pk="' + esc(a.ID) + '" style="min-width:120px"><option>Baik</option><option>Ada masalah</option><option>Rosak</option></select></td><td><input data-pc="' + esc(a.ID) + '" placeholder="Pilihan"></td></tr>';
  }).join("") || '<tr><td colspan="5" class="small">' + (cari ? "Tiada aset sepadan dengan carian." : l ? "Tiada aset aktif di lokasi ini." : "Pilih lokasi atau cari aset dahulu.") + "</td></tr>";
  $("pAll").checked = false; $("pMsg").textContent = "";
}
$("pL").onchange = $("pD").onchange = pmRows;
$("pLq").oninput = rPM;
$("pQb").onclick = pmRows;
$("pQ").onkeydown = function (e) { if (e.key === "Enter") pmRows(); };
$("pQ").oninput = function () { if (!this.value.trim()) pmRows(); };
$("pAll").onchange = function () { var v = this.checked; document.querySelectorAll("[data-pa]").forEach(function (c) { c.checked = v; }); };
$("pSave").onclick = async function () {
  var ids = Array.from(document.querySelectorAll("[data-pa]:checked")).map(function (c) { return c.dataset.pa; });
  if (!ids.length) { $("pMsg").textContent = "Tanda sekurang-kurangnya satu aset."; return; }
  var amap = {}; DB.aset.forEach(function (a) { amap[a.ID] = a; });
  var rows = ids.map(function (id) {
    var a = amap[id], kp = document.querySelector('[data-pk="' + CSS.escape(id) + '"]').value, ct = document.querySelector('[data-pc="' + CSS.escape(id) + '"]').value.trim();
    return {ID_ASET: id, TARIKH: $("pD").value || today(), JENIS_KERJA: $("pJ").value, SEMAKAN: ckText(grp(a.JENIS), "pck"), KEPUTUSAN: kp, CATATAN: ct, JURUTEKNIK: $("pT").value.trim(), STATUS_ASET: kp === "Rosak" ? "Rosak" : ""};
  });
  this.disabled = true; $("pMsg").textContent = "Menyimpan 0/" + rows.length + "...";
  try {
    for (var i = 0; i < rows.length; i += 6) { await call("savePM", {rows: rows.slice(i, i + 6)}); $("pMsg").textContent = "Menyimpan " + Math.min(i + 6, rows.length) + "/" + rows.length + "..."; }
    await load(true); toast(rows.length + " rekod PM disimpan."); $("pMsg").textContent = "";
  } catch (e) { $("pMsg").textContent = e.message + " (sebahagian rekod mungkin sudah disimpan, semak senarai di bawah)"; await load(true).catch(function () {}); }
  this.disabled = false;
};
$("jY").onchange = $("rY").onchange = $("rK").onchange = rPM;
$("jSave").onclick = async function () {
  var y = +$("jY").value, rows = []; for (var k = 1; k <= 6; k++) rows.push({BULAN: BULAN[k - 1], LOKASI: document.querySelector('[data-jk="' + k + '"]').value.trim()});
  this.disabled = true; $("jMsg").textContent = "";
  try { await call("saveJadual", {tahun: y, rows: rows}); await load(true); toast("Jadual PM " + y + " disimpan."); } catch (e) { $("jMsg").textContent = e.message; }
  this.disabled = false;
};
$("rBody").onclick = async function (e) {
  var b = e.target.closest("[data-delpm]"); if (!b || !confirm("Padam rekod senggaraan ini?")) return;
  try { await call("delPM", {id: b.dataset.delpm}); await load(true); toast("Rekod dipadam."); } catch (x) { toast(x.message); }
};
var pmA = null;
function openPM1(a) {
  pmA = a; $("dPi").textContent = a.ID + " · " + a.JENIS + " " + (a.JENAMA_MODEL || "") + " · " + (a.LOKASI || "");
  $("sD").value = today(); $("sJ").value = "PM"; $("sK").value = "Baik"; $("sS").value = a.STATUS || "Aktif";
  ["sTd", "sKo", "sJt", "sC"].forEach(function (x) { $(x).value = ""; }); $("sMsg").textContent = "";
  $("sCk").innerHTML = ckHtml([grp(a.JENIS)], "sck"); $("dP").classList.remove("hide");
}
$("sK").onchange = function () { if (this.value === "Rosak") $("sS").value = "Rosak"; };
$("sOk").onclick = async function () {
  var a = pmA; this.disabled = true;
  try {
    await call("savePM", {rows: [{ID_ASET: a.ID, TARIKH: $("sD").value || today(), JENIS_KERJA: $("sJ").value, SEMAKAN: ckText(grp(a.JENIS), "sck"), KEPUTUSAN: $("sK").value, TINDAKAN: $("sTd").value.trim(), KOS: $("sKo").value, JURUTEKNIK: $("sJt").value.trim(), CATATAN: $("sC").value.trim(), STATUS_ASET: $("sS").value}]});
    await load(true); $("dP").classList.add("hide"); toast("Rekod senggaraan disimpan."); openAset(a.ID);
    if ($("sK").value === "Rosak" && confirm("Aset ini rosak. Isytihar lupus sekarang?")) $("fLupus").click();
  } catch (e) { $("sMsg").textContent = e.message; }
  this.disabled = false;
};

/* ---------- pengguna ---------- */
var editU = null;
function rUsr() {
  $("uBody").innerHTML = (DB.users || []).map(function (u) { return "<tr><td>" + esc(u.ID) + "</td><td>" + esc(u.NAMA) + "</td><td>" + esc(u.PERANAN) + "</td><td>" + (u.AKTIF === "Y" ? '<span class="tag t-ok">Aktif</span>' : '<span class="tag t-mut">Tidak aktif</span>') + '</td><td><button class="b2 sm" data-eu="' + esc(u.ID) + '">Edit</button> <button class="b2 sm" data-tu="' + esc(u.ID) + '">' + (u.AKTIF === "Y" ? "Nyahaktif" : "Aktifkan") + "</button></td></tr>"; }).join("");
}
function uReset() { editU = null; $("uHd").textContent = "Tambah Pengguna"; $("uId").disabled = false; ["uId", "uNm", "uPw"].forEach(function (x) { $(x).value = ""; }); $("uRl").value = "pengguna"; $("uCan").classList.add("hide"); }
$("uCan").onclick = uReset;
$("uBody").onclick = async function (e) {
  var b = e.target.closest("button"); if (!b) return;
  var u = DB.users.find(function (x) { return x.ID === (b.dataset.eu || b.dataset.tu); });
  if (b.dataset.eu) { editU = u; $("uHd").textContent = "Edit " + u.ID; $("uId").value = u.ID; $("uId").disabled = true; $("uNm").value = u.NAMA; $("uRl").value = u.PERANAN; $("uPw").value = ""; $("uCan").classList.remove("hide"); return; }
  try { await call("saveUser", {id: u.ID, aktif: u.AKTIF !== "Y"}); await load(true); } catch (x) { toast(x.message); }
};
$("uSave").onclick = async function () {
  var id = $("uId").value.trim().toLowerCase(), pw = $("uPw").value, d = {id: id, nama: $("uNm").value.trim(), peranan: $("uRl").value};
  $("uMsg").textContent = "";
  if (!/^[a-z0-9._-]{1,30}$/.test(id)) { $("uMsg").textContent = "ID hanya huruf kecil, nombor, titik, sengkang."; return; }
  if (!editU && !pw) { $("uMsg").textContent = "Kata laluan sementara wajib."; return; }
  if (pw) { if (pw.length < 8) { $("uMsg").textContent = "Kata laluan sementara sekurang-kurangnya 8 aksara."; return; } d.h = await sha(SALT + ":" + id + ":" + pw); }
  try { await call("saveUser", d); await load(true); uReset(); toast("Pengguna disimpan."); } catch (x) { $("uMsg").textContent = x.message; }
};

/* ---------- P3P / Nilai Sepunya (Google Sheet berasingan) ---------- */
var P3 = {staf: [], nilai: [], tetapan: [], n2: null, n3: null, ok: false, busy: false, err: 0, tab: "rek", edit: null, sEdit: null, built: ""};
var P3KAT = ["Pengurusan Tertinggi", "Ketua Jabatan", "Guru", "Staf"];
function p3JabL() { return uniq(p3Aktif().map(function (s) { return p3Jab(s.ID); })).filter(function (j) { return j !== "LUAR MRSM ARAU"; }).sort(function (a, b) { return p3JabN(a) - p3JabN(b) || a.localeCompare(b); }); }
function p3KatOpt() { return ["Ketua Jabatan"].concat(p3JabL()).concat(P3.staf.some(function (s) { return p3Jab(s.ID) === "LUAR MRSM ARAU"; }) ? ["LUAR MRSM ARAU"] : []).concat(["Semua"]); }
function p3KatOf(id) { var s = p3S(id) || {}; return s.PERANAN || s.KATEGORI || ""; }
var P3NM = {PPP: "Pegawai Penilai Pertama (PPP)", PRS2: "Pegawai Rakan Sekerja (PRS2)", PRS3: "Pegawai Bawah Seliaan (PRS3)"};
function p3S(id) { return P3.staf.find(function (s) { return s.ID === id; }); }
function p3Nm(id, g) { var s = p3S(id); return s ? s.NAMA + (g && s.GRED ? " (" + s.GRED + ")" : "") : (id || ""); }
function p3L(v) { return String(v == null ? "" : v).split(",").map(function (x) { return x.trim(); }); }
function p3Ids(n, r) { return p3L(n[r]).filter(Boolean); }
function p3All(n) { return [n.PPP].concat(p3Ids(n, "PRS2"), p3Ids(n, "PRS3")).filter(Boolean); }
function p3Y() { return +$("p3Y").value || new Date().getFullYear(); }
function p3Bil(y) { var t = P3.tetapan.find(function (x) { return +x.TAHUN === y; }), d = y <= 2026 ? 3 : 1; return {prs2: t && +t.BIL_PRS2 || d, prs3: t && +t.BIL_PRS3 || d}; }
function p3Def() { var b = p3Bil(p3Y()); P3.n2 = b.prs2; P3.n3 = b.prs3; }
function p3Slots() { if (P3.n2 == null) p3Def(); var o = [{r: "PPP", i: 0}]; for (var i = 0; i < P3.n2; i++) o.push({r: "PRS2", i: i}); for (i = 0; i < P3.n3; i++) o.push({r: "PRS3", i: i}); return o; }
function p3Off(s) { return !s || s.STATUS === "Tidak Aktif" || s.STATUS === "Dipadam"; }
function p3Aktif() { return P3.staf.filter(function (s) { return !p3Off(s); }); }
function p3Ikut(k) { return p3Aktif().concat(P3.staf.filter(function (s) { return s.STATUS === "Tidak Aktif" && p3Jab(s.ID) === "LUAR MRSM ARAU"; })).filter(function (s) { return !k || k === "Semua" ? true : (k === "Pengurusan Tertinggi" || k === "Ketua Jabatan") ? s.PERANAN === k : (k === "Guru" || k === "Staf") ? s.KATEGORI === k : p3Jab(s.ID) === k; }).sort(function (a, b) { return a.NAMA.localeCompare(b.NAMA, "ms"); }); }
function p3Rek() { var y = p3Y(); return P3.nilai.filter(function (n) { return +n.TAHUN === y; }); }
async function p3Load() {
  if (P3.busy) return; P3.busy = true; $("p3Info").textContent = "Memuatkan data P3P... (boleh ambil 5-15 saat)";
  try { var j = await call("p3p"); P3.staf = j.staf || []; P3.nilai = j.nilai || []; P3.tetapan = j.tetapan || []; P3.ok = true; P3.built = ""; $("p3Info").textContent = "Data P3P disimpan dalam Google Sheet berasingan."; }
  catch (e) { P3.err = 1; $("p3Info").textContent = e.message === "bad" ? "Apps Script belum dikemas kini. Tampal Code.gs baharu dan Deploy > New version, kemudian tekan Muat semula." : "Gagal muat: " + e.message + ". Tekan Muat semula."; }
  P3.busy = false; if (VIEW === "p3p") rP3p(); if (VIEW === "dash") dashMyp();
}
function rP3p() {
  var y0 = new Date().getFullYear(); if (!$("p3Y").options.length) { opts($("p3Y"), [y0 + 1, y0, y0 - 1].map(String)); $("p3Y").value = String(y0); }
  if (!P3.ok) { if (!P3.busy && !P3.err) p3Load(); return; }
  var ys = uniq([y0, y0 - 1, y0 + 1, Math.max.apply(null, [y0].concat(P3.nilai.map(function (n) { return +n.TAHUN || 0; }))) + 1].concat(P3.nilai.map(function (n) { return +n.TAHUN; }))).sort(function (a, b) { return b - a; });
  if (!P3.yInit) { P3.yInit = 1; var sv = ""; try { sv = localStorage.getItem("p3Y") || ""; } catch (e) {}
    var mx = Math.max.apply(null, [y0].concat(P3.nilai.map(function (n) { return +n.TAHUN || 0; }))); $("p3Y").value = ""; P3.ySel = sv || String(mx); P3.n2 = null; P3.built = ""; }
  var yv = P3.ySel || $("p3Y").value; P3.ySel = ""; opts($("p3Y"), ys.map(String)); $("p3Y").value = ys.indexOf(+yv) >= 0 ? yv : String(y0);
  var b = p3Bil(p3Y()); $("p3B2").value = String(b.prs2); $("p3B3").value = String(b.prs3);
  $("p3Tabs").querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x.dataset.t === P3.tab); });
  $("p3T-rek").classList.toggle("hide", P3.tab !== "rek"); $("p3T-stf").classList.toggle("hide", P3.tab !== "stf"); $("p3T-ana").classList.toggle("hide", P3.tab !== "ana");
  var A = p3Aktif(), R = p3Rek(), done = {}; R.forEach(function (n) { done[n.PYD] = 1; });
  var sel = A.filter(function (s) { return done[s.ID]; }).length;
  $("p3Stats").innerHTML = [["Jumlah staf aktif", A.length, "var(--ac)", ""], ["Jumlah guru", A.filter(function (s) { return s.KATEGORI === "Guru"; }).length, "#3b82c4", ""], ["Jumlah staf sokongan", A.filter(function (s) { return s.KATEGORI === "Staf"; }).length, "#7c8a80", ""], ["Selesai " + p3Y(), sel, "#1f9d55", "ok"], ["Belum selesai (klik)", A.length - sel, "#d9534f", "bl"]]
    .map(function (x) { return '<div class="st' + (x[3] ? " ck" : "") + '" data-s="' + x[3] + '" style="--c:' + x[2] + '"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>"; }).join("");
  var pk = $("p3PK").value; $("p3PK").innerHTML = '<option value="">Semua</option>' + p3JabL().map(function (j) { return '<option value="' + esc(j) + '">' + esc(j) + "</option>"; }).join(""); $("p3PK").value = pk;
  p3Build(); p3Form(); p3Tbl(); p3Stat(); p3Staf();
}
function p3Build(keep) {
  var key = p3Y() + "/" + P3.n2 + "/" + P3.n3; if (P3.built === key && !keep) return;
  if (!keep) { keep = {}; $("p3Pen").querySelectorAll("select").forEach(function (s) { keep[s.id] = s.value; }); }
  var S = p3Slots();
  $("p3Pen").innerHTML = S.map(function (x) { var k = x.r + x.i, lbl = x.r === "PPP" ? "PPP" : x.r + " (" + (x.i + 1) + ")";
    var del = x.r === "PPP" || (x.r === "PRS2" && P3.n2 <= 1) ? "" : '<button type="button" class="b2 sm red" data-del="' + k + '" title="Buang ruang ini" style="margin-top:6px">&#10005; Buang</button>';
    return '<div class="pk"><b>' + lbl + del + '</b><div><label>Jabatan</label><select id="p3K_' + k + '" class="p3k">' + p3KatOpt().map(function (c) { return '<option value="' + esc(c) + '">' + esc(c === "Semua" ? "Semua jabatan" : c) + "</option>"; }).join("") + '</select></div><div><label>' + P3NM[x.r] + (x.r === "PRS3" ? " (jika ada)" : " *") + '</label><select id="p3N_' + k + '" class="p3n"></select></div></div>'; }).join("") +
    '<div class="bar" style="margin:10px 0 0"><button type="button" class="b2 sm" id="p3Add2"' + (P3.n2 >= 5 ? " disabled" : "") + '>+ Tambah PRS2</button><button type="button" class="b2 sm" id="p3Add3"' + (P3.n3 >= 5 ? " disabled" : "") + '>+ Tambah PRS3</button><span class="small">Bilangan lalai tahun ' + p3Y() + ': ' + p3Bil(p3Y()).prs2 + ' PRS2, ' + p3Bil(p3Y()).prs3 + ' PRS3</span></div>';
  p3Slots().forEach(function (x) { var k = x.r + x.i; $("p3K_" + k).value = keep["p3K_" + k] || p3KDef(x.r); });
  P3.built = p3Y() + "/" + P3.n2 + "/" + P3.n3; p3Form();
  p3Slots().forEach(function (x) { var k = x.r + x.i; if (keep["p3N_" + k]) $("p3N_" + k).value = keep["p3N_" + k]; });
}
function p3KDef(r) { var py = $("p3PYD").value; return r === "PPP" ? "Ketua Jabatan" : r === "PRS2" && py ? p3Jab(py) : "Semua"; }
function p3KSet(sel, v) { sel.value = v; if (sel.value !== v) sel.value = "Semua"; }
function p3Opt(sel, list, blank, mark, luar) {
  var v = sel.value, o = function (s) { return '<option value="' + esc(s.ID) + '">' + esc(s.NAMA + (s.GRED ? " (" + s.GRED + ")" : "") + (mark && mark[s.ID] ? "  ✓ ada rekod" : "")) + "</option>"; }, js = [];
  list = list.slice().sort(function (a, b) { var x = p3Jab(a.ID), y = p3Jab(b.ID); return p3JabN(x) - p3JabN(y) || x.localeCompare(y) || a.NAMA.localeCompare(b.NAMA, "ms"); });
  list.forEach(function (s) { var j = p3Jab(s.ID); if (js.indexOf(j) < 0) js.push(j); });
  sel.innerHTML = '<option value="">' + blank + "</option>" + js.map(function (j) { return '<optgroup label="' + esc(j) + '">' + list.filter(function (s) { return p3Jab(s.ID) === j; }).map(o).join("") + "</optgroup>"; }).join("") + (luar ? '<option value="__luar">+ Tambah penilai luar baharu...</option>' : "");
  if (v && list.some(function (s) { return s.ID === v; })) sel.value = v;
}
function p3Form() {
  var done = {}; p3Rek().forEach(function (n) { done[n.PYD] = 1; });
  var ed = P3.edit && p3S(P3.edit.PYD), L = p3Ikut($("p3PK").value).filter(function (s) { return p3Jab(s.ID) !== "LUAR MRSM ARAU"; }); if (ed && L.indexOf(ed) < 0) L.unshift(ed);
  p3Opt($("p3PYD"), L, "— Pilih PYD —", done);
  var S = p3Slots(), val = S.map(function (x) { var e = $("p3N_" + x.r + x.i); return e ? e.value : ""; });
  S.forEach(function (x, i) { var e = $("p3N_" + x.r + x.i); if (!e) return;
    var ex = [$("p3PYD").value].concat(val.filter(function (v, j) { return j !== i; })).filter(Boolean);
    p3Opt(e, p3Ikut($("p3K_" + x.r + x.i).value).filter(function (s) { return ex.indexOf(s.ID) < 0; }), x.r === "PRS3" ? "— Tiada —" : "— Pilih nama —", null, true); });
  $("p3FH").textContent = P3.edit ? "Kemas kini rekod: " + p3Nm(P3.edit.PYD) : "Daftar PYD dan Penilai";
}
function p3Fill(n) {
  P3.edit = n; $("p3PK").value = ""; P3.built = ""; $("p3Pen").innerHTML = "";
  P3.n2 = Math.max(1, p3Ids(n, "PRS2").length); P3.n3 = p3Ids(n, "PRS3").length; p3Build();
  var S = p3Slots(), ids = {PPP: [n.PPP], PRS2: p3L(n.PRS2), PRS3: p3L(n.PRS3)}, kat = {PPP: [n.PPP_KAT], PRS2: p3L(n.PRS2_KAT), PRS3: p3L(n.PRS3_KAT)};
  S.forEach(function (x) { var id = ids[x.r][x.i], s = p3S(id); p3KSet($("p3K_" + x.r + x.i), id ? (x.r === "PPP" && s && s.PERANAN === "Ketua Jabatan" ? "Ketua Jabatan" : p3Jab(id)) : p3KDef(x.r)); $("p3N_" + x.r + x.i).value = ""; });
  p3Form(); $("p3PYD").value = n.PYD; p3Form();
  S.forEach(function (x) { $("p3N_" + x.r + x.i).value = ids[x.r][x.i] || ""; }); p3Form();
  $("p3Msg").textContent = ""; $("p3FH").scrollIntoView({behavior: "smooth", block: "center"});
}
function p3Reset() { P3.edit = null; p3Def(); P3.built = ""; $("p3PYD").value = ""; $("p3Pen").querySelectorAll(".p3n").forEach(function (s) { s.value = ""; }); }
function p3Clear() { p3Reset(); $("p3Msg").textContent = ""; p3Build({}); }
var P3JO = ["PENGURUSAN", "BAHASA", "MATEMATIK", "SAINS", "SAINS SOSIAL", "UNIT KAUNSELING", "PENTADBIRAN"];
function p3Jab(id) { var s = p3S(id) || {}; if (/^LUAR/i.test(s.JABATAN || "")) return "LUAR MRSM ARAU"; if (s.PERANAN === "Pengurusan Tertinggi") return "PENGURUSAN"; return String(s.JABATAN || "LAIN-LAIN").toUpperCase(); }
function p3Pk(id) { var s = p3S(id) || {}, w = String(s.JAWATAN || "").toUpperCase();
  if (s.PERANAN === "Pengurusan Tertinggi") { if (!/TIMBALAN/.test(w) && /PENGETUA/.test(w)) return 0; if (/KOKURIKULUM|KURIKULUM|AKADEMIK/.test(w)) return 1; if (/PEMBANGUNAN PELAJAR/.test(w)) return 2; if (/PEMBANGUNAN BAKAT/.test(w)) return 3; return 4; }
  return s.PERANAN === "Ketua Jabatan" ? 5 : 6; }
function p3JabN(j) { var i = P3JO.indexOf(j); return i < 0 ? 50 : i; }
function p3Rows() {
  var q = $("p3q").value.trim().toLowerCase();
  var abc = ($("p3So") || {}).value === "a";
  return p3Rek().map(function (n) { var s = p3S(n.PYD) || {}; return {n: n, nm: s.NAMA || n.PYD}; })
    .filter(function (r) { if (!q) return true; var t = [r.nm, (p3S(r.n.PYD) || {}).NO_KP].concat(p3All(r.n).map(function (id) { return p3Nm(id); })).join(" ").toLowerCase(); return t.indexOf(q) >= 0; })
    .map(function (r) { r.jb = p3Jab(r.n.PYD); r.kj = p3Pk(r.n.PYD); if (abc) r.jb = "SEMUA PYD (IKUT ABJAD)"; return r; })
    .sort(abc ? function (a, b) { return a.nm.localeCompare(b.nm, "ms"); } : function (a, b) { return p3JabN(a.jb) - p3JabN(b.jb) || a.jb.localeCompare(b.jb) || a.kj - b.kj || p3Gn(p3S(b.n.PYD)) - p3Gn(p3S(a.n.PYD)) || a.nm.localeCompare(b.nm, "ms"); });
}
function p3Copy(el) {
  var t = el.dataset.c, ok = function () { el.classList.add("ok"); setTimeout(function () { el.classList.remove("ok"); }, 900); toast("Disalin: " + t); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(ok, function () { p3Copy2(t); ok(); }); else { p3Copy2(t); ok(); }
}
function p3Copy2(t) { var a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); } catch (e) {} a.remove(); }
function p3KP(k) { return String(k || "").replace(/\D/g, ""); }
function p3Info(id) { var s = p3S(id); return s ? [s.NAMA || id, p3KP(s.NO_KP), s.GRED || "", s.JAWATAN || ""] : ["", "", "", ""]; }
function p3Cols(R) {
  var b = p3Bil(p3Y()), mx = function (r, d) { return Math.max.apply(null, [d].concat(R.map(function (x) { return p3Ids(x.n, r).length; }))); };
  var n2 = mx("PRS2", b.prs2), n3 = mx("PRS3", b.prs3), h = ["PYD", "PP"], i;
  for (i = 1; i <= n2; i++) h.push("PRS2"); for (i = 1; i <= n3; i++) h.push("PRS3");
  return {n2: n2, n3: n3, h: h, ids: function (n) { var a = p3Ids(n, "PRS2"), c = p3Ids(n, "PRS3"), o = [n.PYD, n.PPP], j; for (j = 0; j < n2; j++) o.push(a[j] || ""); for (j = 0; j < n3; j++) o.push(c[j] || ""); return o; }};
}
function p3Cell(id) {
  if (!id) return '<span class="small">—</span>';
  var v = p3Info(id);
  return v.map(function (x, i) { return x ? '<div class="cp' + (i === 0 ? " b" : "") + '" data-c="' + esc(x) + '" title="Klik untuk salin">' + esc(x) + "</div>" : '<div class="small">' + (i === 1 ? "(tiada no. KP)" : "&nbsp;") + "</div>"; }).join("");
}
function p3Tbl() {
  var R = p3Rows(), C = p3Cols(R), w = C.h.length + 3;
  $("p3H").innerHTML = "<tr><th>Bil</th>" + C.h.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "<th>Tarikh</th><th></th></tr>";
  $("p3B").innerHTML = R.map(function (r, i) { var n = r.n, cnt = R.filter(function (x) { return x.jb === r.jb; }).length;
    return (i === 0 || R[i - 1].jb !== r.jb ? '<tr><td colspan="' + w + '" style="background:var(--grnbg);color:var(--grn);font-weight:700">' + esc(r.jb) + " (" + cnt + ")</td></tr>" : "") + '<tr class="p3r"><td>' + (i + 1) + "</td>" + C.ids(n).map(function (id) { return "<td>" + p3Cell(id) + "</td>"; }).join("") + "<td>" + fd(n.TARIKH) + '</td><td style="white-space:nowrap"><button class="b2 sm" data-e="' + esc(n.ID) + '">Edit</button> <button class="b2 sm red" data-d="' + esc(n.ID) + '">Padam</button></td></tr>'; }).join("") || '<tr><td colspan="' + w + '" class="small">Belum ada rekod bagi tahun ini.</td></tr>';
}
function p3Count(skip) {
  var c = {}; p3Rek().forEach(function (n) { if (skip && n.ID === skip) return; [["PPP", 0], ["PRS2", 1], ["PRS3", 2]].forEach(function (x) { p3Ids(n, x[0]).forEach(function (id) { c[id] = c[id] || [0, 0, 0]; c[id][x[1]]++; }); }); });
  return Object.keys(c).map(function (id) { var v = c[id]; return {id: id, v: v, t: v[0] + v[1] + v[2]}; }).sort(function (a, b) { return b.t - a.t || p3Nm(a.id).localeCompare(p3Nm(b.id), "ms"); });
}
function p3AnRows() {
  // semua staf aktif MRSM Arau (termasuk yang tiada lantikan); penilai luar tidak dimasukkan
  var C = {}; p3Count().forEach(function (r) { C[r.id] = r.v; });
  var ids = p3Aktif().map(function (s) { return s.ID; }).filter(function (i) { return p3Jab(i) !== "LUAR MRSM ARAU"; });
  Object.keys(C).forEach(function (i) { if (ids.indexOf(i) < 0 && p3Jab(i) !== "LUAR MRSM ARAU") ids.push(i); }); // penilai luar MRSM tidak dikira beban
  return ids.map(function (i) { var v = C[i] || [0, 0, 0]; return {id: i, jb: p3Jab(i), v: v, p: v[1] + v[2], t: v[0] + v[1] + v[2]}; });
}
function p3Stat() {
  var A = p3AnRows(), dal = A.filter(function (r) { return r.jb !== "LUAR MRSM ARAU"; }), y = p3Y(), R = p3Rek(), tot = A.reduce(function (s, r) { return s + r.t; }, 0);
  var avg = dal.length ? dal.reduce(function (s, r) { return s + r.t; }, 0) / dal.length : 0, prs = dal.filter(function (r) { return r.p > 0; }), mxp = Math.max.apply(null, [0].concat(dal.map(function (r) { return r.p; })));
  var kos = dal.filter(function (r) { return r.t === 0; }), lb = dal.filter(function (r) { return r.t >= 5; });
  var card = function (v, l, c) { return '<div class="st" style="--c:' + c + '"><b>' + v + "</b><span>" + l + "</span></div>"; };
  $("p3AnS").innerHTML = card(R.length, "PYD " + y, "var(--ac)") + card(tot, "jumlah lantikan penilai", "#3b6fd8") + card(avg.toFixed(1), "purata lantikan / staf", "#7a52c7") + card(mxp, "PRS tertinggi seorang", "#d98a1c") + card(lb.length, "staf 5 lantikan atau lebih", "#c0392b") + card(kos.length, "staf aktif tiada lantikan", "#888");
  var D = {}; dal.forEach(function (r) { var k = Math.min(r.t, 10); D[k] = (D[k] || 0) + 1; }); var mx = Math.max.apply(null, [1].concat(Object.keys(D).map(function (k) { return D[k]; })));
  $("p3AnD").innerHTML = Object.keys(D).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return '<div style="display:flex;align-items:center;gap:8px;margin:4px 0"><span style="width:90px" class="small">' + (k === 10 ? "10 atau lebih" : k + " lantikan") + '</span><div style="flex:1;background:var(--bd);border-radius:6px;height:18px"><div style="width:' + (D[k] / mx * 100) + '%;height:18px;border-radius:6px;background:' + (k >= 5 ? "#c0392b" : k >= 4 ? "#d98a1c" : "var(--grn)") + '"></div></div><b style="width:34px;text-align:right">' + D[k] + "</b></div>"; }).join("");
  var J = {}; dal.forEach(function (r) { var j = J[r.jb] = J[r.jb] || {n: 0, t: 0, m: 0, mi: ""}; j.n++; j.t += r.t; if (r.t > j.m) { j.m = r.t; j.mi = r.id; } });
  $("p3AnJ").innerHTML = Object.keys(J).sort(function (a, b) { return p3JabN(a) - p3JabN(b) || a.localeCompare(b); }).map(function (k) { var j = J[k]; return "<tr><td>" + esc(k) + "</td><td>" + j.n + "</td><td>" + j.t + "</td><td>" + (j.t / j.n).toFixed(1) + '</td><td class="small">' + j.m + (j.mi ? " (" + esc(p3Nm(j.mi)) + ")" : "") + "</td></tr>"; }).join("");
  p3PpRen();
  var f0 = $("p3AnF").value, JL = uniq(A.map(function (r) { return r.jb; })).sort(function (a, b) { return p3JabN(a) - p3JabN(b) || a.localeCompare(b); });
  $("p3AnF").innerHTML = '<option value="">Semua jabatan</option>' + JL.map(function (j) { return '<option value="' + esc(j) + '">' + esc(j) + "</option>"; }).join(""); $("p3AnF").value = JL.indexOf(f0) >= 0 ? f0 : "";
  var L = p3AnList();
  $("p3SB").innerHTML = L.map(function (r) { return "<tr><td>" + esc(p3Nm(r.id, 1)) + '</td><td class="small">' + esc(r.jb) + "</td><td>" + r.v[0] + "</td><td>" + r.v[1] + "</td><td>" + r.v[2] + "</td><td>" + r.p + "</td><td><b>" + r.t + "</b></td><td>" + (r.t >= 5 ? '<span class="tag t-bad">' + (r.v[0] >= 5 && r.p < 5 ? "Ramai seliaan (PPP)" : "Amaran: " + r.t + " lantikan") + "</span>" : r.t >= 4 ? '<span class="tag t-amb">Hampir had</span>' : r.t === 0 ? '<span class="tag t-mut">Tiada lantikan</span>' : "") + "</td></tr>"; }).join("") || '<tr><td colspan="8" class="small">Tiada data.</td></tr>';
}
function p3AnList() {
  var f = $("p3AnF").value, o = $("p3AnO").value;
  return p3AnRows().filter(function (r) { return !f || r.jb === f; }).sort(function (a, b) { return o === "g" ? (p3JabN(a.jb) - p3JabN(b.jb) || a.jb.localeCompare(b.jb) || p3Pk(a.id) - p3Pk(b.id) || p3Gn(p3S(b.id)) - p3Gn(p3S(a.id)) || p3Nm(a.id).localeCompare(p3Nm(b.id))) : o === "n" ? p3Nm(a.id).localeCompare(p3Nm(b.id)) : o === "p" ? (b.p - a.p || b.t - a.t) : (b.t - a.t || b.p - a.p) || p3Nm(a.id).localeCompare(p3Nm(b.id)); });
}
$("p3AnF").onchange = p3Stat; $("p3AnO").onchange = p3Stat;
function p3AnRep(all) {
  // Format ikut template ANALISIS pengguna: NO, JABATAN, NAMA, JAWATAN, PYD, PPP, PRS2 (setiap ruang), PRS3 (setiap ruang), JUMLAH
  var R = p3Rows(), C = p3Cols(R), n2 = C.n2, n3 = C.n3, cnt = {}, i;
  R.forEach(function (r) { C.ids(r.n).forEach(function (id, k) { if (!id) return; var c = cnt[id] = cnt[id] || new Array(2 + n2 + n3).fill(0); c[k]++; }); });
  var L = all ? p3AnRows() : p3AnList(), seen = {}, ord = [];
  R.forEach(function (r) { if (!seen[r.n.PYD]) { seen[r.n.PYD] = 1; ord.push(r.n.PYD); } });
  if (all) { L.forEach(function (r) { if (!seen[r.id]) { seen[r.id] = 1; ord.push(r.id); } }); } else ord = L.map(function (r) { return r.id; });
  ord = ord.filter(function (id) { return p3Jab(id) !== "LUAR MRSM ARAU"; });
  var H = ["NO.", "JABATAN", "NAMA", "JAWATAN", "PYD", "PPP"], hc = ["404040", "404040", "404040", "404040", "404040", "2F5597"];
  for (i = 1; i <= n2; i++) { H.push(n2 > 1 ? "PRS2 (" + i + ")" : "PRS2"); hc.push("ED7D31"); }
  for (i = 1; i <= n3; i++) { H.push(n3 > 1 ? "PRS3 (" + i + ")" : "PRS3"); hc.push("548235"); }
  H.push("JUMLAH PENILAI"); hc.push("9DC3E6");
  var xr = ord.map(function (id, k) { var s = p3S(id) || {}, c = cnt[id] || new Array(2 + n2 + n3).fill(0), t = c.slice(1).reduce(function (a, b) { return a + b; }, 0);
    return [k + 1, p3Jab(id), p3Nm(id), s.JAWATAN || ""].concat(c, [t]); });
  return {sheet: "ANALISIS", title: "ANALISIS BEBAN PENILAI P3P TAHUN " + p3Y(), sub: R.length + " PYD · " + n2 + " PRS2 dan " + n3 + " PRS3 setiap PYD · Jumlah penilai = PPP + PRS2 + PRS3", xh: H, xr: xr, hcol: hc, tcol: H.length - 1, num: 4, filter: true,
    cols: [{wch: 5}, {wch: 16}, {wch: 40}, {wch: 34}].concat(H.slice(4).map(function () { return {wch: 9}; }))};
}
$("p3AnX").onclick = function () { doXls(p3AnRep()); };
function p3Selesai(n) { return /^(Y|YA|SELESAI|TRUE|1)$/i.test(String(n.SELESAI || n.STATUS || "").trim()); } // status selesai (akan diisi kemudian)
function p3PpRows() {
  var R = p3Rek(), P = {}; R.forEach(function (n) { if (!n.PPP) return; var x = P[n.PPP] = P[n.PPP] || {id: n.PPP, n: 0, s: 0}; x.n++; if (p3Selesai(n)) x.s++; });
  return {tot: R.length, L: Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return b.n - a.n || p3Nm(a.id).localeCompare(p3Nm(b.id), "ms"); })};
}
function p3PpRen() {
  var D = p3PpRows(), bar = function (v, c) { return '<div style="display:flex;align-items:center;gap:8px"><span style="min-width:44px">' + v.toFixed(1) + '%</span><div style="flex:1;height:6px;background:#e5e7e2;border-radius:3px"><i style="display:block;height:6px;border-radius:3px;background:' + c + ";width:" + Math.min(100, v) + '%"></i></div></div>'; };
  var mx = D.L.length ? D.L[0].n : 1;
  $("p3PpB").innerHTML = D.L.map(function (x, i) { var b = x.n - x.s, kp = x.n ? 100 * x.s / x.n : 0, bh = D.tot ? 100 * x.n / D.tot : 0;
    return "<tr><td>" + (i + 1) + "</td><td><b>" + esc(p3Nm(x.id)) + "</b></td><td>" + x.n + '</td><td style="color:var(--grn)">' + x.s + '</td><td style="color:#c77700">' + b + "</td><td>" + bar(kp, "#2e8b57") + '</td><td><div style="display:flex;align-items:center;gap:8px"><span style="min-width:44px">' + bh.toFixed(1) + '%</span><div style="flex:1;height:6px;background:#e5e7e2;border-radius:3px"><i style="display:block;height:6px;border-radius:3px;background:#d98a1c;width:' + Math.round(100 * x.n / mx) + '%"></i></div></div></td></tr>'; }).join("") ||
    '<tr><td colspan="7" class="small">Tiada rekod tahun ini.</td></tr>';
}
$("p3PpX").onclick = function () { var D = p3PpRows();
  doXls({sheet: "ANALISIS PP", title: "ANALISIS MENGIKUT PP - P3P TAHUN " + p3Y(), sub: D.tot + " PYD · " + D.L.length + " PP", xh: ["RANKING", "NAMA PP", "JUMLAH PYD", "SELESAI SEMUA", "BELUM SELESAI", "KEMAJUAN (%)", "BAHAGIAN BEBAN (%)"],
    xr: D.L.map(function (x, i) { return [i + 1, p3Nm(x.id), x.n, x.s, x.n - x.s, +(x.n ? 100 * x.s / x.n : 0).toFixed(1), +(D.tot ? 100 * x.n / D.tot : 0).toFixed(1)]; }), filter: true}); };
function p3Belum() {
  var done = {}; p3Rek().forEach(function (n) { done[n.PYD] = 1; });
  var L = p3Aktif().filter(function (s) { return !done[s.ID]; }).sort(function (a, b) { return a.NAMA.localeCompare(b.NAMA, "ms"); });
  $("p3BlH").textContent = "Belum selesai " + p3Y() + " (" + L.length + " orang)";
  $("p3BlB").innerHTML = L.map(function (s, i) { return "<tr><td>" + (i + 1) + "</td><td>" + esc(s.NAMA) + "</td><td>" + esc(s.GRED) + "</td><td>" + esc(s.KATEGORI) + "</td><td>" + esc(s.JABATAN) + '</td><td><button class="b2 sm" data-p="' + esc(s.ID) + '">Daftar</button></td></tr>'; }).join("") || '<tr><td colspan="6" class="small">Semua sudah selesai.</td></tr>';
  $("p3Bl").classList.remove("hide");
}
function p3Staf() {
  var q = $("p3sq").value.trim().toLowerCase(), k = $("p3sK").value, st = $("p3sS").value, jf = $("p3sJ").value;
  var js = uniq(P3.staf.map(function (s) { return p3Jab(s.ID); })).sort(function (a, b) { return p3JabN(a) - p3JabN(b) || a.localeCompare(b); });
  var jv = jf; $("p3sJ").innerHTML = '<option value="">Semua</option>' + js.map(function (j) { return '<option value="' + esc(j) + '">' + esc(j) + "</option>"; }).join(""); $("p3sJ").value = jv;
  var L = P3.staf.filter(function (s) { return (!k || s.KATEGORI === k) && (st ? (s.STATUS || "Aktif") === st : s.STATUS !== "Dipadam") && (!jf || p3Jab(s.ID) === jf) && (!q || [s.NAMA, s.NO_KP, s.GRED, s.JABATAN, s.JAWATAN, s.PERANAN].join(" ").toLowerCase().indexOf(q) >= 0); })
    .map(function (s) { return {s: s, j: p3Jab(s.ID), r: p3Pk(s.ID)}; })
    .sort(function (a, b) { return p3JabN(a.j) - p3JabN(b.j) || a.j.localeCompare(b.j) || a.r - b.r || p3Gn(b.s) - p3Gn(a.s) || a.s.NAMA.localeCompare(b.s.NAMA, "ms"); });
  $("p3sB").innerHTML = L.map(function (x, i) { var s = x.s, ak = !p3Off(s), dp = s.STATUS === "Dipadam", n = L.filter(function (y) { return y.j === x.j; }).length;
    return (i === 0 || L[i - 1].j !== x.j ? '<tr><td colspan="9" style="background:var(--grnbg);color:var(--grn);font-weight:700">' + esc(x.j) + " (" + n + ")</td></tr>" : "") +
      "<tr><td>" + esc(s.NAMA) + '</td><td style="white-space:nowrap">' + (s.NO_KP ? esc(s.NO_KP) : '<span class="small">belum diisi</span>') + "</td><td>" + esc(s.GRED) + "</td><td>" + esc(s.KATEGORI) + "</td><td>" + esc(s.PERANAN) + "</td><td>" + esc(s.JABATAN) + "</td><td>" + (ak ? '<span class="tag t-ok">Aktif</span>' : dp ? '<span class="tag t-bad">Dipadam</span>' : '<span class="tag t-mut">Tidak aktif</span>') + '</td><td style="white-space:nowrap"><button class="b2 sm" data-se="' + esc(s.ID) + '">Edit</button> <button class="b2 sm" data-st="' + esc(s.ID) + '">' + (ak ? "Nyahaktif" : dp ? "Pulihkan" : "Aktifkan") + "</button>" + (dp ? "" : ' <button class="b2 sm red" data-sx="' + esc(s.ID) + '">Padam</button>') + "</td></tr>"; }).join("") || '<tr><td colspan="8" class="small">Tiada rekod.</td></tr>';
  $("p3sCnt").textContent = L.length + " orang";
}

function p3sReset() { P3.sEdit = null; $("p3SH").textContent = "Tambah staf / guru"; ["p3sNama", "p3sKp", "p3sGred", "p3sJw", "p3sJb"].forEach(function (x) { $(x).value = ""; }); $("p3sKat").value = "Guru"; $("p3sPer").value = ""; $("p3sSt").value = "Aktif"; $("p3sCan").classList.add("hide"); $("p3sMsg").textContent = ""; }
function p3sData(s) { return {ID: s.ID, NAMA: s.NAMA, NO_KP: s.NO_KP, GRED: s.GRED, KATEGORI: s.KATEGORI, PERANAN: s.PERANAN, JAWATAN: s.JAWATAN, JABATAN: s.JABATAN, STATUS: s.STATUS}; }
$("p3Y").onchange = function () { try { localStorage.setItem("p3Y", $("p3Y").value); } catch (e) {} p3Reset(); $("p3Msg").textContent = ""; $("p3Bl").classList.add("hide"); rP3p(); };

/* Peraturan pemilihan penilai (MRSM Arau):
   PRS2 = jabatan sama dengan PYD, gred setara (paling hampir).
   PRS3 = pegawai bawah seliaan: jabatan sama, utamakan gred LEBIH RENDAH dari PYD (gred sama hanya jika tiada yang lebih rendah, cth N1/H1), bukan KJ / pengurusan
          (kecuali PYD sendiri KJ / pengurusan); PYD gred DG9 dipilih daripada pelaksana (staf pentadbiran) gred 2 hingga 6.
   Staf sokongan dinilai sesama staf; Pengurusan Tertinggi sesama pengurusan / ketua jabatan. */
function p3Gn(s) { var m = /(\d+)/.exec((s && s.GRED) || ""); return m ? +m[1] : 0; }
function p3PT(s) { return s && (s.PERANAN === "Pengurusan Tertinggi"); }
function p3Pool(pyd, role) {
  var P = p3S(pyd) || {}, A = p3Aktif().filter(function (s) { return s.ID !== pyd; });
  if (p3PT(P)) return role === "PRS2" ? A.filter(p3PT) : A.filter(function (s) { return s.PERANAN === "Ketua Jabatan"; });
  var le = function (s) { return p3Gn(s) <= p3Gn(P); };
  if (P.KATEGORI === "Staf") { var st = A.filter(function (s) { return s.KATEGORI === "Staf" && !p3PT(s) && (role === "PRS2" || le(s)); });
    if (role === "PRS2") { var jw = function (s) { return String(s.JAWATAN || "").toUpperCase().replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim(); }, sj2 = st.filter(function (s) { return jw(s) === jw(P); }); if (sj2.length) return sj2; } // PRS2 staf: jawatan sama (cth pemandu dinilai pemandu)
    if (role === "PRS3" && p3Gn(P) >= 5) { var g2 = st.filter(function (s) { return p3Gn(s) === 2; }); if (g2.length) return g2; } // staf gred 5/6: PRS3 dari gred 2 (pengguna)
    return st; }
  var guru = A.filter(function (s) { return s.KATEGORI === "Guru" && !p3PT(s); });
  if (role === "PRS2") { var sj = guru.filter(function (s) { return s.JABATAN === P.JABATAN; }), g = p3Gn(P), md = Math.min.apply(null, sj.map(function (s) { return Math.abs(p3Gn(s) - g); }));
    return sj.filter(function (s) { return Math.abs(p3Gn(s) - g) === md; }).concat(sj.filter(function (s) { return Math.abs(p3Gn(s) - g) !== md; })); }
  // PRS3 guru DG9 (Lampiran 3C pekeliling): pelaksana gred 7/6/5/3/2, ditambah N1 atas keputusan maktab
  if (p3Gn(P) === 9 && P.PERANAN !== "Ketua Jabatan") { var pl = A.filter(function (s) { return s.KATEGORI === "Staf" && !p3PT(s) && ((p3Gn(s) >= 2 && p3Gn(s) <= 7) || /^N\s*1\b/i.test(s.GRED || "")); }); // + N1 (keputusan pengguna 16 Dis)
    // utamakan pelaksana yang berurusan dengan PYD (pengguna): guru Sains -> pembantu makmal; guru Kemahiran Hidup -> jurutera/bengkel
    var rel = /SAINS$/.test(String(P.JABATAN || "").toUpperCase()) ? /MAKMAL/ : /KEMAHIRAN HIDUP/.test(String(P.JAWATAN || "").toUpperCase()) ? /JURUTERA|BENGKEL/ : null;
    if (rel) { var pr = pl.filter(function (s) { return rel.test(String(s.JAWATAN || "").toUpperCase()); }); if (pr.length) return pr; }
    if (pl.length) return pl; }
  // PRS3 guru lain (pengguna 15 Dis): jabatan sama, gred lebih rendah (gred 10/9), bukan KJ
  var sj3 = guru.filter(function (s) { return s.JABATAN === P.JABATAN && le(s) && s.PERANAN !== "Ketua Jabatan"; }); if (sj3.length) return sj3;
  var kj = P.PERANAN === "Ketua Jabatan";
  return guru.filter(function (s) { return le(s) && (kj || s.PERANAN !== "Ketua Jabatan"); });
}
function p3Beban(y, skip) { var l = {}; P3.nilai.forEach(function (n) { if (+n.TAHUN === y && n.ID !== skip) p3LoadAdd(l, n); }); return l; }
function p3LoadAdd(l, n) { // beban keseluruhan + beban ikut peranan (PRS2:/PRS3:) supaya setiap orang dapat 1 PRS2 dan 1 PRS3
  p3All(n).forEach(function (i) { l[i] = (l[i] || 0) + 1; }); ["PRS2", "PRS3"].forEach(function (r) { p3Ids(n, r).forEach(function (i) { l[r + ":" + i] = (l[r + ":" + i] || 0) + 1; }); }); }
function p3Auto(pyd, ppp, k2, k3, pref, load) {
  // pilih k2 PRS2 dan k3 PRS3 ikut peraturan; utamakan nama tahun lepas (pref) dan beban paling rendah
  var ex = [pyd, ppp], take = function (role, k) {
    var pool = p3Pool(pyd, role).map(function (s) { return s.ID; }).filter(function (i) { return ex.indexOf(i) < 0; }), o = [], first = pool;
    if (role === "PRS2" && pool.length) { var g = p3Gn(p3S(pyd)), d0 = Math.abs(p3Gn(p3S(pool[0])) - g), best = pool.filter(function (i) { return Math.abs(p3Gn(p3S(i)) - g) === d0; }); if (best.length >= k) first = best; }
    var c = first.filter(function (i) { return ex.indexOf(i) < 0; });
    // PRS3: pada beban sama, utamakan gred paling hampir PYD (gred tinggi hanya layak untuk PYD gred tinggi, jadi beban seimbang)
    var sc = function (i) { return (load[role + ":" + i] || 0) * 2 + (load[i] || 0) * .3 - ((pref || []).indexOf(i) >= 0 ? .3 : 0) + gd(i) + Math.random() * .3; };
    var gp = p3Gn(p3S(pyd)), gd = function (i) { var gi = p3Gn(p3S(i)); return role === "PRS3" ? Math.abs(gp - gi) * .08 + (gi >= gp ? 5 : 0) : 0; }; // PRS3 gred sama hanya jika tiada gred lebih rendah
    while (o.length < k && c.length) { c.sort(function (a, b) { return sc(a) - sc(b); });
      var i = c.shift(); o.push(i); ex.push(i); load[i] = (load[i] || 0) + 1; load[role + ":" + i] = (load[role + ":" + i] || 0) + 1; }
    return o; };
  return {PRS2: take("PRS2", k2), PRS3: take("PRS3", k3)};
}
$("p3Gen").onclick = async function () {
  var y = p3Y(), py = y - 1, b = p3Bil(y), act = {}, cur = {}, load = {};
  P3.staf.forEach(function (s) { act[s.ID] = s.STATUS !== "Dipadam" && (s.STATUS !== "Tidak Aktif" || /^X/.test(s.ID)); });
  P3.nilai.forEach(function (n) { if (+n.TAHUN === y) { cur[n.PYD] = 1; p3LoadAdd(load, n); } });
  var prev = P3.nilai.filter(function (n) { return +n.TAHUN === py && !cur[n.PYD] && act[n.PYD] && !p3Off(P3.staf.find(function (s) { return s.ID === n.PYD; })); });
  if (!prev.length) { toast(P3.nilai.some(function (n) { return +n.TAHUN === py; }) ? "Semua PYD " + py + " sudah ada rekod " + y + "." : "Tiada rekod tahun " + py + " untuk dijadikan asas."); return; }
  if (!confirm("Jana " + prev.length + " rekod tahun " + y + " daripada susunan " + py + "?\n\nPPP dikekalkan. " + b.prs2 + " PRS2 dan " + b.prs3 + " PRS3 dipilih daripada penilai " + py + " orang itu, diagihkan supaya beban seimbang. Rekod sedia ada " + y + " tidak diubah.")) return;
  prev.forEach(function (n) { load[n.PPP] = (load[n.PPP] || 0) + 1; });
  var kat = function (i) { var s = p3S(i) || {}; return s.PERANAN || s.KATEGORI || ""; };
  var rows = prev.map(function (n) {
    var r = p3Auto(n.PYD, n.PPP, b.prs2, b.prs3, p3Ids(n, "PRS2").concat(p3Ids(n, "PRS3")), load);
    return {TAHUN: y, PYD: n.PYD, PPP: n.PPP, PPP_KAT: n.PPP_KAT || kat(n.PPP), PRS2: r.PRS2.join(","), PRS2_KAT: r.PRS2.map(kat).join(","), PRS3: r.PRS3.join(","), PRS3_KAT: r.PRS3.map(kat).join(",")};
  }).filter(function (r) { return r.PRS2; });
  $("p3Gen").disabled = true;
  var made = 0;
  try { for (var i = 0; i < rows.length; i += 12) { $("p3Info").textContent = "Menjana " + Math.min(i + 12, rows.length) + " / " + rows.length + "..."; var j = await call("p3pBulk", {rows: rows.slice(i, i + 12)}); P3.nilai = P3.nilai.concat(j.rows || []); made += (j.rows || []).length; }
    var sk = prev.filter(function (n) { return !rows.some(function (r) { return r.PYD === n.PYD; }); }).map(function (n) { return p3Nm(n.PYD); });
    toast(made + " rekod " + y + " dijana." + (sk.length ? " Tidak cukup calon PRS2 sejabatan untuk: " + sk.join(", ") + ". Sila daftar sendiri." : " Semak dan Edit mana yang perlu.")); } catch (x) { toast(x.message + " (" + made + " rekod sempat disimpan)"); }
  $("p3Info").textContent = "Data P3P disimpan dalam Google Sheet berasingan."; rP3p();
  $("p3Gen").disabled = false;
};
$("p3Re").onclick = function () { P3.ok = false; P3.err = 0; p3Load(); };
$("p3SetB").onclick = async function () {
  var y = p3Y(), d = {TAHUN: y, BIL_PRS2: +$("p3B2").value, BIL_PRS3: +$("p3B3").value};
  try { await call("p3pSet", {data: d}); P3.tetapan = P3.tetapan.filter(function (t) { return +t.TAHUN !== y; }).concat([d]); if (!P3.edit) { p3Def(); P3.built = ""; } rP3p(); toast("Tetapan " + y + ": " + d.BIL_PRS2 + " PRS2, maksimum " + d.BIL_PRS3 + " PRS3."); } catch (x) { toast(x.message); }
};
$("p3Tabs").onclick = function (e) { var b = e.target.closest("button"); if (b) { P3.tab = b.dataset.t; rP3p(); } };
$("p3Stats").onclick = function (e) { var c = e.target.closest(".st"); if (c && c.dataset.s === "bl") p3Belum(); if (c && c.dataset.s === "ok") { P3.tab = "rek"; rP3p(); $("p3B").scrollIntoView({behavior: "smooth"}); } };
$("p3BlX").onclick = function () { $("p3Bl").classList.add("hide"); };
$("p3BlB").onclick = function (e) { var b = e.target.closest("[data-p]"); if (!b) return; P3.tab = "rek"; p3Reset(); $("p3PK").value = ""; rP3p(); $("p3PYD").value = b.dataset.p; p3Form(); $("p3FH").scrollIntoView({behavior: "smooth", block: "center"}); };
$("p3PK").onchange = p3Form; $("p3PYD").onchange = function () { var py = $("p3PYD").value; if (py) $("p3Pen").querySelectorAll('select[id^="p3K_PRS2"]').forEach(function (k) { var n = $(k.id.replace("p3K_", "p3N_")); if (!n.value) p3KSet(k, p3Jab(py)); }); p3Form(); }; $("p3Pen").onchange = function (e) {
  var t = e.target; if (t.value !== "__luar") return p3Form();
  t.value = ""; P3.lx = t.id.replace("p3N_", ""); var r = P3.lx.replace(/\d+$/, ""), i = +P3.lx.replace(/^\D+/, "");
  $("p3lH").textContent = "Tambah penilai luar baharu untuk " + (r === "PPP" ? "PPP" : r + " (" + (i + 1) + ")");
  ["p3lNama", "p3lKp", "p3lGred", "p3lJw"].forEach(function (x) { $(x).value = ""; }); $("p3lMsg").textContent = "";
  $("p3Lx").classList.remove("hide"); $("p3lNama").focus();
};
$("p3lCan").onclick = function () { $("p3Lx").classList.add("hide"); P3.lx = null; };
$("p3lSave").onclick = async function () {
  var m = $("p3lMsg"), kp = $("p3lKp").value.replace(/\D/g, ""), k = P3.lx;
  var d = {ID: "", NAMA: $("p3lNama").value.trim(), NO_KP: kp, GRED: $("p3lGred").value.trim(), KATEGORI: "Staf", PERANAN: "", JAWATAN: $("p3lJw").value.trim(), JABATAN: "LUAR MRSM ARAU", STATUS: "Tidak Aktif"};
  if (!d.NAMA) { m.textContent = "Nama wajib diisi."; return; }
  if (kp && kp.length !== 12) { m.textContent = "No. KP mesti 12 digit."; return; }
  m.textContent = "Menyimpan..."; $("p3lSave").disabled = true;
  try {
    var j = await call("p3pStaf", {data: d});
    P3.staf.push({ID: j.id, NAMA: d.NAMA.toUpperCase(), NO_KP: kp ? kp.slice(0, 6) + "-" + kp.slice(6, 8) + "-" + kp.slice(8) : "", GRED: d.GRED.toUpperCase(), KATEGORI: d.KATEGORI, PERANAN: "", JAWATAN: d.JAWATAN, JABATAN: d.JABATAN, STATUS: d.STATUS});
    $("p3Lx").classList.add("hide"); P3.lx = null;
    if (k && $("p3K_" + k)) { p3KSet($("p3K_" + k), "LUAR MRSM ARAU"); p3Form(); $("p3N_" + k).value = j.id; p3Form(); }
    toast(d.NAMA.toUpperCase() + " ditambah. Tekan Simpan rekod untuk simpan penilaian.");
  } catch (x) { m.textContent = x.message; }
  $("p3lSave").disabled = false;
};
function p3Shift(r, i) {
  // buang ruang r ke-i dan anjak nilai di bawahnya ke atas
  var n = r === "PRS2" ? P3.n2 : P3.n3, keep = {};
  $("p3Pen").querySelectorAll("select").forEach(function (s) { keep[s.id] = s.value; });
  for (var j = i; j < n - 1; j++) { keep["p3K_" + r + j] = keep["p3K_" + r + (j + 1)]; keep["p3N_" + r + j] = keep["p3N_" + r + (j + 1)]; }
  delete keep["p3K_" + r + (n - 1)]; delete keep["p3N_" + r + (n - 1)];
  if (r === "PRS2") P3.n2--; else P3.n3--;
  P3.built = ""; p3Build(keep);
}
$("p3Pen").onclick = function (e) {
  var b = e.target.closest("button"); if (!b) return;
  if (b.id === "p3Add2" && P3.n2 < 5) { P3.n2++; P3.built = ""; p3Build(); }
  else if (b.id === "p3Add3" && P3.n3 < 5) { P3.n3++; P3.built = ""; p3Build(); }
  else if (b.dataset.del) { var m = /^(PRS2|PRS3)(\d)$/.exec(b.dataset.del); if (m) p3Shift(m[1], +m[2]); }
};
$("p3Clr").onclick = p3Clear;
$("p3Rnd").onclick = function () {
  var pyd = $("p3PYD").value, ppp = $("p3N_PPP0").value, m = $("p3Msg"); m.className = "msg";
  if (!pyd) { m.textContent = "Pilih PYD dahulu."; return; }
  var ed = P3.edit && P3.edit.PYD === pyd ? P3.edit.ID : (p3Rek().find(function (n) { return n.PYD === pyd; }) || {}).ID;
  var r = p3Auto(pyd, ppp, P3.n2, P3.n3, [], p3Beban(p3Y(), ed)), kat = function (i) { var s = p3S(i) || {}; return s.PERANAN || s.KATEGORI || "Guru"; };
  var keep = {p3K_PPP0: $("p3K_PPP0").value, p3N_PPP0: ppp};
  r.PRS2.forEach(function (i, x) { keep["p3K_PRS2" + x] = p3Jab(i); keep["p3N_PRS2" + x] = i; });
  r.PRS3.forEach(function (i, x) { keep["p3K_PRS3" + x] = p3Jab(i); keep["p3N_PRS3" + x] = i; });
  P3.built = ""; p3Build(keep);
  if (r.PRS2.length < P3.n2 || r.PRS3.length < P3.n3) { m.textContent = "Tidak cukup calon ikut peraturan (contohnya tiada rakan sejabatan). Sila pilih sendiri ruang yang kosong."; return; }
  m.className = "msg ok"; m.textContent = "Penilai dipilih secara rawak ikut peraturan. Tekan lagi untuk pilihan lain, atau Simpan rekod.";
};
$("p3q").oninput = p3Tbl; $("p3So").onchange = p3Tbl;
$("p3Save").onclick = async function () {
  var S = p3Slots(), g = function (r, p) { return S.filter(function (x) { return x.r === r; }).map(function (x) { return $(p + x.r + x.i).value; }); };
  var d = {TAHUN: p3Y(), PYD: $("p3PYD").value, PPP: $("p3N_PPP0").value, PPP_KAT: p3KatOf($("p3N_PPP0").value), PRS2: g("PRS2", "p3N_"), PRS3: g("PRS3", "p3N_")}, m = $("p3Msg");
  d.PRS2_KAT = d.PRS2.map(p3KatOf); d.PRS3_KAT = d.PRS3.map(p3KatOf);
  m.className = "msg";
  if (!d.PYD) { m.textContent = "Pilih nama PYD."; return; }
  if (!d.PPP) { m.textContent = "PPP wajib dipilih."; return; }
  if (d.PRS2.some(function (x) { return !x; })) { m.textContent = "Sila isi semua ruang PRS2, atau buang ruang PRS2 yang tidak perlu."; return; }
  var p = [d.PPP].concat(d.PRS2, d.PRS3).filter(Boolean);
  if (p.length !== new Set(p).size) { m.textContent = "Penilai yang sama tidak boleh dipilih lebih dari sekali."; return; }
  var ada = p3Rek().find(function (n) { return n.PYD === d.PYD; });
  if (ada && (!P3.edit || P3.edit.ID !== ada.ID) && !confirm(p3Nm(d.PYD) + " sudah ada rekod tahun " + d.TAHUN + ". Ganti dengan penilai baharu?")) return;
  var cnt = p3Count(ada && ada.ID), over = p.filter(function (id) { var c = cnt.find(function (r) { return r.id === id; }); return (c ? c.t : 0) + 1 >= 5; });
  if (over.length && !confirm("Amaran: " + over.map(function (id) { return p3Nm(id); }).join(", ") + " akan mencapai 5 lantikan atau lebih. Teruskan?")) return;
  $("p3Save").disabled = true; m.textContent = "Menyimpan...";
  try {
    var j = await call("p3pSave", {data: d}), ix = P3.nilai.findIndex(function (n) { return n.ID === j.id; });
    if (ix >= 0) P3.nilai[ix] = j.row; else P3.nilai.push(j.row);
    m.className = "msg ok"; m.textContent = "Rekod " + p3Nm(d.PYD) + " disimpan."; p3Reset(); rP3p();
  } catch (e) { m.textContent = e.message; }
  $("p3Save").disabled = false;
};
$("p3B").onclick = async function (e) {
  var c = e.target.closest(".cp"); if (c) { p3Copy(c); return; }
  var b = e.target.closest("button"); if (!b) return;
  var n = P3.nilai.find(function (x) { return x.ID === (b.dataset.e || b.dataset.d); }); if (!n) return;
  if (b.dataset.e) return p3Fill(n);
  if (!confirm("Padam rekod penilaian " + p3Nm(n.PYD) + " (" + n.TAHUN + ")?")) return;
  try { await call("p3pDel", {id: n.ID}); P3.nilai = P3.nilai.filter(function (x) { return x.ID !== n.ID; }); if (P3.edit && P3.edit.ID === n.ID) p3Clear(); rP3p(); toast("Rekod dipadam."); } catch (x) { toast(x.message); }
};
function p3Report() {
  var R = p3Rows(), y = p3Y(), C = p3Cols(R), H = ["BIL"].concat(C.h), aoa = [], mg = [], jb = [], gr = [], bk = [], out = "", k = 0;
  R.forEach(function (r) { if (jb.indexOf(r.jb) < 0) jb.push(r.jb); });
  var t = "SENARAI PENILAI P3P NILAI SEPUNYA TAHUN " + y;
  aoa.push([t]); aoa.push(["Jumlah PYD: " + R.length]); aoa.push([]); aoa.push(H);
  jb.forEach(function (j) { var G = R.filter(function (r) { return r.jb === j; });
    aoa.push([j + " (" + G.length + " orang)"]); gr.push(aoa.length - 1); mg.push({s: {r: aoa.length - 1, c: 0}, e: {r: aoa.length - 1, c: H.length - 1}});
    var rows = "";
    G.forEach(function (r) { k++; var I = C.ids(r.n).map(p3Info), st = aoa.length;
      for (var l = 0; l < 4; l++) aoa.push([l === 0 ? k : ""].concat(I.map(function (v) { return v[l]; })));
      mg.push({s: {r: st, c: 0}, e: {r: st + 3, c: 0}}); bk.push([st, st + 3]);
      rows += '<tr><td style="text-align:center;vertical-align:middle">' + k + "</td>" + I.map(function (v) { return v[0] ? "<td><b>" + esc(v[0]) + "</b><br>" + esc(v[1]) + "<br>" + esc(v[2]) + "<br>" + esc(v[3]) + "</td>" : "<td>-</td>"; }).join("") + "</tr>"; });
    out += "<h3>" + esc(j) + " (" + G.length + " orang)</h3><table><thead><tr>" + H.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" + rows + "</tbody></table>"; });
  return {title: t, sub: "Jumlah PYD: " + R.length + " · Susunan: Nama / No. KP / Gred / Jawatan", xh: H, xr: [], aoa: aoa, merges: mg, hdr: 3, grp: gr, blk: bk,
    cols: H.map(function (h, i) { return {wch: i === 0 ? 5 : 38}; }), html: out};
}
$("p3Prn").onclick = function () { var r = p3Report(); preview(paper(r.title, r.sub, r.html)); };
$("p3Xls").onclick = function () { var r = p3Report(); r.sheet = "Senarai Penilai"; r.extra = [p3AnRep(true)]; doXls(r); };
$("p3sq").oninput = p3Staf; $("p3sJ").onchange = p3Staf; $("p3sK").onchange = p3Staf; $("p3sS").onchange = p3Staf;
$("p3sCan").onclick = p3sReset;
$("p3sB").onclick = async function (e) {
  var b = e.target.closest("button"); if (!b) return;
  var s = p3S(b.dataset.se || b.dataset.st || b.dataset.sx); if (!s) return;
  if (b.dataset.sx) {
    var y = p3Y(), nP = 0, nN = 0, nL = 0;
    P3.nilai.forEach(function (n) { var a = p3All(n).concat([n.PYD]); if (a.indexOf(s.ID) < 0) return; if (Number(n.TAHUN) < Number(y)) nL++; else if (n.PYD === s.ID) nP++; else nN++; });
    if (!confirm("Padam " + s.NAMA + "?\n\n• Nama dia akan dikosongkan dari " + nN + " rekod penilaian tahun " + y + " dan ke atas" + (nP ? "\n• Rekod dia sebagai PYD tahun " + y + " ke atas akan dipadam" : "") + (nL ? "\n• Rekod tahun sebelum " + y + " tidak diusik (nama dia masih keluar dalam rekod lama tu)" : "") + "\n• Nama dia hilang dari senarai staf dan senarai pilihan penilai" + "\n\nLepas padam, sila isi semula penilai yang kosong.")) return;
    try { var j = await call("p3pStafDel", {id: s.ID, tahun: y}); toast(s.NAMA + " dipadam. " + j.kosong + " rekod dikosongkan" + (j.buang ? ", " + j.buang + " rekod PYD dipadam" : "") + "."); if (P3.sEdit && P3.sEdit.ID === s.ID) p3sReset(); P3.ok = false; await p3Load(); }
    catch (x) { toast(x.message === "bad" ? "Apps Script belum dikemas kini. Tampal Code.gs baharu dan Deploy > New version." : x.message); }
    return;
  }
  if (b.dataset.se) { P3.sEdit = s; $("p3SH").textContent = "Edit: " + s.NAMA; $("p3sNama").value = s.NAMA; $("p3sKp").value = s.NO_KP || ""; $("p3sGred").value = s.GRED || ""; $("p3sKat").value = s.KATEGORI || "Guru"; $("p3sPer").value = s.PERANAN || ""; $("p3sSt").value = s.STATUS || "Aktif"; $("p3sJw").value = s.JAWATAN || ""; $("p3sJb").value = s.JABATAN || ""; $("p3sCan").classList.remove("hide"); $("p3sMsg").textContent = ""; $("p3SH").scrollIntoView({behavior: "smooth", block: "center"}); return; }
  var d = p3sData(s); d.STATUS = p3Off(s) ? "Aktif" : "Tidak Aktif";
  try { await call("p3pStaf", {data: d}); s.STATUS = d.STATUS; rP3p(); } catch (x) { toast(x.message); }
};
$("p3sSave").onclick = async function () {
  var m = $("p3sMsg"), kp = $("p3sKp").value.replace(/\D/g, "");
  var d = {ID: P3.sEdit ? P3.sEdit.ID : "", NAMA: $("p3sNama").value.trim(), NO_KP: kp, GRED: $("p3sGred").value.trim(), KATEGORI: $("p3sKat").value, PERANAN: $("p3sPer").value, JAWATAN: $("p3sJw").value.trim(), JABATAN: $("p3sJb").value.trim(), STATUS: $("p3sSt").value};
  m.className = "msg";
  if (!d.NAMA) { m.textContent = "Nama wajib diisi."; return; }
  if (kp && kp.length !== 12) { m.textContent = "No. KP mesti 12 digit."; return; }
  $("p3sSave").disabled = true;
  try {
    var j = await call("p3pStaf", {data: d}), o = {ID: j.id, NAMA: d.NAMA.toUpperCase(), NO_KP: kp ? kp.slice(0, 6) + "-" + kp.slice(6, 8) + "-" + kp.slice(8) : "", GRED: d.GRED.toUpperCase(), KATEGORI: d.KATEGORI, PERANAN: d.PERANAN, JAWATAN: d.JAWATAN, JABATAN: d.JABATAN, STATUS: d.STATUS};
    var ix = P3.staf.findIndex(function (s) { return s.ID === j.id; }); if (ix >= 0) P3.staf[ix] = Object.assign(P3.staf[ix], o); else P3.staf.push(o);
    p3sReset(); rP3p(); toast("Rekod " + o.NAMA + " disimpan.");
  } catch (x) { m.textContent = x.message; }
  $("p3sSave").disabled = false;
};

/* ---------- laporan / cetak / Excel ---------- */
function paper(title, sub, body, sign) {
  return '<div class="paper"><div class="kp"><img src="logo.png" alt=""><div><b>MAKTAB RENDAH SAINS MARA ARAU</b>Unit Teknologi Maklumat</div></div><div class="tt">' + esc(title) + '</div><div class="sub">' + esc(sub || "") + "</div>" + body +
    (sign === false ? "" : '<div class="sg"><div><span></span>Disediakan oleh:<br>Nama:<br>Jawatan:<br>Tarikh:</div><div><span></span>Disahkan oleh:<br>Nama:<br>Jawatan:<br>Tarikh:</div></div>') +
    '<div class="ft">Dijana oleh Portal ICT MRSM Arau pada ' + fd(today()) + "</div></div>";
}
function tbl(head, rows) { return "<table><thead><tr>" + head.map(function (h) { return "<th>" + esc(h) + "</th>"; }).join("") + "</tr></thead><tbody>" + rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td" + (c && c.cs ? ' colspan="' + c.cs + '" style="background:#eef5f0"' : "") + ">" + (c && c.h ? c.h : esc(c)) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table>"; }
function preview(html) { $("pvB").innerHTML = html; $("pv").classList.remove("hide"); $("pv").scrollTop = 0; }
$("pvX").onclick = function () { $("pv").classList.add("hide"); };
$("pvP").onclick = function () { window.print(); };
$("pvD").onclick = async function () { // simpan PDF terus (tanpa tetingkap cetak)
  var el = $("pvB").querySelector(".paper"), btn = this; if (!el) return;
  var t = (el.querySelector(".tt") || {}).textContent || "Laporan", fn = t.replace(/[^\w\s-]+/g, " ").replace(/\s+/g, " ").trim() + " " + today() + ".pdf";
  btn.disabled = true; var o = btn.textContent; btn.textContent = "Menjana PDF...";
  try { if (!window.html2pdf) await loadJs("https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.2/dist/html2pdf.bundle.min.js");
    var box = document.createElement("div"); box.style.cssText = "position:absolute;left:0;top:0;width:1060px;background:#fff;z-index:-1"; box.appendChild(el.cloneNode(true)); document.body.appendChild(box);
    var cl = box.firstChild; cl.classList.add("pdfx"); var sy = window.scrollY; window.scrollTo(0, 0);
    await html2pdf().set({margin: [8, 8, 10, 8], filename: fn, image: {type: "jpeg", quality: 0.95}, html2canvas: {scale: 2, useCORS: true, backgroundColor: "#ffffff", scrollX: 0, scrollY: 0},
      jsPDF: {unit: "mm", format: "a4", orientation: "landscape"}, pagebreak: {mode: ["css"], avoid: ["tr", ".gh", ".tl", ".sg"]}}).from(cl).save();
    box.remove(); window.scrollTo(0, sy);
    toast("PDF disimpan: " + fn); }
  catch (e) { toast("Gagal jana PDF. Guna butang Cetak > Save as PDF."); var bx = document.querySelector("body>div>.paper.pdfx"); if (bx) bx.parentNode.remove(); }
  btn.disabled = false; btn.textContent = o;
};

var AH = ["Bil", "ID", "Jenis", "Jenama & Model", "No Siri", "No Harta", "Lokasi", "Pengguna", "Tarikh Beli", "Harga (RM)", "Status"];
function aRow(a, i) { return [i + 1, a.ID, a.JENIS, a.JENAMA_MODEL, a.NO_SIRI, a.NO_HARTA, a.LOKASI, a.PENGGUNA, fd(a.TARIKH_BELI), rm(a.HARGA), a.STATUS || "Aktif"]; }
var LH = ["Bil", "ID", "Jenis", "Jenama & Model", "No Siri", "No Harta", "Lokasi asal", "Tarikh Lupus", "Sebab", "No Rujukan"];
function lRow(a, i) { return [i + 1, a.ID, a.JENIS, a.JENAMA_MODEL, a.NO_SIRI, a.NO_HARTA, a.LOKASI, fd(a.TARIKH_LUPUS), a.SEBAB_LUPUS, a.NO_RUJUKAN_LUPUS]; }
function byLok(A) { var g = {}; A.forEach(function (a) { var k = a.LOKASI || "(Tiada lokasi)"; (g[k] = g[k] || []).push(a); }); return Object.keys(g).sort(function (a, b) { return a.localeCompare(b, "ms"); }).map(function (k) { return [k, g[k]]; }); }

function report(t) {
  var c = curKit();
  if (t === "aset" || t === "asetF") {
    var A = t === "asetF" ? aFilter() : DB.aset.filter(function (a) { return !$("r1L").value || a.LOKASI === $("r1L").value; });
    var body = byLok(A).map(function (g) { return "<h3>" + esc(g[0]) + " (" + g[1].length + " aset)</h3>" + tbl(AH, g[1].map(aRow)); }).join("");
    return {title: "SENARAI ASET ICT" + (t === "aset" && $("r1L").value ? " - " + $("r1L").value.toUpperCase() : ""), sub: "Jumlah: " + A.length + " aset", body: body, xh: AH, xr: A.map(aRow)};
  }
  if (t === "lupus" || t === "lupusF") {
    var y = t === "lupus" ? $("r6Y").value : "", L = t === "lupusF" ? lFilter() : DB.lupus.filter(function (a) { return !y || (a.TARIKH_LUPUS || "").slice(0, 4) === y; });
    return {title: "SENARAI ASET ICT DILUPUS" + (y ? " TAHUN " + y : ""), sub: "Jumlah: " + L.length + " aset", body: tbl(LH, L.map(lRow)), xh: LH, xr: L.map(lRow)};
  }
  if (t === "ip" || t === "ipF") {
    var IL = t === "ipF" ? iFilter() : ipList(), IH = ["Bil", "Alamat IP", "Subnet / VLAN", "Hostname", "MAC", "Jenis", "Jenama & Model", "No Siri", "Lokasi", "ID"];
    var IR = IL.map(function (a, i) { return [i + 1, a.ALAMAT_IP, vLbl(vlanOf(a.ALAMAT_IP)), a.HOSTNAME, a.MAC, a.JENIS, a.JENAMA_MODEL, a.NO_SIRI, a.LOKASI, a.ID]; });
    return {title: "SENARAI ALAMAT IP ASET ICT", sub: "Jumlah: " + IL.length + " alamat IP", body: tbl(IH, IR), xh: IH, xr: IR};
  }
  if (t === "peng") {
    var P2 = DB.aset.filter(function (a) { return a.PENGGUNA; }), g2 = {};
    P2.forEach(function (a) { var s = cariStaf(a.PENGGUNA, a.NO_GAJI), k = s ? s.NAMA : a.PENGGUNA; (g2[k] = g2[k] || {s: s, a: []}).a.push(a); });
    var GH = ["Bil", "Pengguna", "No. Gaji", "Jawatan", "Jabatan", "ID", "Jenis", "Jenama & Model", "No Siri", "No Harta"], GR = [], n2 = 0;
    Object.keys(g2).sort().forEach(function (k) { var s = g2[k].s || {}; g2[k].a.forEach(function (a) { GR.push([++n2, k, s.NO_GAJI || "", s.JAWATAN || "", s.JABATAN || "", a.ID, a.JENIS, a.JENAMA_MODEL, a.NO_SIRI, a.NO_HARTA]); }); });
    return {title: "SENARAI ASET ICT IKUT PENGGUNA", sub: n2 + " aset diserahkan kepada " + Object.keys(g2).length + " pengguna", body: tbl(GH, GR), xh: GH, xr: GR};
  }
  if (t === "ring") {
    var J = {}, add = function (a) { var k = kat(a) + "\u0001" + (a.JENIS || "-"); return J[k] = J[k] || {a: 0, r: 0, p: 0, l: 0, n: 0}; };
    DB.aset.forEach(function (a) { var x = add(a); x[a.STATUS === "Rosak" ? "r" : a.STATUS === "Proses Lupus" ? "p" : "a"]++; x.n += Number(a.HARGA) || 0; });
    DB.lupus.forEach(function (a) { add(a).l++; });
    var H = ["Kategori", "Jenis", "Aktif", "Rosak", "Proses lupus", "Jumlah dalam simpanan", "Dilupus", "Nilai perolehan aset dalam simpanan (RM)"], tot = [0, 0, 0, 0, 0, 0], R = [];
    KATS.forEach(function (kt) {
      var ks = Object.keys(J).filter(function (k) { return k.split("\u0001")[0] === kt; }).sort(); if (!ks.length) return;
      var st = [0, 0, 0, 0, 0, 0];
      ks.forEach(function (k) { var x = J[k]; x.p = x.p || 0; [x.a, x.r, x.p, x.a + x.r + x.p, x.l, x.n].forEach(function (v, i) { st[i] += v; tot[i] += v; }); R.push([kt, k.split("\u0001")[1], x.a, x.r, x.p, x.a + x.r + x.p, x.l, rm(x.n)]); });
      R.push([{h: "<b>" + esc(kt) + "</b>", t: kt}, {h: "<b>Jumlah</b>", t: "Jumlah"}, st[0], st[1], st[2], st[3], st[4], rm(st[5])]);
    });
    R.push([{h: "<b>JUMLAH KESELURUHAN</b>", t: "JUMLAH KESELURUHAN"}, "", tot[0], tot[1], tot[2], tot[3], tot[4], rm(tot[5])]);
    return {title: "RINGKASAN ASET ICT", sub: "Sehingga " + fd(today()), body: tbl(H, R), xh: H, xr: R.map(function (r) { return r.map(function (c) { return c && c.h ? c.t : c; }); })};
  }
  if (t === "pm") {
    var py = +$("r3Y").value, pk = +$("r3K").value, amap = {}; DB.aset.concat(DB.lupus).forEach(function (a) { amap[a.ID] = a; });
    var P = DB.pm.filter(function (p) { return +p.TAHUN === py && +p.KITARAN === pk; }).sort(function (a, b) { return (a.LOKASI + a.TARIKH).localeCompare(b.LOKASI + b.TARIKH); });
    var PH = ["Bil", "Tarikh", "ID", "Jenis", "Jenama & Model", "No Siri", "Lokasi", "Kerja", "Semakan", "Keputusan", "Tindakan / Catatan", "Juruteknik"];
    var PR = P.map(function (p, i) { var a = amap[p.ID_ASET] || {}; return [i + 1, fd(p.TARIKH), p.ID_ASET, p.JENIS_ASET, a.JENAMA_MODEL || "", p.NO_SIRI, p.LOKASI, p.JENIS_KERJA, p.SEMAKAN, p.KEPUTUSAN, [p.TINDAKAN, p.CATATAN].filter(Boolean).join(" · "), p.JURUTEKNIK]; });
    var kp = {}; P.forEach(function (p) { kp[p.KEPUTUSAN] = (kp[p.KEPUTUSAN] || 0) + 1; });
    return {title: "LAPORAN SENGGARAAN PENCEGAHAN (PM) ASET ICT", sub: "Kitaran " + pk + " (" + BULAN[pk - 1] + ") " + py + " · Lokasi dirancang: " + (jadual(py)[pk - 1].LOKASI || "-") + " · " + P.length + " rekod (" + Object.keys(kp).map(function (k) { return k + ": " + kp[k]; }).join(", ") + ")", body: tbl(PH, PR), xh: PH, xr: PR};
  }
  if (t === "skt") {
    var sy = +$("r4Y").value, SH = ["Kitaran", "Bulan", "Lokasi dirancang", "Bil. aset dirancang", "Bil. aset di-PM", "Peratus", "Tarikh siap", "Status"], done = 0;
    var SR = jadual(sy).map(function (j) {
      var L = splitL(j.LOKASI), pk = pmIn(sy, j.k), as = DB.aset.filter(function (a) { return L.some(function (l) { return inLok(a, l); }); });
      var n = Object.keys(pk).length, d = as.filter(function (a) { return pk[a.ID]; }).length, plan = as.length;
      var last = Object.values(pk).map(function (p) { return p.TARIKH; }).sort().pop() || "";
      var ok = plan ? d >= plan : n > 0; if (ok) done++;
      return [j.k, j.BULAN + " " + sy, j.LOKASI || "-", plan || "-", plan ? d : n, plan ? Math.round(100 * d / plan) + "%" : "-", fd(last), ok ? "Siap" : n ? "Sebahagian" : "Belum"];
    });
    return {title: "LAPORAN PELAKSANAAN SENGGARAAN PENCEGAHAN (PM) ASET ICT TAHUN " + sy, sub: "Sasaran SKT: 6 kitaran setahun · Kitaran siap: " + done + " / 6", body: tbl(SH, SR), xh: SH, xr: SR};
  }
  if (t === "proses") {
    var PS = DB.aset.filter(function (a) { return a.STATUS === "Proses Lupus"; }).sort(function (a, b) { return (a.JENIS + a.ID).localeCompare(b.JENIS + b.ID); });
    var PSH = ["Bil", "ID", "Kategori", "Jenis", "Jenama & Model", "No Siri", "No Harta", "Lokasi", "Tarikh Beli", "Catatan"];
    var PSR = PS.map(function (a, i) { return [i + 1, a.ID, kat(a), a.JENIS, a.JENAMA_MODEL, a.NO_SIRI, a.NO_HARTA, a.LOKASI, a.TARIKH_BELI ? fd(a.TARIKH_BELI) : "", a.CATATAN]; });
    return {title: "SENARAI ASET ICT DALAM PROSES PELUPUSAN", sub: "Jumlah: " + PS.length + " aset", body: tbl(PSH, PSR), xh: PSH, xr: PSR};
  }
  if (t === "belum") {
    var by = +$("r5Y").value, pyr = pmIn(by), B = DB.aset.filter(function (a) { return !pyr[a.ID]; });
    var body2 = byLok(B).map(function (g) { return "<h3>" + esc(g[0]) + " (" + g[1].length + ")</h3>" + tbl(AH, g[1].map(aRow)); }).join("");
    return {title: "SENARAI ASET ICT BELUM DI-PM TAHUN " + by, sub: B.length + " daripada " + DB.aset.length + " aset", body: body2, xh: AH, xr: B.map(aRow)};
  }
}
function doPrint(t) { var r = report(t); preview(paper(r.title, r.sub, r.body)); }
function loadJs(u) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = u; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
function loadXLSX() { // xlsx-js-style (sokong garisan/warna); jika gagal guna SheetJS biasa
  return window.XLSX ? Promise.resolve() : loadJs("https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js").catch(function () { return loadJs("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"); }); }
function xlsStyle(ws, r, nc) {
  // Garisan & warna: tajuk, kepala lajur, baris kumpulan, dan blok (cth P3P: 4 baris setiap PYD).
  var A = XLSX.utils.decode_range(ws["!ref"]), th = {style: "thin", color: {rgb: "8A8A8A"}}, md = {style: "medium", color: {rgb: "000000"}};
  var hdr = r.hdr != null ? r.hdr : 3, grp = r.grp || [], blk = r.blk || [], bOf = {};
  blk.forEach(function (b) { for (var i = b[0]; i <= b[1]; i++) bOf[i] = b; });
  for (var R = 0; R <= A.e.r; R++) for (var C = 0; C < nc; C++) {
    var ref = XLSX.utils.encode_cell({r: R, c: C}), c = ws[ref] || (ws[ref] = {t: "s", v: ""}), st = {font: {name: "Arial", sz: 10}, alignment: {vertical: "top", wrapText: true}};
    if (R === 0) st = {font: {name: "Arial", sz: 14, bold: true, color: {rgb: "14573B"}}};
    else if (R < hdr) st = {font: {name: "Arial", sz: 10, italic: true, color: {rgb: "555555"}}};
    else if (R === hdr) st = {font: {name: "Arial", sz: 10, bold: true, color: {rgb: r.hcol && r.hcol[C] === "9DC3E6" ? "000000" : "FFFFFF"}}, fill: {fgColor: {rgb: (r.hcol && r.hcol[C]) || "14573B"}}, alignment: {horizontal: "center", vertical: "center", wrapText: true}, border: {top: md, bottom: md, left: th, right: th}};
    else if (grp.indexOf(R) >= 0) st = {font: {name: "Arial", sz: 10, bold: true, color: {rgb: "14573B"}}, fill: {fgColor: {rgb: "E2F0E8"}}, border: {top: md, bottom: md, left: md, right: md}};
    else if (bOf[R]) { var b = bOf[R], f = R === b[0];
      st.border = {left: C === 0 ? md : th, right: C === nc - 1 ? md : th, top: f ? md : undefined, bottom: R === b[1] ? md : undefined};
      if (!st.border.top) delete st.border.top; if (!st.border.bottom) delete st.border.bottom;
      if (f && C > 0) st.font.bold = true;
      if (C === 0) st.alignment = {horizontal: "center", vertical: "center"}; }
    else if (R > hdr && R <= A.e.r) { st.border = {top: th, bottom: th, left: th, right: th};
      if (r.num != null && C >= r.num) st.alignment = {horizontal: "center", vertical: "top"};
      if (r.tcol === C) { st.fill = {fgColor: {rgb: "DDEBF7"}}; st.font.bold = true; } }
    c.s = st;
  }
}
async function doXls(t) {
  var r = typeof t === "string" ? report(t) : t, name = r.title.replace(/[^A-Za-z0-9 ]/g, "").replace(/\s+/g, "_").slice(0, 60) + ".xlsx";
  try {
    await loadXLSX();
    var wb = XLSX.utils.book_new();
    [r].concat(r.extra || []).forEach(function (q, i) {
      var ws = XLSX.utils.aoa_to_sheet(q.aoa || [[q.title], [q.sub], []].concat([q.xh], q.xr)), nc = (q.xh || []).length || 1;
      ws["!merges"] = (q.merges || []).concat([{s: {r: 0, c: 0}, e: {r: 0, c: nc - 1}}, {s: {r: 1, c: 0}, e: {r: 1, c: nc - 1}}]);
      ws["!cols"] = q.cols || q.xh.map(function (h, i) { var m = h.length; q.xr.forEach(function (x) { m = Math.max(m, String(x[i] == null ? "" : x[i]).length); }); return {wch: Math.min(50, m + 2)}; });
      ws["!rows"] = [{hpt: 24}];
      try { xlsStyle(ws, q, nc); } catch (x) {}
      if (q.filter) ws["!autofilter"] = {ref: XLSX.utils.encode_range({s: {r: q.hdr != null ? q.hdr : 3, c: 0}, e: {r: (q.hdr != null ? q.hdr : 3) + q.xr.length, c: nc - 1}})};
      XLSX.utils.book_append_sheet(wb, ws, (q.sheet || (i ? "Lampiran " + i : "Laporan")).slice(0, 31)); });
    XLSX.writeFile(wb, name);
  } catch (e) {
    var csv = [r.xh].concat(r.xr).map(function (row) { return row.map(function (c) { c = String(c == null ? "" : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(","); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + csv], {type: "text/csv"})); a.download = name.replace(/xlsx$/, "csv"); a.click();
  }
}
$("v-lap").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; if (b.dataset.r) doPrint(b.dataset.r); if (b.dataset.x) doXls(b.dataset.x); };
$("aPrn").onclick = function () { doPrint("asetF"); }; $("aXls").onclick = function () { doXls("asetF"); };
$("lPrn").onclick = function () { doPrint("lupusF"); }; $("lXls").onclick = function () { doXls("lupusF"); };


/* ---------- SKU Agensi ---------- */
var SK = {rows: [], ok: false, busy: false, err: "", edit: null};
var SKO = ["PENGETUA", "TPKA", "TPPP", "TPPB", "KJ", "GC", "GURU", "KAUNSELOR"];
function skN(k) { var i = SKO.indexOf(k); return i >= 0 ? i : k === "PELAKSANA - SEMUA" ? 50 : 60; }
function skKn2(k) { var m = /(\d+)\s*$/.exec(k || ""); return m ? +m[1] : 999; }
function skSort(a, b) { return skN(a.KUMPULAN) - skN(b.KUMPULAN) || String(a.KUMPULAN).localeCompare(String(b.KUMPULAN)) || skKn2(a.KOD) - skKn2(b.KOD) || (+a.BIL || 999) - (+b.BIL || 999); } // dalam kumpulan: ikut strategi (SKU01, SKU02...) kemudian bil asal
async function skLoad() {
  if (SK.busy) return; SK.busy = true; $("skInfo").textContent = "Memuatkan SKU... (boleh ambil 5-15 saat)";
  try { var j = await call("sku"); SK.rows = j.rows || []; SK.strat = j.strat || []; SK.peg = j.peg || []; SK.staf = j.staf || []; SK.ok = true; SK.err = ""; }
  catch (e) { SK.err = e.message === "bad" ? "Apps Script belum dikemas kini. Tampal Code.gs baharu dan Deploy > New version, kemudian tekan F5." : "Gagal muat: " + e.message; }
  SK.busy = false; if (VIEW === "sku") rSku(); if (VIEW === "dash") dashMyp();
}
function skYears() { var Y = uniq(SK.rows.map(function (r) { return String(r.TAHUN); })).sort(); if (!Y.length) Y = [String(new Date().getFullYear() + 1)]; return Y; }
function skK() { return $("skK").value; }
function skList(y, k) {
  var R = SK.rows.filter(function (r) { return String(r.TAHUN) === String(y); });
  if (k && k !== "*") { var pel = /^PELAKSANA - /.test(k) && k !== "PELAKSANA - SEMUA"; R = R.filter(function (r) { return r.KUMPULAN === k || (pel && r.KUMPULAN === "PELAKSANA - SEMUA"); }); }
  return R.sort(skSort);
}
function rSku() {
  if (!SK.ok) { if (SK.err) { $("skInfo").textContent = SK.err; } else skLoad(); return; }
  var y0 = $("skY").value, Y = skYears(); $("skY").innerHTML = Y.map(function (y) { return "<option>" + y + "</option>"; }).join("");
  $("skY").value = Y.indexOf(y0) >= 0 ? y0 : (localStorage.getItem("skY") && Y.indexOf(localStorage.getItem("skY")) >= 0 ? localStorage.getItem("skY") : Y[Y.length - 1]);
  var y = $("skY").value, K = uniq(SK.rows.filter(function (r) { return String(r.TAHUN) === y; }).map(function (r) { return r.KUMPULAN; })).sort(function (a, b) { return skSort({KUMPULAN: a}, {KUMPULAN: b}); });
  var k0 = skK() || localStorage.getItem("skK") || "PENGETUA", A = K.filter(function (k) { return !/^PELAKSANA/.test(k); }), P = K.filter(function (k) { return /^PELAKSANA/.test(k); });
  var cnt = function (k) { return skList(y, k).length; };
  $("skK").innerHTML = '<option value="*">Semua kumpulan</option><option value="STRAT">Ikut strategi, format HRMIS (' + skStrat(y).length + ' strategi)</option><optgroup label="Pengurusan &amp; Akademik">' + A.map(function (k) { return '<option value="' + esc(k) + '">' + esc(k) + " (" + cnt(k) + ")</option>"; }).join("") + '</optgroup><optgroup label="Pelaksana">' + P.map(function (k) { return '<option value="' + esc(k) + '">' + esc(k.replace("PELAKSANA - ", "")) + (k === "PELAKSANA - SEMUA" ? " (umum semua pelaksana)" : "") + " (" + cnt(k) + ")</option>"; }).join("") + "</optgroup>";
  $("skK").value = K.indexOf(k0) >= 0 || k0 === "*" || k0 === "STRAT" ? k0 : (K[0] || "*");
  $("skKL").innerHTML = K.map(function (k) { return '<option value="' + esc(k) + '">'; }).join("");
  skTbl();
}
function skPegK(r) { // lajur Pegawai: tunjuk kumpulan tab semasa sahaja (cth tab GURU: "TPKA, KJ, GC, Guru" jadi "Guru"; tab TPPB: "TPPB, Semua Guru Penasihat" jadi "TPPB")
  var v = String(r.PEGAWAI || ""), me = String(r.KUMPULAN || "").replace(/^PELAKSANA - /, "").toUpperCase();
  var T = v.split(/\s*[,\n]\s*/).filter(Boolean), K = T.filter(function (t) { return t.toUpperCase().indexOf(me) >= 0; });
  if (!K.length || me === "SEMUA") return v.replace(/\s*\n\s*/g, " ");
  var ex = null; SK.rows.some(function (x) { return String(x.PEGAWAI || "").split(/\s*[,\n]\s*/).some(function (t) { if (t.toUpperCase() === me) { ex = t; return true; } }); });
  return ex || me; } // papar nama kumpulan tab sahaja (cth "Guru Akademik/ Penasihat" jadi "Guru")
function skNorm(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9%]+/g, " ").trim(); }
function skMatch(txt, q) { // carian longgar: abaikan ruang berganda, tanda baca dan huruf besar; semua perkataan mesti ada
  var w = skNorm(q).split(" ").filter(Boolean); if (!w.length) return true; var t = " " + skNorm(txt) + " "; return w.every(function (x) { return t.indexOf(x) >= 0; }); }
function skCell(v, b) { v = v == null ? "" : String(v); return v ? '<div class="cp' + (b ? " b" : "") + '" data-c="' + esc(v) + '" title="Klik untuk salin">' + esc(v) + "</div>" : '<span class="small">—</span>'; }
var SKH = ["Bil", "Kod / SKU", "Sub SKU", "Pegawai", "Unit", "Sasaran", "Pencapaian Sebenar (HRMIS)", "Nota", ""];
function skTbl() {
  var y = $("skY").value, k = skK(), q = $("skq").value;
  if (k === "STRAT") return skStratTbl(y, q);
  $("skH").innerHTML = "<tr>" + SKH.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr>";
  var R = skList(y, k).filter(function (r) { return !q || skMatch([r.KUMPULAN, r.KOD, r.SKU, r.SUB_SKU, r.NOTA, r.FORMULA, r.PEGAWAI].join(" "), q); });
  var multi = k === "*" || (/^PELAKSANA - /.test(k) && k !== "PELAKSANA - SEMUA"), n = 0, ST = {};
  skStrat(y).forEach(function (s, i) { ST[s.KOD] = {n: skSn(s.KOD, i), t: s.SKU, r: s.RUJUKAN}; });
  $("skB").innerHTML = R.map(function (r, i) { var nk = i === 0 || R[i - 1].KUMPULAN !== r.KUMPULAN, hd = multi && nk ? '<tr><td colspan="9" style="background:var(--grnbg);color:var(--grn);font-weight:700">' + esc(r.KUMPULAN === "PELAKSANA - SEMUA" ? "SKU UMUM SEMUA PELAKSANA" : r.KUMPULAN) + "</td></tr>" : "";
    if (nk) n = 0;
    if (nk || R[i - 1].KOD !== r.KOD) { var st = ST[r.KOD] || {n: skKn2(r.KOD), t: r.SKU}; hd += '<tr><td colspan="9" style="background:var(--bg);font-weight:700;border-left:4px solid var(--ac)">STRATEGI ' + esc(st.n === 999 ? "-" : st.n + " (S" + st.n + ")") + " · " + esc(r.KOD || "") + '<div class="small" style="font-weight:500">' + esc(st.t || r.SKU || "") + (st.r ? " (" + esc(st.r) + ")" : "") + "</div></td></tr>"; }
    n++; return hd + "<tr><td>" + n + "</td><td>" + skCell(r.KOD, 1) + "</td><td>" + skCell(r.SUB_SKU) + "</td><td>" + skCell(skPegK(r)) + "</td><td>" + skCell(r.UNIT) + "</td><td>" + skCell(r.SASARAN, 1) + "</td><td>" + skCell(r.FORMULA) + "</td><td>" + skCell(r.NOTA) + '</td><td><button class="b2 sm" data-ke="' + esc(r.ID) + '">Edit</button></td></tr>'; }).join("") || '<tr><td colspan="9" class="small">Tiada SKU.</td></tr>';
  $("skInfo").textContent = R.length + " SKU" + (multi && k !== "*" ? " (termasuk " + skList(y, "PELAKSANA - SEMUA").length + " SKU umum semua pelaksana)" : "") + ". Klik mana-mana teks untuk salin, kemudian tampal dalam HRMIS (Selenggara SKU Agensi).";
}
function skKods() { var m = {}; SK.rows.forEach(function (r) { if (r.KOD && !m[r.KOD]) m[r.KOD] = r.SKU; }); return m; }
function skForm(r) {
  SK.edit = r || null; var M = skKods(), ks = Object.keys(M).sort();
  $("skfKod").innerHTML = '<option value="">— Pilih kod —</option>' + ks.map(function (k) { return '<option value="' + esc(k) + '">' + esc(k + " · " + M[k]) + "</option>"; }).join("");
  r = r || {KUMPULAN: skK() === "*" ? "" : skK(), BIL: skList($("skY").value, skK()).filter(function (x) { return x.KUMPULAN === skK(); }).length + 1, UNIT: "Peratus"};
  $("skFH").textContent = SK.edit ? "Edit SKU: " + r.KUMPULAN + " #" + r.BIL : "Tambah SKU (" + $("skY").value + ")";
  $("skfK").value = r.KUMPULAN || ""; $("skfB").value = r.BIL || ""; $("skfU").value = r.UNIT || "Peratus"; if ($("skfU").value !== (r.UNIT || "Peratus")) { $("skfU").insertAdjacentHTML("beforeend", "<option>" + esc(r.UNIT) + "</option>"); $("skfU").value = r.UNIT; }
  $("skfKod").value = r.KOD || ""; $("skfSku").value = r.SKU || ""; $("skfS").value = r.SASARAN == null ? "" : r.SASARAN; $("skfSub").value = r.SUB_SKU || ""; $("skfF").value = r.FORMULA || ""; $("skfN").value = r.NOTA || ""; $("skfP").value = r.PEGAWAI || ""; $("skfR").value = r.RUJUKAN || "";
  $("skfDel").classList.toggle("hide", !SK.edit); $("skfMsg").textContent = ""; $("skF").classList.remove("hide"); $("skF").scrollIntoView({behavior: "smooth", block: "start"});
}
$("skfKod").onchange = function () { var M = skKods(); if (M[this.value]) $("skfSku").value = M[this.value]; };
$("skY").onchange = function () { try { localStorage.setItem("skY", this.value); } catch (e) {} rSku(); };
$("skK").onchange = function () { try { localStorage.setItem("skK", this.value); } catch (e) {} skTbl(); };
$("skq").oninput = skTbl; $("skBaru").onchange = skTbl;
$("skNew").onclick = function () { skForm(null); };
$("skfCan").onclick = function () { $("skF").classList.add("hide"); SK.edit = null; };
$("skB").onclick = function (e) { var u = e.target.closest("[data-sk]"); if (u) return skPick(u.dataset.sk, u.dataset.sl, u.dataset.sp.split(",").filter(Boolean)); var t = e.target.closest("[data-tg]"); if (t) { var l = $(t.dataset.tg), h = l.classList.toggle("hide"); t.textContent = h ? "[Senarai pegawai (" + l.children.length + ")]" : "[Tutup]"; return; } var c = e.target.closest(".cp"); if (c) return p3Copy(c); var b = e.target.closest("button"); if (!b) return; var r = SK.rows.find(function (x) { return x.ID === b.dataset.ke; }); if (r) skForm(r); };
$("skfSave").onclick = async function () {
  var m = $("skfMsg"), d = {ID: SK.edit ? SK.edit.ID : "", TAHUN: SK.edit ? SK.edit.TAHUN : $("skY").value, KUMPULAN: $("skfK").value.trim().toUpperCase(), BIL: $("skfB").value, UNIT: $("skfU").value, KOD: $("skfKod").value, SKU: $("skfSku").value.trim(), SASARAN: $("skfS").value.trim(), SUB_SKU: $("skfSub").value.trim(), FORMULA: $("skfF").value.trim(), NOTA: $("skfN").value.trim(), PEGAWAI: $("skfP").value.trim(), RUJUKAN: $("skfR").value.trim()};
  if (!d.KUMPULAN || !d.SUB_SKU) { m.textContent = "Kumpulan dan Sub SKU wajib diisi."; return; }
  m.textContent = "Menyimpan..."; $("skfSave").disabled = true;
  try { var j = await call("skuSave", {data: d}); d.ID = j.id; d.BIL = +d.BIL || "";
    if (SK.edit) Object.assign(SK.edit, d); else SK.rows.push(d);
    $("skF").classList.add("hide"); SK.edit = null; try { localStorage.setItem("skK", d.KUMPULAN); } catch (e) {} $("skK").value = ""; rSku(); toast("SKU disimpan."); }
  catch (x) { m.textContent = x.message === "bad" ? "Apps Script belum dikemas kini (tampal Code.gs baharu & Deploy > New version)." : x.message; }
  $("skfSave").disabled = false;
};
$("skfDel").onclick = async function () {
  var r = SK.edit; if (!r || !confirm("Padam SKU ini?\n\n" + r.SUB_SKU)) return;
  try { await call("skuDel", {id: r.ID}); SK.rows = SK.rows.filter(function (x) { return x.ID !== r.ID; }); $("skF").classList.add("hide"); SK.edit = null; rSku(); toast("SKU dipadam."); } catch (x) { toast(x.message); }
};
$("skCopy").onclick = async function () {
  var a = $("skY").value, b = prompt("Salin semua SKU tahun " + a + " ke tahun:", String(+a + 1)); if (!b) return;
  if (!/^\d{4}$/.test(b)) return toast("Tahun tidak sah.");
  try { var j = await call("skuCopy", {dari: a, ke: b}); toast(j.n + " SKU disalin ke " + b + "."); try { localStorage.setItem("skY", b); } catch (e) {} SK.ok = false; $("skY").value = b; skLoad(); } catch (x) { toast(x.message); }
};
/* --- SKU ikut strategi --- */
function skStrat(y) {
  // Senarai strategi (KOD) untuk tahun y: dari tab SKU_STRAT; jika tiada, guna tahun terdekat / kod dalam rekod.
  var S = (SK.strat || []), A = S.filter(function (s) { return String(s.TAHUN) === String(y); }), m = {}, out = [];
  if (!A.length) { var ys = uniq(S.map(function (s) { return +s.TAHUN; })).sort(function (a, b) { return b - a; }), yy = ys.filter(function (v) { return v <= +y; })[0] || ys[ys.length - 1]; A = S.filter(function (s) { return +s.TAHUN === yy; }); }
  A.forEach(function (s) { if (!m[s.KOD]) { m[s.KOD] = 1; out.push({KOD: s.KOD, SKU: s.SKU, RUJUKAN: s.RUJUKAN || ""}); } });
  SK.rows.forEach(function (r) { if (String(r.TAHUN) === String(y) && r.KOD && !m[r.KOD]) { m[r.KOD] = 1; out.push({KOD: r.KOD, SKU: r.SKU, RUJUKAN: ""}); } });
  return out.filter(function (s) { return SK.rows.some(function (r) { return String(r.TAHUN) === String(y) && r.KOD === s.KOD; }); }).sort(function (a, b) { return String(a.KOD).localeCompare(String(b.KOD)); });
}
function skKn(k) { return k === "PELAKSANA - SEMUA" ? "SEMUA PELAKSANA" : k; }
/* --- Pegawai bertanggungjawab ikut kumpulan --- */
function skOn(s) { return s && String(s.STATUS || "Aktif") === "Aktif" && s.JABATAN !== "LUAR MRSM ARAU"; }
function skSt(id) { return (SK.staf || []).find(function (s) { return s.ID === id; }); }
function skJw(s) { return String(s.JAWATAN || "").toUpperCase(); }
var SK_RULE = [ // [kumpulan (regex), padanan staf]
  [/^PENGETUA$/, function (s) { return /^PENGETUA$/.test(skJw(s)); }],
  [/^TPPP$/, function (s) { return /TIMBALAN.*PEMBANGUNAN PELAJAR/.test(skJw(s)); }],
  [/^TPPB$/, function (s) { return /TIMBALAN.*PEMBANGUNAN BAKAT/.test(skJw(s)); }],
  [/^TPKA$/, function (s) { return /TIMBALAN.*(AKADEMIK|KURIKULUM)/.test(skJw(s)); }],
  [/^KJ$/, function (s) { return /^KETUA JABATAN/.test(skJw(s)) || s.PERANAN === "Ketua Jabatan"; }],
  [/^KAUNSELOR$/, function (s) { return /KAUNSELOR/.test(skJw(s)); }],
  [/^PELAKSANA - PPTK$/, function (s) { return /PEGAWAI T\w*DIR/.test(skJw(s)); }],
  [/PENOLONG JURUTERA/, function (s) { return /PENOLONG JURUTERA/.test(skJw(s)); }],
  [/^PELAKSANA - PPTM$/, function (s) { return /PENOLONG PEGAWAI TEKNOLOGI MAKLUMAT/.test(skJw(s)); }],
  [/JURUTEKNIK KOMPUTER/, function (s) { return /JURUTEKNIK KOMPUTER/.test(skJw(s)); }],
  [/PEMBANTU TADBIR KANAN/, function (s) { return /PEMBANTU TADBIR \(?KANAN/.test(skJw(s)); }],
  [/PEMBANTU MAKMAL \(KANAN\)/, function (s) { return /PEMBANTU MAKMAL/.test(skJw(s)) && /\(K\)|KANAN/.test(String(s.GRED) + skJw(s)); }],
  [/PEMBANTU MAKMAL$/, function (s) { return /PEMBANTU MAKMAL/.test(skJw(s)) && !/\(K\)|KANAN/.test(String(s.GRED) + skJw(s)); }],
  [/JENTERA/, function (s) { return /JENTERA/.test(skJw(s)); }],
  [/PEMANDU/, function (s) { return /PEMANDU/.test(skJw(s)); }]
];
function skSaved(y, k) { // tetapan tersimpan tahun y, atau tahun terdekat sebelumnya
  var P = (SK.peg || []).filter(function (p) { return p.KUMPULAN === k && +p.TAHUN <= +y; }).sort(function (a, b) { return b.TAHUN - a.TAHUN; })[0];
  return P ? {ids: String(P.STAF || "").split(",").filter(Boolean), src: +P.TAHUN === +y ? "simpan" : "simpan " + P.TAHUN} : null;
}
function skPeg(y, k, memo) {
  memo = memo || {}; if (memo[k]) return memo[k];
  var r;
  if (k === "PELAKSANA - SEMUA") { var u = []; skKumps(y).forEach(function (x) { if (/^PELAKSANA - /.test(x) && x !== k) skPeg(y, x, memo).ids.forEach(function (i) { if (u.indexOf(i) < 0) u.push(i); }); }); r = {ids: u, src: "gabung"}; }
  else r = skSaved(y, k);
  if (!r) { var S = (SK.staf || []).filter(skOn), R = SK_RULE.find(function (x) { return x[0].test(k); });
    if (k === "GURU") { var lain = []; skKumps(y).forEach(function (x) { if (x !== "GURU" && !/^PELAKSANA/.test(x)) lain = lain.concat(skPeg(y, x, memo).ids); });
      r = {ids: S.filter(function (s) { return s.KATEGORI === "Guru" && !/PENGETUA|TIMBALAN|KETUA JABATAN|KAUNSELOR/.test(skJw(s)) && lain.indexOf(s.ID) < 0; }).map(function (s) { return s.ID; }), src: "auto"}; }
    else r = {ids: R ? S.filter(R[1]).map(function (s) { return s.ID; }) : [], src: "auto"}; }
  r.ids = r.ids.filter(function (i) { return skOn(skSt(i)); });
  return (memo[k] = r);
}
function skKumps(y) { return uniq(SK.rows.filter(function (r) { return String(r.TAHUN) === String(y); }).map(function (r) { return r.KUMPULAN; })).sort(function (a, b) { return skSort({KUMPULAN: a}, {KUMPULAN: b}); }); }
function skOrd(a, b) { var A = skSt(a) || {}, B = skSt(b) || {}; return (p3Gn(B) - p3Gn(A)) || String(A.NAMA).localeCompare(String(B.NAMA)); }
function skNm(id) { var s = skSt(id) || {}; return [s.NAMA, String(s.JAWATAN || "").replace(/\s+/g, " "), "Gred " + (s.GRED || "-")].join(", "); }

/* --- SKU ikut strategi (format HRMIS) --- */
function skStratItems(y, kod, q, memo) {
  // Sub SKU yang sama (teks + unit + sasaran sama) digabung; pegawai = semua staf dalam kumpulan yang ada sub SKU itu.
  var R = SK.rows.filter(function (r) { return String(r.TAHUN) === String(y) && r.KOD === kod; }).sort(skSort), M = {}, out = [];
  R.forEach(function (r) { var key = [String(r.SUB_SKU || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), String(r.UNIT || "").toLowerCase(), String(r.SASARAN == null ? "" : r.SASARAN)].join("|"), it = M[key];
    if (!it) { it = M[key] = {SUB_SKU: r.SUB_SKU, UNIT: r.UNIT, SASARAN: r.SASARAN, FORMULA: r.FORMULA, NOTA: r.NOTA, RUJUKAN: r.RUJUKAN, K: [], P: []}; out.push(it); }
    if (it.K.indexOf(r.KUMPULAN) < 0) { it.K.push(r.KUMPULAN); skPeg(y, r.KUMPULAN, memo).ids.forEach(function (i) { if (it.P.indexOf(i) < 0) it.P.push(i); }); } });
  out.forEach(function (it) { it.KUMP = it.K.map(skKn).join(", "); it.KEY = skSubKey(it.SUB_SKU); var o = skSaved(y, it.KEY);
    if (o) { it.P = o.ids.filter(function (i) { return skOn(skSt(i)); }); it.OWN = o.src; } it.P.sort(skOrd);
    var py = skPrevY(y); it.BARU = py && !SK.rows.some(function (r) { return String(r.TAHUN) === py && skSubKey(r.SUB_SKU) === it.KEY; }); });
  return out.filter(function (it) { return !q || skMatch([kod, it.SUB_SKU, it.KUMP, it.NOTA, it.FORMULA, it.P.map(skNm).join(" ")].join(" "), q); });
}
function skSubKey(t) { return ("SUB:" + String(t || "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim()).slice(0, 300); }
function skPrevY(y) { return skYears().filter(function (v) { return +v < +y; }).pop() || ""; }
function skSn(kod, i) { // nombor strategi HRMIS ikut RUJUKAN "Teras x/Strategik N" (cth SKU05 = Strategik 14); jika tiada, ikut kod
  var st = (SK.strat || []).find(function (s) { return s.KOD === kod && /strategik\s*\d+/i.test(s.RUJUKAN || ""); }); if (st) return +/strategik\s*(\d+)/i.exec(st.RUJUKAN)[1];
  var m = /(\d+)\s*$/.exec(kod || ""); return m ? +m[1] : i + 1; }
function skStratTbl(y, q) {
  $("skH").innerHTML = '<tr><th style="width:44px">Bil.</th><th>Senarai SKU / Sub SKU</th><th style="width:90px">Unit / Sasaran</th><th style="width:40%">Pegawai bertanggungjawab</th></tr>';
  var S = skStrat(y), h = "", tot = 0, memo = {}, kos = 0, bar = 0, ob = $("skBaru").checked, py = skPrevY(y);
  S.forEach(function (s, si) { var I = skStratItems(y, s.KOD, q, memo), n = skSn(s.KOD, si); bar += I.filter(function (it) { return it.BARU; }).length; if (ob) I = I.filter(function (it) { return it.BARU; }); if (!I.length) return; tot += I.length;
    h += '<tr><td style="background:var(--grnbg);font-weight:700">' + n + '.0</td><td colspan="3" style="background:var(--grnbg)">' + skCell("STRATEGI " + n + " (S" + n + ") - " + String(s.SKU || "").toUpperCase(), 1) + '<div class="small">' + esc(s.KOD + (s.RUJUKAN ? " · " + s.RUJUKAN : "")) + "</div></td></tr>";
    h += I.map(function (it, i) { var id = "skp" + n + "_" + i; if (!it.P.length) kos++;
      return "<tr><td>" + n + "." + (i + 1) + "</td><td>" + (it.BARU ? '<span class="tag t-amb">Baru / berubah</span> ' : "") + skCell(it.SUB_SKU, 1) + (it.FORMULA ? '<div class="small" style="margin-top:4px">' + skCell(it.FORMULA) + "</div>" : "") + (it.NOTA ? '<div class="small">' + skCell("NOTA: " + it.NOTA) + "</div>" : "") + '</td><td>' + esc(it.UNIT || "") + "<br><b>" + esc(it.SASARAN == null ? "" : it.SASARAN) + "</b></td>" +
        '<td><div class="small">' + (it.OWN ? '<span class="tag t-ok">Ditetapkan sendiri' + (it.OWN !== "simpan" ? " (" + esc(it.OWN.replace("simpan ", "")) + ")" : "") + "</span> " : "Ikut kumpulan: " + esc(it.KUMP) + " ") + '<button class="b2 sm" data-sk="' + esc(it.KEY) + '" data-sl="' + esc(it.SUB_SKU) + '" data-sp="' + esc(it.P.join(",")) + '">Ubah pegawai</button></div>' + (it.P.length ? '<a class="lnk" data-tg="' + id + '">[Senarai pegawai (' + it.P.length + ")]</a>" + '<ol class="hide skpl" id="' + id + '">' + it.P.map(function (p) { return "<li>" + skCell(skNm(p)) + "</li>"; }).join("") + "</ol>" : '<span style="color:var(--red)">Tiada pegawai. Tekan Ubah pegawai.</span>') + "</td></tr>"; }).join(""); });
  $("skB").innerHTML = h || '<tr><td colspan="4" class="small">Tiada SKU.</td></tr>';
  $("skInfo").textContent = S.length + " strategi, " + tot + " sub SKU" + (kos ? ", " + kos + " sub SKU belum ada pegawai" : "") + (py ? ", " + bar + " sub SKU baru/berubah berbanding " + py + " (semak pegawai)" : "") + ". Klik teks untuk salin ke HRMIS.";
}

/* --- Tetapkan pegawai ikut kumpulan --- */
var SKP = {k: null, sel: []};
function skPgTbl() {
  var y = $("skY").value, memo = {}, K = skKumps(y), all = [];
  $("skPgY").textContent = y;
  $("skPgB").innerHTML = K.map(function (k) { var r = skPeg(y, k, memo); if (k !== "PELAKSANA - SEMUA") r.ids.forEach(function (i) { if (all.indexOf(i) < 0) all.push(i); });
    var tag = r.src === "auto" ? '<span class="tag t-amb">Cadangan auto</span>' : r.src === "gabung" ? '<span class="tag t-mut">Gabungan semua pelaksana</span>' : '<span class="tag t-ok">' + (r.src === "simpan" ? "Disimpan" : "Ikut " + r.src.replace("simpan ", "")) + "</span>";
    return "<tr><td><b>" + esc(skKn(k)) + "</b><br>" + tag + '</td><td class="small">' + (r.ids.length ? r.ids.slice().sort(skOrd).map(function (i) { return esc((skSt(i) || {}).NAMA); }).join(", ") : '<span style="color:var(--red)">Tiada pegawai</span>') + "</td><td>" + r.ids.length + "</td><td>" + (k === "PELAKSANA - SEMUA" ? "" : '<button class="b2 sm" data-pk="' + esc(k) + '">Ubah</button>') + "</td></tr>"; }).join("");
  var tiada = (SK.staf || []).filter(skOn).filter(function (s) { return all.indexOf(s.ID) < 0; });
  $("skPgN").innerHTML = tiada.length ? "<b>" + tiada.length + " staf aktif belum ada dalam mana-mana kumpulan:</b> " + tiada.map(function (s) { return esc(s.NAMA + " (" + s.JAWATAN + ")"); }).join(", ") : "Semua staf aktif sudah ada kumpulan.";
}
function skPick(k, lbl, ids) {
  var y = $("skY").value; SKP.k = k; SKP.sub = !!lbl; SKP.sel = (ids || skPeg(y, k).ids).slice();
  $("skPkH").textContent = lbl ? "Pegawai untuk sub SKU: " + lbl + " (" + y + ")" : "Pegawai untuk " + skKn(k) + " (" + y + ")";
  $("skPkA").textContent = lbl ? "Guna ikut kumpulan" : "Guna cadangan auto"; $("skPkQ").value = ""; $("skPkMsg").textContent = ""; skPkList();
  $("skPk").classList.remove("hide"); $("skPk").scrollIntoView({behavior: "smooth", block: "start"});
}
function skPkList() {
  var q = $("skPkQ").value.trim().toLowerCase(), S = (SK.staf || []).filter(skOn).filter(function (s) { return !q || (s.NAMA + " " + s.JAWATAN + " " + s.JABATAN).toLowerCase().indexOf(q) >= 0; })
    .sort(function (a, b) { var x = SKP.sel.indexOf(b.ID) >= 0, w = SKP.sel.indexOf(a.ID) >= 0; return (x - w) || String(a.JABATAN).localeCompare(String(b.JABATAN)) || (p3Gn(b) - p3Gn(a)) || String(a.NAMA).localeCompare(String(b.NAMA)); });
  $("skPkL").innerHTML = S.map(function (s) { return '<label style="display:flex;gap:8px;align-items:flex-start;font-weight:400;margin:0;padding:5px 2px;border-bottom:1px solid var(--bd)"><input type="checkbox" style="width:auto" data-sid="' + esc(s.ID) + '"' + (SKP.sel.indexOf(s.ID) >= 0 ? " checked" : "") + "><span>" + esc(s.NAMA) + '<br><span class="small">' + esc(s.JAWATAN + " · " + (s.GRED || "-") + " · " + s.JABATAN) + "</span></span></label>"; }).join("") || '<div class="small">Tiada staf.</div>';
  $("skPkC").textContent = SKP.sel.length + " dipilih";
}
async function skPkSave(auto) {
  var y = $("skY").value, m = $("skPkMsg"); m.textContent = "Menyimpan...";
  try { await call("skuPeg", {tahun: y, kumpulan: SKP.k, staf: SKP.sel.join(","), auto: auto ? 1 : 0});
    SK.peg = (SK.peg || []).filter(function (p) { return !(+p.TAHUN === +y && p.KUMPULAN === SKP.k); });
    if (!auto) SK.peg.push({TAHUN: +y, KUMPULAN: SKP.k, STAF: SKP.sel.join(",")});
    $("skPk").classList.add("hide"); if (!$("skPg").classList.contains("hide")) skPgTbl(); if (skK() === "STRAT") skTbl(); toast(SKP.sub ? "Pegawai sub SKU disimpan." : "Pegawai " + skKn(SKP.k) + " disimpan."); }
  catch (x) { m.textContent = x.message === "bad" ? "Apps Script belum dikemas kini (tampal Code.gs baharu & Deploy > New version)." : x.message; }
}
$("skPeg").onclick = function () { var c = $("skPg"); c.classList.toggle("hide"); if (!c.classList.contains("hide")) { skPgTbl(); c.scrollIntoView({behavior: "smooth", block: "start"}); } };
$("skPgX").onclick = function () { $("skPg").classList.add("hide"); $("skPk").classList.add("hide"); };
$("skPgB").onclick = function (e) { var b = e.target.closest("button[data-pk]"); if (b) skPick(b.dataset.pk); };
$("skPkQ").oninput = skPkList;
$("skPkL").onchange = function (e) { var c = e.target; if (!c.dataset.sid) return; var i = SKP.sel.indexOf(c.dataset.sid); if (c.checked && i < 0) SKP.sel.push(c.dataset.sid); if (!c.checked && i >= 0) SKP.sel.splice(i, 1); $("skPkC").textContent = SKP.sel.length + " dipilih"; };
$("skPkS").onclick = function () { skPkSave(false); };
$("skPkA").onclick = function () { if (confirm(SKP.sub ? "Buang tetapan sendiri dan guna semua pegawai ikut kumpulan untuk sub SKU ini?" : "Buang tetapan dan guna cadangan auto (ikut jawatan) untuk " + skKn(SKP.k) + "?")) skPkSave(true); };
$("skPkAll").onclick = function () { [].forEach.call($("skPkL").querySelectorAll("input[data-sid]"), function (c) { c.checked = true; if (SKP.sel.indexOf(c.dataset.sid) < 0) SKP.sel.push(c.dataset.sid); }); $("skPkC").textContent = SKP.sel.length + " dipilih"; };
$("skPkNone").onclick = function () { SKP.sel = []; skPkList(); };
$("skPkX").onclick = function () { $("skPk").classList.add("hide"); };

/* --- Muat naik Excel SKU --- */
function skCl(v) { return v == null ? "" : String(v).replace(/\r/g, "").replace(/[ \t ]+/g, " ").replace(/ *\n */g, "\n").trim(); }
function skParse(wb, y) {
  var rows = [], kc = {}, info = [];
  var add = function (k, r, c, sb) { var sa = skCl(r[c.sas]), m = sa.match(new RegExp(y + "\\s*:\\s*([^\\n]+)")), nota = skCl(c.nota >= 0 ? r[c.nota] : "");
    if (m) { nota = (nota ? nota + "\n" : "") + "Sasaran asal: " + sa.replace(/\n/g, "; "); sa = m[1].trim(); }
    kc[k] = (kc[k] || 0) + 1;
    rows.push({KUMPULAN: k, BIL: kc[k], PEGAWAI: skCl(r[c.peg]), RUJUKAN: skCl(r[c.ruj]), KOD: skCl(r[c.kod]), SKU: skCl(r[c.sku]), SUB_SKU: skCl(r[c.sub]), UNIT: skCl(r[c.unit]), SASARAN: sa, FORMULA: skCl(r[c.f]), NOTA: nota}); };
  wb.SheetNames.forEach(function (nm) {
    if (/^(MASTER|CP|SKU$|MRSM$|KOD UNIT)/i.test(nm.trim())) return;
    var A = XLSX.utils.sheet_to_json(wb.Sheets[nm], {header: 1, defval: null, raw: true}), hi = -1, c = null;
    for (var i = 0; i < Math.min(15, A.length) && hi < 0; i++) { var H = (A[i] || []).map(function (x) { return skCl(x).toLowerCase(); }), f = function (re) { for (var j = 0; j < H.length; j++) if (re.test(H[j])) return j; return -1; };
      c = {bil: f(/^bil/), peg: f(/pegawai|staf/), ruj: f(/rujukan/), kod: f(/^kod$/), sku: f(/^sku$/), sub: f(/sub\s*sku/), unit: f(/^unit$/), sas: f(/^sasaran/), f: f(/pencapaian sebenar|formula/), nota: f(/^nota/)};
      if (c.sub >= 0 && c.kod >= 0 && c.sku >= 0 && c.bil >= 0) hi = i; }
    if (hi < 0) return;
    var D = A.slice(hi + 1).filter(function (r) { return r && skCl(r[c.bil]) && skCl(r[c.sub]); }), K = nm.trim().toUpperCase(), n0 = rows.length;
    if (/PELAKSANA/i.test(nm) && c.peg > c.bil + 1) {
      var com = [], G = [], cur = null, prev = 0;
      D.forEach(function (r) { var sn = +skCl(r[c.bil + 1]) || 0, pn = skCl(r[c.peg]);
        if (!cur && /^semua/i.test(pn)) { com.push(r); return; }
        if (!cur || (sn && sn <= prev) || (!sn && (cur.bnum || pn !== cur.nm0))) { cur = {rows: [], bnum: !!sn, nm0: pn}; G.push(cur); }
        cur.rows.push(r); if (sn) prev = sn; });
      com.forEach(function (r) { add(K + " - SEMUA", r, c); });
      G.forEach(function (g) { var cnt = {}, ord = [];
        g.rows.forEach(function (r) { skCl(r[c.peg]).replace(/\s+/g, " ").split(/[,\/]/).map(function (x) { return x.trim(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).forEach(function (x) { if (!(x in cnt)) { cnt[x] = 0; ord.push(x); } cnt[x]++; }); });
        var top = ord.reduce(function (a, b) { return cnt[b] > cnt[a] ? b : a; }, ord[0] || g.nm0);
        g.rows.forEach(function (r) { add(K + " - " + top.toUpperCase(), r, c); }); });
    } else D.forEach(function (r) { add(K, r, c); });
    info.push(nm + ": " + (rows.length - n0));
  });
  // Tab SKU: senarai strategi (blok tahun terdekat <= y)
  var strat = [], ws = wb.Sheets[wb.SheetNames.find(function (n) { return /^SKU$/i.test(n.trim()); })];
  if (ws) { var A = XLSX.utils.sheet_to_json(ws, {header: 1, defval: null, raw: true}), B = [], cur = null;
    A.forEach(function (r) { r = r || []; var cells = r.map(skCl), ne = cells.filter(Boolean);
      if (ne.length === 1 && /^20\d\d$/.test(ne[0])) { cur = {y: +ne[0], list: [], c: null}; B.push(cur); return; }
      if (!cur) return; var ki = cells.findIndex(function (x) { return /^kod$/i.test(x); });
      if (ki >= 0) { cur.c = {kod: ki, sku: ki + 1, ruj: cells.findIndex(function (x) { return /rujukan/i.test(x); })}; return; }
      if (cur.c && cells[cur.c.kod]) cur.list.push({KOD: cells[cur.c.kod], SKU: cells[cur.c.sku], RUJUKAN: cur.c.ruj >= 0 ? cells[cur.c.ruj] : ""}); });
    var ok = B.filter(function (b) { return b.y <= +y && b.list.length; }).sort(function (a, b) { return b.y - a.y; })[0] || B.filter(function (b) { return b.list.length; })[0];
    if (ok) strat = ok.list.filter(function (s) { return rows.some(function (r) { return r.KOD === s.KOD; }); }); }
  return {rows: rows, strat: strat, info: info};
}
var SKU_UP = null;
function skUpPv() {
  var y = $("skuY").value, ada = SK.rows.filter(function (r) { return String(r.TAHUN) === String(y); }).length;
  if (!SKU_UP || !/^\d{4}$/.test(y)) { $("skuPv").textContent = ""; return; }
  var P = SKU_UP.p = skParse(SKU_UP.wb, y), K = uniq(P.rows.map(function (r) { return r.KUMPULAN; }));
  $("skuPv").innerHTML = "<b>" + P.rows.length + " SKU</b> dalam " + K.length + " kumpulan, " + P.strat.length + " strategi." + (P.strat.length ? "<br>Strategi: " + P.strat.map(function (s) { return esc(s.KOD.replace(/^.*-/, "") + (s.RUJUKAN ? " (" + s.RUJUKAN + ")" : "")); }).join(", ") : "") + "<br>Tab: " + esc(P.info.join(" · ")) + (ada ? '<br><b style="color:var(--red)">SKU tahun ' + esc(y) + " sedia ada (" + ada + " rekod) akan diganti.</b>" : "");
}
$("skUp").onclick = function () { $("skFile").value = ""; $("skFile").click(); };
$("skFile").onchange = async function () {
  var f = this.files[0]; if (!f) return;
  $("skU").classList.remove("hide"); $("skuFn").textContent = f.name; $("skuMsg").textContent = "Membaca fail..."; $("skuPv").textContent = "";
  if (!$("skuY").value) $("skuY").value = $("skY").value || new Date().getFullYear() + 1;
  try { await loadXLSX(); SKU_UP = {wb: XLSX.read(await f.arrayBuffer(), {type: "array"})}; skUpPv(); $("skuMsg").textContent = SKU_UP.p.rows.length ? "" : "Tiada SKU dijumpai. Pastikan tab ada lajur BIL, KOD, SKU dan Sub SKU.";
    $("skU").scrollIntoView({behavior: "smooth", block: "start"}); }
  catch (e) { SKU_UP = null; $("skuMsg").textContent = "Gagal baca fail: " + e.message; }
};
$("skuY").oninput = skUpPv;
$("skuCan").onclick = function () { $("skU").classList.add("hide"); SKU_UP = null; };
$("skuGo").onclick = async function () {
  var y = $("skuY").value, m = $("skuMsg"), b = this; if (!SKU_UP || !SKU_UP.p || !SKU_UP.p.rows.length || !/^\d{4}$/.test(y)) return;
  var P = SKU_UP.p, ada = SK.rows.some(function (r) { return String(r.TAHUN) === y; });
  if (ada && !confirm("Ganti semua SKU tahun " + y + " dengan " + P.rows.length + " SKU dari Excel?")) return;
  // Hantar berperingkat (had panjang alamat permintaan).
  var C = [], cur = [], len = 0; P.rows.forEach(function (r) { var l = encodeURIComponent(JSON.stringify(r)).length; if (cur.length && len + l > 6000) { C.push(cur); cur = []; len = 0; } cur.push(r); len += l; }); if (cur.length) C.push(cur);
  b.disabled = true; var n = 0;
  try { for (var i = 0; i < C.length; i++) { m.textContent = "Menyimpan " + (i + 1) + "/" + C.length + "... jangan tutup halaman";
      var j = await call("skuImport", {tahun: y, mula: i === 0, akhir: i === C.length - 1, n0: n, rows: C[i], strat: i === 0 ? P.strat : []}); n += j.n; }
    m.textContent = ""; $("skU").classList.add("hide"); SKU_UP = null; try { localStorage.setItem("skY", y); localStorage.setItem("skK", "STRAT"); } catch (e) {}
    toast(n + " SKU tahun " + y + " disimpan."); SK.ok = false; $("skY").value = y; $("skK").value = ""; skLoad(); }
  catch (x) { m.textContent = (x.message === "bad" ? "Apps Script belum dikemas kini (tampal Code.gs baharu & Deploy > New version)." : "Gagal: " + x.message) + (n ? " (" + n + " SKU sudah disimpan, sila muat naik semula)" : ""); }
  b.disabled = false;
};

function skReport() {
  var y = $("skY").value, k = skK();
  if (k === "STRAT") { var HS = ["Bil.", "Sub SKU", "Unit", "Sasaran", "Pegawai bertanggungjawab", "Pencapaian Sebenar (HRMIS)", "Nota"], o = "", xr = [], tot = 0, memo = {};
    skStrat(y).forEach(function (s, si) { var I = skStratItems(y, s.KOD, "", memo), n = skSn(s.KOD, si); if (!I.length) return; tot += I.length; var T = "STRATEGI " + n + " (S" + n + ") - " + String(s.SKU || "").toUpperCase();
      o += "<h3>" + esc(n + ".0 " + T) + '</h3><div class="small">' + esc(s.KOD + (s.RUJUKAN ? " · " + s.RUJUKAN : "")) + "</div>" + tbl(HS, I.map(function (it, i) { var pg = it.P.map(function (p, j) { return (j + 1) + ". " + skNm(p); }).join("\n") || "(tiada pegawai)";
        return [n + "." + (i + 1), it.SUB_SKU, it.UNIT, it.SASARAN, pg + "\nKumpulan: " + it.KUMP, it.FORMULA, it.NOTA].map(function (c, j) { return j >= 1 ? {h: '<div style="white-space:pre-wrap">' + esc(c == null ? "" : c) + "</div>"} : c; }); }));
      I.forEach(function (it, i) { xr.push([n + ".0", T, s.KOD, n + "." + (i + 1), it.SUB_SKU, it.UNIT, it.SASARAN, it.P.map(function (p, j) { return (j + 1) + ". " + skNm(p); }).join("\n"), it.KUMP, it.FORMULA, it.NOTA]); }); });
    return {title: "SKU AGENSI IKUT STRATEGI TAHUN " + y, sub: tot + " sub SKU", body: o, html: o, xh: ["Bil.", "Strategi", "Kod", "Bil. Sub", "Sub SKU", "Unit", "Sasaran", "Pegawai bertanggungjawab", "Kumpulan", "Pencapaian Sebenar (HRMIS)", "Nota"], xr: xr}; }
  var R = skList(y, k), H = ["Bil", "Kod", "SKU", "Sub SKU", "Pegawai", "Unit", "Sasaran", "Pencapaian Sebenar (HRMIS)", "Nota"];
  var G = R.map(function (r) { return r.KUMPULAN; }).filter(function (g, i, a) { return a.indexOf(g) === i; }), out = "", n = 0;
  var row = function (r, i) { return [i, r.KOD, r.SKU, r.SUB_SKU, skPegK(r), r.UNIT, r.SASARAN, r.FORMULA, r.NOTA]; };
  var ST = {}; skStrat(y).forEach(function (s, i) { ST[s.KOD] = skSn(s.KOD, i); });
  G.forEach(function (g) { var L = R.filter(function (r) { return r.KUMPULAN === g; }), D = [];
    L.forEach(function (r, i) { if (i === 0 || L[i - 1].KOD !== r.KOD) var sn = ST[r.KOD] || skSn(r.KOD, 0); D.push([{h: "<b>STRATEGI " + esc(sn + " (S" + sn + ")") + " · " + esc(r.KOD || "") + " - " + esc(r.SKU || "") + "</b>", cs: H.length}]); D.push(row(r, i + 1).map(function (c, j) { return j >= 3 ? {h: '<div style="white-space:pre-wrap">' + esc(c == null ? "" : c) + "</div>"} : c; })); });
    out += "<h3>" + esc(g === "PELAKSANA - SEMUA" ? "SKU UMUM SEMUA PELAKSANA" : g) + "</h3>" + tbl(H, D); });
  var t = "SKU AGENSI " + (k === "*" ? "SEMUA KUMPULAN" : k) + " TAHUN " + y;
  return {title: t, sub: R.length + " SKU", body: out, html: out, xh: ["Kumpulan"].concat(H), xr: R.map(function (r) { n = R.filter(function (x, j) { return x.KUMPULAN === r.KUMPULAN && j <= R.indexOf(r); }).length; return [r.KUMPULAN].concat(row(r, n)); })};
}
$("skPrn").onclick = function () { var r = skReport(); preview(paper(r.title, r.sub, r.html, false)); };
$("skXls").onclick = function () { doXls(skReport()); };

/* ---------- mula ---------- */
if (TOKEN) { show("vApp"); call("all", {}).then(function (j) { VER = j.ver; DB = Object.assign(DB, j.data); USER = j.user; go("dash"); }).catch(function (e) { if (TOKEN) { toast(e.message); } else show("vLogin"); }); }
else show("vLogin");

/* ---------- EMEL PELAJAR (Microsoft 365) : diproses dalam pelayar sahaja ---------- */
var EM = {file: []};
var EM_H = ["Username", "First name", "Last name", "Display name", "Job title", "Department", "Office number", "Office phone", "Mobile phone", "Fax", "Alternate email address", "Address", "City", "State or province", "ZIP or postal code", "Country or region"];
function emIdOk(v) { return /^[A-Z]{1,4}\d{4,8}$/.test(v); }
function emNm(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().toUpperCase(); }
function emSplit(n) { // nama melayu: sebelum BIN/BINTI = first name, selepas = last name
  var m = /^(.*?)\s+(BIN|BINTI|BT\.?|B\.|A\/L|A\/P|ANAK)\s+(.*)$/.exec(n);
  if (m) return [m[1], m[2] + " " + m[3]]; // ikut M365 sedia ada: Last name = "BIN JOHANIS"
  var w = n.split(" "); return w.length > 1 ? [w.slice(0, -1).join(" "), w[w.length - 1]] : [n, ""];
}
function emRowsFromAoa(A) { // cari lajur ID dan Nama secara automatik
  A = A.filter(function (r) { return r && r.some(function (c) { return String(c == null ? "" : c).trim(); }); });
  if (!A.length) return [];
  var nc = Math.max.apply(null, A.map(function (r) { return r.length; })), idc = -1, nmc = -1, dpc = -1, best = 0, hdr = -1;
  for (var c = 0; c < nc; c++) { var k = A.filter(function (r) { return emIdOk(String(r[c] == null ? "" : r[c]).trim().toUpperCase()); }).length; if (k > best) { best = k; idc = c; } }
  for (var i = 0; i < Math.min(A.length, 10) && hdr < 0; i++) A[i].forEach(function (v, j) { var t = String(v == null ? "" : v).toUpperCase(); if (/^\s*(NAMA|NAME|FULL NAME)\b/.test(t) && nmc < 0) { nmc = j; hdr = i; } if (/^\s*(TINGKATAN|KELAS|FORM|CLASS)\b/.test(t) && dpc < 0) dpc = j; if (idc < 0 && /^\s*(ID|NO\.? ?DAFTAR|DAFTAR)/.test(t)) idc = j; });
  if (nmc < 0) { var L = 0; for (c = 0; c < nc; c++) { if (c === idc) continue; var s = A.reduce(function (a, r) { var t = String(r[c] == null ? "" : r[c]); return a + (/[A-Za-z]{2}/.test(t) ? t.length : 0); }, 0); if (s > L) { L = s; nmc = c; } } }
  if (nmc < 0) return [];
  return A.slice(hdr + 1).map(function (r) { return {id: idc < 0 ? "" : String(r[idc] == null ? "" : r[idc]).replace(/\s+/g, "").toUpperCase(), nm: emNm(r[nmc]), dp: dpc >= 0 ? String(r[dpc] == null ? "" : r[dpc]).trim() : ""}; })
    .filter(function (r) { return r.id || r.nm; });
}
function emRows() {
  var tx = $("emTx").value.split(/\r?\n/).map(function (l) { var m = /^\s*([A-Za-z]{1,4}\d{4,8})\s*[,;\t|]?\s*(.*)$/.exec(l); return m ? [m[1], m[2]] : (l.trim() ? ["", l] : null); }).filter(Boolean);
  var R = EM.file.concat(emRowsFromAoa(tx)).map(function (r) { return Object.assign({}, r); }), dom = $("emDom").value.trim().replace(/^@/, "") || "arau.mrsm.edu.my", seen = {};
  var E = typeof EMA !== "undefined" && EMA ? EMA : {u: []}, ada = {}; (E.u || []).forEach(function (u) { ada[String(u.upn).split("@")[0].toUpperCase()] = 1; });
  if ($("emGen").checked) { // ID = RA + yy (tahun masuk) + tingkatan masuk + 3 digit, sambung selepas nombor tertinggi sedia ada
    var pre = "RA" + String($("emGY").value).slice(-2) + $("emGT").value, mx = 0, take = function (id) { if (id.indexOf(pre) === 0 && /^\d{3}$/.test(id.slice(pre.length))) mx = Math.max(mx, +id.slice(pre.length)); };
    Object.keys(ada).forEach(take); R.forEach(function (r) { if (emIdOk(r.id)) take(r.id); });
    var B = R.filter(function (r) { return !r.id && r.nm; }); if ($("emGO").value === "a") B = B.slice().sort(function (a, b) { return a.nm.localeCompare(b.nm, "ms"); });
    var st0 = mx; B.forEach(function (r) { r.id = pre + ("00" + (++mx)).slice(-3); r.gen = 1; });
    $("emGInfo").textContent = (E.ok ? "" : "DB Emel belum dimuatkan, jadi nombor mungkin bertindih. ") + "Format " + pre + "###. " + (st0 ? "Nombor tertinggi sedia ada " + pre + ("00" + st0).slice(-3) + ", " : "Tiada ID " + pre + " sedia ada, ") + (B.length ? "ID baru " + B[0].id + (B.length > 1 ? " hingga " + B[B.length - 1].id : "") + "." : "tiada pelajar tanpa ID.") + (mx > 999 ? " MELEBIHI 999!" : "");
  } else $("emGInfo").textContent = "";
  return R.map(function (r) {
    var st = !emIdOk(r.id) ? (r.id ? "ID tak sah" : "Tiada ID") : !r.nm ? "Nama kosong" : seen[r.id] ? "ID berulang" : ada[r.id] ? "Sudah ada dalam M365" : "OK"; seen[r.id] = 1;
    var f = emSplit(r.nm); return {id: r.id, u: r.id + "@" + dom, nm: r.nm, fn: f[0], ln: f[1], dp: r.dp, st: st, gen: r.gen, info: r.info || {}};
  });
}
function rEm() {
  var R = emRows(), ok = R.filter(function (r) { return r.st === "OK"; }).length;
  $("emSum").textContent = R.length ? ok + " sedia untuk CSV" + (R.length - ok ? ", " + (R.length - ok) + " ada masalah (tidak dimasukkan)" : "") + "." : "Belum ada data.";
  $("emB").innerHTML = R.map(function (r, i) { return "<tr><td>" + (i + 1) + "</td><td>" + esc(r.u) + (r.gen ? ' <span class="small" style="color:#3b6fd8">(baru)</span>' : "") + "</td><td>" + esc(r.nm) + "</td><td>" + esc(r.fn) + "</td><td>" + esc(r.ln) + "</td><td>" + esc(r.dp) + '</td><td style="color:' + (r.st === "OK" ? "var(--grn)" : "var(--red)") + ';font-weight:600">' + esc(r.st) + "</td></tr>"; }).join("") || '<tr><td colspan="7" class="small">Muat naik fail atau tampal senarai.</td></tr>';
}
function emCsvCell(v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
$("emUp").onclick = function () { $("emFile").value = ""; $("emFile").click(); };
$("emFile").onchange = async function () {
  var f = this.files[0]; if (!f) return; $("emFn").textContent = "Membaca " + f.name + "...";
  try { await loadXLSX(); var wb = XLSX.read(await f.arrayBuffer(), {type: "array"});
    EM.wb = {}; wb.SheetNames.forEach(function (n) { var A = XLSX.utils.sheet_to_json(wb.Sheets[n], {header: 1, defval: "", raw: false}).filter(function (r) { return r.some(function (c) { return String(c).trim(); }); }); if (A.length) EM.wb[n] = A; });
    var ns = Object.keys(EM.wb); if (!ns.length) throw new Error("fail kosong");
    $("emMS").innerHTML = ns.map(function (n) { return "<option>" + esc(n) + "</option>"; }).join(""); $("emMS").value = ns.sort(function (a, b) { return EM.wb[b].length - EM.wb[a].length; })[0];
    $("emMSw").classList.toggle("hide", ns.length < 2); EM.fn = f.name; emMapGuess(); }
  catch (e) { EM.file = []; EM.wb = null; $("emMap").classList.add("hide"); $("emFn").textContent = "Gagal baca fail: " + (e && e.message || "pustaka Excel tak dapat dimuat, semak internet"); rEm(); }
};
var EM_NOT = /BAPA|IBU|PENJAGA|WARIS|PARENT|AYAH|EMAK|BONDA|SEKOLAH|GURU|WARDEN|PEGAWAI|SAUDARA|MAJIKAN|FATHER|MOTHER|GUARDIAN/;
function emMapGuess() { // cari baris tajuk dan teka lajur
  var A = EM.wb[$("emMS").value], hr = 0;
  for (var i = 0; i < Math.min(A.length, 10); i++) { if (A[i].filter(function (c) { return String(c).trim(); }).length >= 2 && A[i].some(function (c) { return /NAMA|NAME/i.test(c); })) { hr = i; break; } }
  var H = A[hr].map(function (h, k) { return String(h).trim() || "Lajur " + (k + 1); }), U = H.map(function (h) { return h.toUpperCase(); }), D = A.slice(hr + 1);
  var pick = function (f) { for (var k = 0; k < U.length; k++) if (f(U[k], k)) return k; return -1; };
  var nm = pick(function (h) { return /NAMA|NAME/.test(h) && !EM_NOT.test(h) && /PELAJAR|MURID|CALON|PENUH|STUDENT/.test(h); });
  if (nm < 0) nm = pick(function (h) { return /^(NAMA|NAME|FULL NAME)\b/.test(h) && !EM_NOT.test(h); });
  if (nm < 0) nm = pick(function (h) { return /NAMA|NAME/.test(h) && !EM_NOT.test(h); });
  var best = 0, id = -1; U.forEach(function (h, k) { var n = D.filter(function (r) { return emIdOk(String(r[k] == null ? "" : r[k]).replace(/\s+/g, "").toUpperCase()); }).length; if (n > best) { best = n; id = k; } });
  var kl = pick(function (h) { return /^(KELAS|TINGKATAN|CLASS|FORM)\b/.test(h) || /\bKELAS\b/.test(h); });
  var pp = pick(function (h) { return /NAMA|NAME/.test(h) && /BAPA|IBU|PENJAGA|WARIS|PARENT|AYAH|GUARDIAN|FATHER|MOTHER/.test(h); });
  var tl = pick(function (h) { return /TEL|PHONE|H\/?P\b|BIMBIT|MOBILE/.test(h) && /BAPA|IBU|PENJAGA|WARIS|PARENT|AYAH|GUARDIAN/.test(h); }); if (tl < 0) tl = pick(function (h) { return /TEL|PHONE|H\/?P\b|BIMBIT|MOBILE/.test(h); });
  var o = function (v) { return '<option value="-1">(tiada)</option>' + H.map(function (h, k) { return '<option value="' + k + '"' + (k === v ? " selected" : "") + ">" + esc(h) + "</option>"; }).join(""); };
  $("emMN").innerHTML = o(nm); $("emMI").innerHTML = o(id); $("emMK").innerHTML = o(kl); $("emMP").innerHTML = o(pp); $("emMT").innerHTML = o(tl);
  EM.hr = hr; EM.H = H; $("emMap").classList.remove("hide"); emMapApply();
}
function emMapApply() {
  var A = EM.wb && EM.wb[$("emMS").value]; if (!A) return;
  var nm = +$("emMN").value, id = +$("emMI").value, kl = +$("emMK").value, pp = +$("emMP").value, tl = +$("emMT").value, H = EM.H, cell = function (r, k) { return k < 0 ? "" : String(r[k] == null ? "" : r[k]).trim(); };
  EM.file = nm < 0 ? [] : A.slice(EM.hr + 1).map(function (r) {
    var info = {}; if (cell(r, pp)) info["Nama ibu bapa / penjaga"] = cell(r, pp).toUpperCase(); if (cell(r, tl)) info["No. telefon"] = cell(r, tl);
    return {id: id < 0 ? "" : String(r[id] == null ? "" : r[id]).replace(/\s+/g, "").toUpperCase(), nm: emNm(r[nm]), dp: kl < 0 ? "" : String(r[kl] == null ? "" : r[kl]).trim(), info: info};
  }).filter(function (r) { return r.nm; });
  $("emFn").textContent = EM.fn + ": " + EM.file.length + " pelajar dibaca" + (nm < 0 ? " (pilih lajur Nama pelajar)" : "") + ".";
  rEm();
}
$("emMS").onchange = emMapGuess; ["emMN", "emMI", "emMK", "emMP", "emMT"].forEach(function (k) { $(k).onchange = emMapApply; });
$("emTx").oninput = rEm; $("emDom").oninput = rEm;
(function () { var y = new Date().getFullYear(), o = ""; for (var i = y - 1; i <= y + 2; i++) o += '<option' + (i === y + 1 ? " selected" : "") + ">" + i + "</option>"; $("emGY").innerHTML = o; })();
["emGen", "emGY", "emGT", "emGO"].forEach(function (k) { $(k).onchange = rEm; });
$("emCsv").onclick = function () {
  var R = emRows().filter(function (r) { return r.st === "OK"; }); if (!R.length) { toast("Tiada rekod sah untuk dimuat turun."); return; }
  var job = $("emJob").value.trim(), L = [EM_H.join(",")].concat(R.map(function (r) { return [r.u, r.fn, r.ln, r.nm, job, r.dp, "", "", "", "", "", "", "", "", "", "Malaysia"].map(emCsvCell).join(","); }));
  var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + L.join("\r\n") + "\r\n"], {type: "text/csv"})); a.download = "M365_Pelajar_" + new Date().toISOString().slice(0, 10) + ".csv"; a.click();
  toast(R.length + " pelajar dimasukkan ke CSV."); emSave(R, true);
};
async function emSave(R, auto) {
  R = R || emRows().filter(function (r) { return r.st === "OK"; }); if (!R.length) return toast("Tiada rekod sah untuk disimpan.");
  var C = [], cur = [], len = 0; R.forEach(function (r) { var a = [r.u, r.id, r.nm, r.dp, JSON.stringify(r.info || {})], l = encodeURIComponent(JSON.stringify(a)).length; if (cur.length && len + l > 6000) { C.push(cur); cur = []; len = 0; } cur.push(a); len += l; }); if (cur.length) C.push(cur);
  try { for (var i = 0; i < C.length; i++) { $("emSum").textContent = "Menyimpan maklumat pelajar " + (i + 1) + "/" + C.length + "..."; await call("emelPel", {rows: C[i]}); }
    toast(R.length + " maklumat pelajar disimpan dalam DB Emel."); EMA.ok = false; emALoad(); }
  catch (e) { toast((auto ? "CSV dah dimuat turun, tapi " : "") + "gagal simpan maklumat pelajar: " + e.message); }
  rEm();
}
$("emSv").onclick = function () { emSave(); };
$("emCp").onclick = function () { var R = emRows().filter(function (r) { return r.st === "OK"; }); if (!R.length) return toast("Tiada rekod sah."); navigator.clipboard.writeText(R.map(function (r) { return r.u + "\t" + r.nm; }).join("\n")).then(function () { toast(R.length + " emel disalin."); }); };
rEm();

/* ---------- Analisis eksport pengguna M365 (pelayar sahaja) ---------- */
var EMA = {u: []};
(function () { var y = new Date().getFullYear(), o = ""; for (var i = y - 1; i <= y + 2; i++) o += '<option value="' + i + '"' + (i === y ? " selected" : "") + ">" + i + "</option>"; $("emAY").innerHTML = o; })();
function emAGrp(u, Y) { // kumpulan ikut ID: RA + yy (tahun masuk) + d (tingkatan masuk)
  var id = String(u.upn || "").split("@")[0].toUpperCase(), m = /^RA(\d{2})(\d)\d*$/.exec(id);
  if (!m) return /^RA?\d/.test(id) ? {g: "Semak (ID R lain)", k: 90, m: ""} : {g: "Bukan pelajar (staf / homeroom)", k: 99, m: ""};
  var yr = 2000 + +m[1], d = +m[2], t = Y - yr + d, ms = "T" + d + " " + yr;
  if (d < 1 || d > 5 || yr > Y) return {g: "Semak (ID R lain)", k: 90, m: ms};
  if (t > 5) return {g: "Tamat (alumni)", k: 80, m: ms};
  if (t < 1) return {g: "Semak (ID R lain)", k: 90, m: ms};
  return {g: "Tingkatan " + t, k: t, m: ms};
}
function emALes(l) { l = String(l || ""); return /A3/.test(l) ? "A3" : /A1/.test(l) ? "A1" : "Lain"; }
function emARows() {
  var Y = +$("emAY").value;
  return EMA.u.map(function (u) { var g = emAGrp(u, Y); return Object.assign({}, u, {g: g.g, k: g.k, m: g.m}); })
    .sort(function (a, b) { return a.k - b.k || a.nm.localeCompare(b.nm, "ms"); });
}
function rEmA() {
  var R = emARows(), G = {}, q = $("emAQ").value.trim().toLowerCase();
  R.forEach(function (r) { var x = G[r.g] = G[r.g] || {k: r.k, n: 0, a3: 0, a1: 0, ln: 0, b: 0}; x.n++; x[{A3: "a3", A1: "a1", Lain: "ln"}[emALes(r.lic)]]++; if (r.blk) x.b++; });
  var keys = Object.keys(G).sort(function (a, b) { return G[a].k - G[b].k; }), g0 = $("emAG").value;
  $("emAG").innerHTML = '<option value="">Semua kumpulan</option>' + keys.map(function (k) { return '<option' + (k === g0 ? " selected" : "") + ">" + esc(k) + "</option>"; }).join("");
  $("emAS").innerHTML = keys.map(function (k) { var x = G[k]; return "<tr><td><b>" + esc(k) + "</b></td><td>" + x.n + "</td><td>" + x.a3 + "</td><td>" + x.a1 + "</td><td>" + x.ln + "</td><td>" + x.b + "</td></tr>"; }).join("") + (R.length ? "<tr><td><b>JUMLAH</b></td><td><b>" + R.length + "</b></td><td colspan=4></td></tr>" : '<tr><td colspan="6" class="small">Belum ada fail.</td></tr>');
  var g = $("emAG").value, L = R.filter(function (r) { return (!g || r.g === g) && (!q || (r.nm + " " + r.upn).toLowerCase().indexOf(q) >= 0); });
  EMA.L = L; $("emAB").innerHTML = L.slice(0, 1500).map(function (r, i) { return '<tr class="p3r" style="cursor:pointer" data-i="' + i + '"><td>' + (i + 1) + "</td><td>" + esc(r.nm) + "</td><td>" + esc(r.upn) + "</td><td>" + esc(r.g) + "</td><td>" + esc(r.m) + "</td><td class=small>" + esc(r.lic) + (r.blk ? ' <b style="color:var(--red)">DISEKAT</b>' : "") + "</td></tr>"; }).join("");
}
$("emAUp").onclick = function () { $("emAFile").value = ""; $("emAFile").click(); };
$("emAFile").onchange = async function () {
  var f = this.files[0]; if (!f) return; $("emAFn").textContent = "Membaca " + f.name + "...";
  var U;
  try { await loadXLSX(); var wb = XLSX.read(await f.arrayBuffer(), {type: "array", raw: true}), J = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {defval: "", raw: false});
    var key = function (o, re) { var k = Object.keys(o).find(function (x) { return re.test(x.replace(/^\ufeff/, "")); }); return k ? o[k] : ""; };
    U = J.map(function (o) { var g = function (re) { return String(key(o, re)).trim(); }; return {nm: g(/^Display name$/i), upn: g(/^User principal name$/i), lic: g(/^Licenses$/i), blk: /true/i.test(key(o, /^Block credential$/i)),
      oid: g(/^Object Id$/i), fn: g(/^First name$/i), ln: g(/^Last name$/i), tel: g(/^Phone number$/i) || g(/^Mobile Phone$/i), alt: g(/^Alternate email address$/i), dp: g(/^Department$/i), jw: g(/^Title$/i), cr: g(/^When created$/i)}; }).filter(function (u) { return u.upn; }); }
  catch (e) { $("emAFn").textContent = "Gagal baca fail: " + (e && e.message || "pustaka Excel tak dapat dimuat, semak internet"); return; }
  if (!U.length) { $("emAFn").textContent = ""; return toast("Lajur 'User principal name' tidak dijumpai. Guna fail Export users dari admin center."); }
  if (!confirm("Ganti data dalam DB Emel (" + (EMA.u.length || 0) + " akaun) dengan " + U.length + " akaun dari fail " + f.name + "?")) { $("emAFn").textContent = ""; return; }
  var C = [], cur = [], len = 0; U.forEach(function (u) { var r = [u.upn, u.nm, u.lic, u.blk ? 1 : 0, u.oid, u.fn, u.ln, u.tel, u.alt, u.dp, u.jw, u.cr], l = encodeURIComponent(JSON.stringify(r)).length; if (cur.length && len + l > 6000) { C.push(cur); cur = []; len = 0; } cur.push(r); len += l; }); if (cur.length) C.push(cur);
  try { for (var i = 0; i < C.length; i++) { $("emAFn").textContent = "Menyimpan ke DB Emel " + (i + 1) + "/" + C.length + "... jangan tutup halaman"; await call("emelImport", {mula: i === 0, akhir: i === C.length - 1, fail: f.name, rows: C[i]}); }
    EMA.ok = false; await emALoad(); toast(U.length + " akaun disimpan dalam DB Emel."); }
  catch (e) { $("emAFn").textContent = "Gagal simpan: " + e.message + ". Data dalam DB mungkin separuh, sila muat naik semula."; }
};
async function emALoad() {
  if (EMA.busy) return; EMA.busy = true; $("emAFn").textContent = "Memuatkan data dari DB Emel...";
  try { var j = await call("emel"); EMA.u = (j.akaun || []).map(function (r) { return {upn: r[0], nm: r[1], lic: r[2], blk: r[3] === "YA", oid: r[4] || "", fn: r[5] || "", ln: r[6] || "", tel: r[7] || "", alt: r[8] || "", dp: r[9] || "", jw: r[10] || "", cr: r[11] || ""}; }); EMA.meta = j.meta || {}; EMA.pel = {}; (j.pel || []).forEach(function (r) { var o = {}; try { o = JSON.parse(r[4] || "{}"); } catch (x) {} EMA.pel[String(r[0]).toLowerCase()] = {id: r[1], nm: r[2], kl: r[3], info: o, t: r[5]}; }); EMA.ok = true; EMA.err = "";
    $("emAFn").textContent = EMA.u.length + " akaun dalam DB Emel" + (EMA.meta.tarikh ? ", dikemas kini " + EMA.meta.tarikh : "") + (EMA.meta.fail ? " (" + EMA.meta.fail + ")" : "") + ".";
    emASave(); }
  catch (e) { EMA.err = e.message === "bad" ? "Apps Script belum dikemas kini. Tampal Code.gs baharu dan Deploy > New version." : "Gagal muat DB Emel: " + e.message; $("emAFn").textContent = EMA.err; }
  EMA.busy = false; rEmA(); rEm(); if (VIEW === "dash") dashEm();
}
$("emAY").onchange = rEmA; $("emAG").onchange = rEmA; $("emAQ").oninput = rEmA;
$("emAXls").onclick = function () {
  var R = emARows(); if (!R.length) return toast("Muat naik fail eksport dulu.");
  var Y = $("emAY").value, keys = R.map(function (r) { return r.g; }).filter(function (g, i, a) { return a.indexOf(g) === i; }), H = ["BIL", "NAMA", "EMEL", "MASUK", "LESEN", "DISEKAT"];
  var sh = function (k) { var L = R.filter(function (r) { return r.g === k; }); return {sheet: k.replace(/[\\\/?*\[\]:]/g, "").slice(0, 31), title: k.toUpperCase() + " (SESI " + Y + ")", sub: L.length + " akaun", xh: H, xr: L.map(function (r, i) { return [i + 1, r.nm, r.upn, r.m, r.lic, r.blk ? "YA" : ""]; }), filter: true}; };
  var sum = {sheet: "Ringkasan", title: "AKAUN MICROSOFT 365 MRSM ARAU MENGIKUT TINGKATAN (SESI " + Y + ")", sub: R.length + " akaun", xh: ["KUMPULAN", "BIL"], xr: keys.map(function (k) { return [k, R.filter(function (r) { return r.g === k; }).length]; })};
  sum.extra = keys.map(sh); doXls(sum);
};
rEmA();
function emASel() { var g = $("emAG").value || "Tamat (alumni)"; return {g: g, L: emARows().filter(function (r) { return r.g === g; })}; }
$("emADel").onclick = function () {
  var x = emASel(); if (!x.L.length) return toast("Tiada akaun dalam kumpulan " + x.g + ".");
  if (/Bukan pelajar/.test(x.g) && !confirm("Ini akaun staf / homeroom. Pasti nak jana CSV padam?")) return;
  var csv = ["version:v1.0", "UserPrincipalName or Object ID [UPN or objectId] Required"].concat(x.L.map(function (r) { return r.upn; })).join("\r\n") + "\r\n";
  var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], {type: "text/csv"})); a.download = "Padam_" + x.g.replace(/[^A-Za-z0-9]+/g, "_").replace(/_+$/, "") + "_" + $("emAY").value + ".csv"; a.click();
  toast(x.L.length + " akaun (" + x.g + ") dalam CSV padam pukal.");
};
$("emACp").onclick = function () { var x = emASel(); if (!x.L.length) return toast("Tiada akaun."); navigator.clipboard.writeText(x.L.map(function (r) { return r.upn; }).join("\n")).then(function () { toast(x.L.length + " emel (" + x.g + ") disalin."); }); };

/* ---------- papan pemuka: MyPerformance & Emel ---------- */
function dashMyp() {
  var adm = USER && USER.peranan === "pentadbir"; $("dMyp").classList.toggle("hide", !adm); if (!adm) return;
  var y0 = new Date().getFullYear();
  if (!P3.ok && !P3.busy && !P3.err) p3Load();
  if (!SK.ok && !SK.busy && !SK.err) skLoad();
  if (!P3.ok) $("dP3").innerHTML = '<p class="small">' + (P3.err ? "Gagal muat data P3P. Buka menu P3P dan tekan Muat semula." : "Memuatkan data P3P...") + "</p>";
  else {
    var ys = P3.nilai.map(function (n) { return +n.TAHUN; }), y = ys.indexOf(y0 + 1) >= 0 ? y0 + 1 : y0, R = P3.nilai.filter(function (n) { return +n.TAHUN === y; });
    var C = {}; R.forEach(function (n) { [n.PPP].concat(p3Ids(n, "PRS2"), p3Ids(n, "PRS3")).filter(Boolean).forEach(function (id) { if (p3Jab(id) !== "LUAR MRSM ARAU") C[id] = (C[id] || 0) + 1; }); });
    var kos = R.filter(function (n) { return !n.PPP || !p3Ids(n, "PRS2").length || !p3Ids(n, "PRS3").length; }).length;
    var ids = Object.keys(C), lb = ids.filter(function (i) { return C[i] >= 5; }), tot = ids.reduce(function (a, i) { return a + C[i]; }, 0);
    var top = ids.sort(function (a, b) { return C[b] - C[a]; }).slice(0, 5), mx = top.length ? C[top[0]] : 1;
    var J = {}; R.forEach(function (n) { var j = p3Jab(n.PYD); J[j] = (J[j] || 0) + 1; });
    $("dP3T").textContent = "P3P Nilai Sepunya " + y;
    $("dP3").innerHTML = '<div class="stats">' + [[R.length, "PYD", "var(--ac)"], [kos, "belum lengkap", kos ? "#d9534f" : "#888"], [ids.length ? (tot / ids.length).toFixed(1) : 0, "purata beban / penilai", "#7a52c7"], [lb.length, "penilai 5+ lantikan", lb.length ? "#d98a1c" : "#888"]].map(function (x) { return '<div class="st" style="--c:' + x[2] + '"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("") + "</div>" +
      '<p class="small" style="margin:6px 0 4px"><b>PYD ikut jabatan</b></p>' + Object.keys(J).sort(function (a, b) { return p3JabN(a) - p3JabN(b); }).map(function (k) { return hb(k, J[k], R.length, J[k]); }).join("") +
      '<p class="small" style="margin:10px 0 4px"><b>Beban penilai tertinggi</b> (PPP + PRS2 + PRS3)</p>' + top.map(function (i) { return hb(p3Nm(i), C[i], mx, C[i]); }).join("");
  }
  if (!SK.ok) $("dSk").innerHTML = '<p class="small">' + (SK.err ? esc(SK.err) : "Memuatkan SKU...") + "</p>";
  else {
    var sy = SK.rows.map(function (r) { return +r.TAHUN; }), t = sy.indexOf(y0 + 1) >= 0 ? y0 + 1 : y0, S = SK.rows.filter(function (r) { return +r.TAHUN === t; });
    var K = {}; S.forEach(function (r) { var k = String(r.KUMPULAN || "").replace(/^PELAKSANA - .*/, "PELAKSANA"); K[k] = (K[k] || 0) + 1; });
    var nk = uniq(S.map(function (r) { return r.KUMPULAN; })).length, ns = uniq(S.map(function (r) { return r.KOD; })).length, mk = Math.max.apply(null, Object.values(K).concat(1));
    $("dSkT").textContent = "SKU Agensi " + t;
    $("dSk").innerHTML = '<div class="stats">' + [[S.length, "sub SKU", "var(--ac)"], [nk, "kumpulan", "#3b6fd8"], [ns, "SKU / strategi", "#7a52c7"]].map(function (x) { return '<div class="st" style="--c:' + x[2] + '"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("") + "</div>" +
      (S.length ? '<p class="small" style="margin:6px 0 4px"><b>Sub SKU ikut kumpulan</b></p>' + Object.keys(K).sort(function (a, b) { return K[b] - K[a]; }).map(function (k) { return hb(k, K[k], mk, K[k]); }).join("") : '<p class="small">Belum ada SKU tahun ' + t + ". Muat naik Excel SKU dalam menu SKU Agensi.</p>");
  }
}
function emASave() { // simpan ringkasan (bilangan sahaja, tiada nama) dalam pelayar untuk papan pemuka
  if (!EMA.u.length) return; var Y = new Date().getFullYear(), G = {};
  EMA.u.forEach(function (u) { var g = emAGrp(u, Y), x = G[g.g] = G[g.g] || {k: g.k, n: 0, a3: 0, a1: 0}; x.n++; var l = emALes(u.lic); if (l === "A3") x.a3++; else if (l === "A1") x.a1++; });
  try { localStorage.setItem("emDash", JSON.stringify({t: new Date().toISOString(), Y: Y, n: EMA.u.length, G: G})); } catch (e) {}
}
function dashEm() {
  var adm = USER && USER.peranan === "pentadbir"; $("dEm").classList.toggle("hide", !adm); if (!adm) return;
  if (!EMA.ok && !EMA.busy && !EMA.err) emALoad();
  var d = null; try { d = JSON.parse(localStorage.getItem("emDash") || "null"); } catch (e) {}
  if (!d) { $("dEmB").innerHTML = '<p class="small">Belum ada analisis. Buka <b>Emel MRSM &gt; Akaun Pelajar (M365)</b> dan muat naik fail Export users dari admin center.</p>'; return; }
  var G = d.G, ks = Object.keys(G).sort(function (a, b) { return G[a].k - G[b].k; }), pel = ks.filter(function (k) { return /^Tingkatan/.test(k); }), al = G["Tamat (alumni)"] || {n: 0, a3: 0, a1: 0};
  var np = pel.reduce(function (a, k) { return a + G[k].n; }, 0), mx = Math.max.apply(null, pel.map(function (k) { return G[k].n; }).concat(1));
  $("dEmT").textContent = "Akaun Microsoft 365 (sesi " + d.Y + ")";
  $("dEmB").innerHTML = '<div class="stats">' + [[d.n, "jumlah akaun", "var(--ac)"], [np, "pelajar aktif", "#3b6fd8"], [al.n, "alumni (boleh dipadam)", al.n ? "#d98a1c" : "#888"], [al.a3 + al.a1, "lesen alumni boleh dibebaskan", al.n ? "#c0392b" : "#888"], [(G["Bukan pelajar (staf / homeroom)"] || {n: 0}).n, "staf / homeroom", "#7a52c7"]].map(function (x) { return '<div class="st" style="--c:' + x[2] + '"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>"; }).join("") + "</div>" +
    pel.map(function (k) { return hb(k, G[k].n, mx, G[k].n + " (A3 " + G[k].a3 + ", A1 " + G[k].a1 + ")"); }).join("") +
    '<p class="small" style="margin-top:8px">Dari DB Emel' + (EMA.meta && EMA.meta.tarikh ? ", dikemas kini " + esc(EMA.meta.tarikh) : "") + '. Muat naik eksport baru dalam Emel MRSM untuk kemas kini.</p>';
}

$("emAB").onclick = function (e) {
  var tr = e.target.closest("tr[data-i]"); if (!tr || !EMA.L) return; var r = EMA.L[+tr.dataset.i]; if (!r) return;
  var id = String(r.upn).split("@")[0].toUpperCase(), m = /^RA(\d{2})(\d)(\d+)$/.exec(id), Y = $("emAY").value;
  var row = function (k, v) { return "<tr><th style=\"width:38%;text-align:left\">" + k + "</th><td>" + v + "</td></tr>"; };
  $("dEmDh").textContent = r.nm || id;
  $("dEmDb").innerHTML = '<table style="margin-top:10px">' + row("Nama", esc(r.nm)) + row("Emel", '<a href="mailto:' + esc(r.upn) + '">' + esc(r.upn) + "</a>") + row("ID daftar", esc(m ? id : "-")) +
    (m ? row("Tahun masuk", "20" + m[1]) + row("Masuk tingkatan", "Tingkatan " + m[2]) + row("No. giliran", m[3]) : "") +
    row("Kumpulan (sesi " + esc(Y) + ")", "<b>" + esc(r.g) + "</b>") + row("First name", esc(r.fn || "-")) + row("Last name", esc(r.ln || "-")) + row("Telefon", esc(r.tel || "-")) + row("Emel alternatif", esc(r.alt || "-")) +
    row("Department", esc(r.dp || "-")) + row("Job title", esc(r.jw || "-")) + row("Dicipta", esc(r.cr || "-")) + row("Lesen", esc(r.lic || "-")) + row("Sign-in", r.blk ? '<b style="color:var(--red)">Disekat</b>' : "Aktif") + "</table>" +
    '<div class="bar" style="margin-top:12px"><button class="btn" style="margin:0" id="dEmCp">Salin emel</button>' + (r.oid ? '<a class="b2" style="text-decoration:none" target="_blank" rel="noopener" href="https://entra.microsoft.com/#view/Microsoft_AAD_UsersAndTenants/UserProfileMenuBlade/~/overview/userId/' + encodeURIComponent(r.oid) + '">Buka dalam Entra (reset / sekat / padam)</a>' : "") + "</div>" +
    (function () { var P = (EMA.pel || {})[String(r.upn).toLowerCase()]; if (!P) return '<p class="small">Tiada maklumat pelajar tambahan. Ia disimpan bila hang jana emel dari fail pendaftaran dalam langkah 1.</p>';
      return '<h3 style="margin:14px 0 4px;font-size:15px">Maklumat pelajar</h3><table>' + (P.kl ? row("Kelas", esc(P.kl)) : "") + Object.keys(P.info).map(function (k) { return row(esc(k), esc(P.info[k])); }).join("") + "</table>" + (P.t ? '<p class="small">Dikemas kini ' + esc(P.t) + "</p>" : ""); })() +
    '<p class="small">Kumpulan kelas (Groups) tiada dalam fail eksport M365.</p>';
  $("dEmCp").onclick = function () { navigator.clipboard.writeText(r.upn).then(function () { toast("Emel disalin."); }); };
  $("dEmD").classList.remove("hide");
};

/* ---------- PEMANTAUAN MYPERFORMANCE ---------- */
var MP = {rows: [], komp: [], meta: {}, tab: "sum"}, MP_PPS = /PENILAIAN SEMULA/i;
function mpPps(r) { return MP.komp.filter(function (c) { return MP_PPS.test(r.k["_" + c] || ""); }); }
function mpDoneGuess(v) { v = String(v).trim().toUpperCase(); if (!v) return false; if (/PENILAIAN SEMULA|PERMOHONAN|RAYUAN|BELUM|TIDAK|TAK |X$|^X|GAGAL|KOSONG|DRAF|DRAFT|^0+%?$|^-$|PENDING|INCOMPLETE|NOT/.test(v)) return false; return /SELESAI|LENGKAP|SIAP|^YA$|^Y$|✓|✔|√|DISAHKAN|DILULUSKAN|^SAH|TELAH|DONE|COMPLETE|^100(\.0+)?%?$|DIHANTAR|HANTAR|SUBMIT|^TRUE$|^1$/.test(v); }
async function mpLoad() {
  MP.busy = true; $("mpInfo").textContent = "Memuatkan data pemantauan...";
  try { var j = await call("mp"); MP.komp = []; try { MP.komp = JSON.parse(j.meta.komp || "[]"); } catch (e) {}
    MP.rows = (j.rows || []).map(function (r) { var k = {}; try { k = JSON.parse(r[5] || "{}"); } catch (e) {} MP.komp.forEach(function (c) { if (MP_PPS.test(k["_" + c] || "")) k[c] = 0; }); return {nm: r[0], kp: r[1], jw: r[2], kat: r[3], pp: r[4], k: k}; });
    MP.meta = j.meta || {}; MP.ok = true; MP.err = ""; }
  catch (e) { MP.err = e.message === "bad" ? "Apps Script belum dikemas kini. Tampal Code.gs baharu dan Deploy > New version." : "Gagal muat: " + e.message; }
  MP.busy = false; if (VIEW === "mp") rMp(); if (VIEW === "dash") dashMyp();
}
function mpAll(r) { return MP.komp.length > 0 && MP.komp.every(function (c) { return r.k[c] === 1; }); }
function mpBar(v, c, w) { return '<div style="display:flex;align-items:center;gap:8px"><span style="min-width:46px">' + v.toFixed(1) + '%</span><div style="flex:1;height:6px;background:#e5e7e2;border-radius:3px"><i style="display:block;height:6px;border-radius:3px;background:' + c + ";width:" + Math.min(100, w == null ? v : w) + '%"></i></div></div>'; }
function mpPPRows() { var P = {}; MP.rows.forEach(function (r) { var k = r.pp || "(tiada PP)", x = P[k] = P[k] || {pp: k, n: 0, s: 0}; x.n++; if (mpAll(r)) x.s++; }); return Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return b.n - a.n || a.pp.localeCompare(b.pp, "ms"); }); }
function mpList() { var q = $("mpQ").value.trim().toLowerCase(), f = $("mpF").value, fp = $("mpFP").value;
  return MP.rows.filter(function (r) { var a = mpAll(r); return (!f || (f === "p" ? mpPps(r).length > 0 : (f === "s") === a)) && (!fp || r.pp === fp) && (!q || [r.nm, r.pp, r.kp, r.jw].join(" ").toLowerCase().indexOf(q) >= 0); }); }
function rMp() {
  if (MP.err) { $("mpInfo").textContent = MP.err; return; } if (!MP.ok) return;
  var R = MP.rows, N = R.length, K = MP.komp, S = R.filter(mpAll).length;
  $("mpInfo").innerHTML = N ? '<div style="font-weight:700;color:var(--ac)">' + esc(MP.meta.fail || "-") + '</div><div class="small" style="margin-top:4px"><b>Tarikh &amp; Masa Upload Terakhir</b></div><div style="font-weight:700">' + esc(String(MP.meta.tarikh || "-").replace(/^'/, "")) + '</div><div class="small">Kaedah import: Gantikan semua data</div>' : '<span class="small">Belum ada data. Tekan <b>Muat naik Laporan Keseluruhan</b> dan pilih fail Excel dari HRMIS MyPerformance.</span>';
  var KD = K.length ? K : ["SKU", "P&S", "KF", "KTL", "Nilai Sepunya"], pf = function (n) { return N ? (100 * n / N).toFixed(1) + "%" : "0.0%"; };
  $("mpKc").textContent = "Komponen dalam pengiraan: " + K.length;
  $("mpS").innerHTML = "<div><span>Jumlah PYD</span><b>" + N + '</b></div><div class="ok"><span>Semua komponen selesai</span><b>' + S + " / " + N + "</b><i>" + pf(S) + ' keseluruhan</i><em><u style="width:' + (N ? 100 * S / N : 0) + '%"></u></em></div>' +
    KD.map(function (c) { var n = R.filter(function (r) { return r.k[c] === 1; }).length; return "<div><span>" + esc(c) + " selesai</span><b>" + n + "</b><i>" + pf(n) + "</i></div>"; }).join("") + (function () { var n = R.filter(function (r) { return mpPps(r).length; }).length; return n ? '<div style="cursor:pointer;border-color:#d9c6f2;background:#f7f1fd" onclick="$(\'mpF\').value=\'p\';$(\'mpTabs\').querySelector(\'[data-t=pyd]\').click();rMp()"><span>Di PPS</span><b style="color:#6a3aa8">' + n + "</b><i>klik untuk senarai</i></div>" : ""; })();
  var pc = N ? 100 * S / N : 0, deg = pc * 3.6;
  $("mpDonut").innerHTML = '<div style="display:flex;align-items:center;gap:24px;flex-wrap:wrap"><div style="width:170px;height:170px;border-radius:50%;background:conic-gradient(#2e8b57 0 ' + deg + 'deg,#e5e9ee ' + deg + 'deg 360deg);display:flex;align-items:center;justify-content:center"><div style="width:120px;height:120px;border-radius:50%;background:var(--card);display:flex;flex-direction:column;align-items:center;justify-content:center"><b style="font-size:24px">' + pc.toFixed(1) + '%</b><span class="small">Selesai semua</span></div></div><div class="small"><div><span style="color:#2e8b57">&#9679;</span> Selesai semua: ' + S + '</div><div style="margin-top:6px"><span style="color:#cfd5dc">&#9679;</span> Belum selesai: ' + (N - S) + "</div></div></div>";
  $("mpKB").innerHTML = KD.map(function (c) { var n = R.filter(function (r) { return r.k[c] === 1; }).length; return '<div class="mpbr"><span>' + esc(c) + '</span><div><i style="background:#2f73c9;width:' + (N ? 100 * n / N : 0) + '%"></i></div><b style="text-align:right">' + n + " / " + N + "</b></div>"; }).join("");
  // carta: pecahan status sebenar
  var PAL = ["#2e8b57", "#2f73c9", "#d98a1c", "#8e5cc2", "#c0392b", "#16a2a2", "#9aa3ad", "#e0b100"];
  $("mpCart").innerHTML = K.map(function (c) { var V = {}; R.forEach(function (r) { var v = r.k["_" + c] || "(kosong)"; V[v] = V[v] || {n: 0, ok: r.k[c] === 1}; V[v].n++; });
    var ks = Object.keys(V).sort(function (a, b) { return (V[b].ok - V[a].ok) || V[b].n - V[a].n; }), j = 1;
    var col = ks.map(function (v) { return V[v].ok ? PAL[0] : PAL[j++ % PAL.length]; });
    return '<div style="margin:14px 0"><b>' + esc(c) + '</b><div style="display:flex;height:16px;border-radius:6px;overflow:hidden;margin:6px 0;background:#e5e7e2">' + ks.map(function (v, i) { return '<i title="' + esc(v) + ": " + V[v].n + '" style="display:block;background:' + col[i] + ";width:" + (100 * V[v].n / N) + '%"></i>'; }).join("") + '</div><div class="small" style="display:flex;flex-wrap:wrap;gap:4px 14px">' + ks.map(function (v, i) { return '<span><span style="color:' + col[i] + '">&#9632;</span> ' + esc(v) + ": <b>" + V[v].n + "</b></span>"; }).join("") + "</div></div>"; }).join("") || '<p class="small">Tiada data.</p>';
  $("mpCartPP").innerHTML = mpPPRows().map(function (x) { var v = x.n ? 100 * x.s / x.n : 0; return '<div class="mpbr" style="grid-template-columns:minmax(140px,260px) 1fr 110px"><span>' + esc(x.pp) + '</span><div><i style="background:#2e8b57;width:' + v + '%"></i></div><b style="text-align:right">' + x.s + " / " + x.n + " (" + v.toFixed(0) + "%)</b></div>"; }).join("") || '<p class="small">Tiada data.</p>';
  // kategori
  var C = {}; R.forEach(function (r) { var k = r.kat || r.jw || "(tiada)", x = C[k] = C[k] || {n: 0, s: 0, c: {}}; x.n++; if (mpAll(r)) x.s++; K.forEach(function (c) { if (r.k[c] === 1) x.c[c] = (x.c[c] || 0) + 1; }); });
  $("mpKH").innerHTML = "<tr><th>Kategori</th><th>PYD</th>" + K.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "<th>Selesai semua</th><th style=\"min-width:140px\">Kemajuan</th></tr>";
  $("mpKT").innerHTML = Object.keys(C).sort(function (a, b) { return C[b].n - C[a].n; }).map(function (k) { var x = C[k]; return "<tr><td><b>" + esc(k) + "</b></td><td>" + x.n + "</td>" + K.map(function (c) { return "<td>" + (x.c[c] || 0) + "</td>"; }).join("") + "<td>" + x.s + "</td><td>" + mpBar(x.n ? 100 * x.s / x.n : 0, "#2e8b57") + "</td></tr>"; }).join("");
  // PP
  var P = mpPPRows(), mx = P.length ? P[0].n : 1;
  $("mpPP").innerHTML = P.map(function (x, i) { return "<tr><td>" + (i + 1) + "</td><td><b>" + esc(x.pp) + "</b></td><td>" + x.n + '</td><td style="color:var(--grn)">' + x.s + '</td><td style="color:#c77700">' + (x.n - x.s) + "</td><td>" + mpBar(x.n ? 100 * x.s / x.n : 0, "#2e8b57") + "</td><td>" + mpBar(N ? 100 * x.n / N : 0, "#d98a1c", 100 * x.n / mx) + "</td></tr>"; }).join("") || '<tr><td colspan="7" class="small">Tiada data.</td></tr>';
  // senarai
  var fp = $("mpFP").value; $("mpFP").innerHTML = '<option value="">Semua PP</option>' + P.map(function (x) { return "<option" + (x.pp === fp ? " selected" : "") + ">" + esc(x.pp) + "</option>"; }).join("");
  var L = mpList();
  $("mpLH").innerHTML = "<tr><th>BIL</th><th>NAMA PYD</th><th>PP</th>" + K.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "<th>STATUS</th></tr>";
  var ic = function (v) { return v === 1 ? '<span style="color:#2e8b57;font-weight:700">&#10003;</span>' : '<span style="color:#c0392b">&#10007;</span>'; };
  $("mpLB").innerHTML = L.map(function (r, i) { var a = mpAll(r); return "<tr><td>" + (i + 1) + "</td><td><b>" + esc(r.nm) + '</b><div class="small">' + esc([r.kp, r.jw].filter(Boolean).join(" · ")) + "</div></td><td class=small>" + esc(r.pp) + "</td>" + K.map(function (c) { return '<td title="' + esc(r.k["_" + c] || "") + '">' + (MP_PPS.test(r.k["_" + c] || "") ? '<b style="color:#6a3aa8;font-size:11px">PPS</b>' : ic(r.k[c])) + "</td>"; }).join("") + '<td><b style="color:' + (a ? "#2e8b57" : "#c77700") + '">' + (a ? "Selesai" : "Belum") + "</b>" + (mpPps(r).length ? ' <span class="small" style="background:#efe4fb;color:#6a3aa8;border-radius:8px;padding:1px 6px;white-space:nowrap">Di PPS: ' + esc(mpPps(r).join(", ")) + "</span>" : "") + "</td></tr>"; }).join("") || '<tr><td colspan="9" class="small">Tiada PYD.</td></tr>';
}
$("mpTabs").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; MP.tab = b.dataset.t; this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); }); ["sum", "cart", "kat", "pp", "pyd"].forEach(function (t) { $("mpT-" + t).classList.toggle("hide", t !== MP.tab); }); };
$("mpQ").oninput = rMp; $("mpF").onchange = rMp; $("mpFP").onchange = rMp;
// --- muat naik
$("mpUp").onclick = function () { $("mpFile").value = ""; $("mpFile").click(); };
$("mpCan").onclick = function () { $("mpMap").classList.add("hide"); MP.up = null; };
$("mpFile").onchange = async function () {
  var f = this.files[0]; if (!f) return; $("mpMsg").textContent = "";
  try { await loadXLSX(); var wb = XLSX.read(await f.arrayBuffer(), {type: "array"}), W = {};
    wb.SheetNames.forEach(function (n) { var A = XLSX.utils.sheet_to_json(wb.Sheets[n], {header: 1, defval: "", raw: false}); if (A.some(function (r) { return r.some(function (c) { return String(c).trim(); }); })) W[n] = {A: A, M: wb.Sheets[n]["!merges"] || []}; });
    var ns = Object.keys(W); if (!ns.length) throw new Error("fail kosong");
    MP.up = {fn: f.name, W: W}; $("mpMS").innerHTML = ns.map(function (n) { return "<option>" + esc(n) + "</option>"; }).join(""); $("mpMS").value = ns.sort(function (a, b) { return W[b].A.length - W[a].A.length; })[0];
    $("mpMSw").classList.toggle("hide", ns.length < 2); mpGuess(); $("mpMap").classList.remove("hide"); $("mpMap").scrollIntoView({behavior: "smooth", block: "start"}); }
  catch (e) { toast("Gagal baca fail: " + (e && e.message || "pustaka Excel tak dapat dimuat")); }
};
function mpGuess() {
  var w = MP.up.W[$("mpMS").value], A = w.A, hr = -1;
  for (var i = 0; i < Math.min(A.length, 15); i++) if (A[i].some(function (c) { return /NAMA|NAME/i.test(c); }) && A[i].filter(function (c) { return String(c).trim(); }).length >= 3) { hr = i; break; }
  if (hr < 0) hr = 0;
  // tajuk 2 baris (sel bergabung): gabung baris atas jika ada
  var nc = Math.max.apply(null, A.slice(hr, hr + 3).map(function (r) { return r.length; })), top = [];
  if (hr > 0) { var T = A[hr - 1] || [], last = ""; for (var c = 0; c < nc; c++) { var t = String(T[c] || "").trim(); if (t) last = t; else if (!w.M.some(function (m) { return m.s.r === hr - 1 && m.s.c <= c && m.e.c >= c; })) last = ""; top.push(last); } }
  var H = [], sub = A[hr + 1] || [], useSub = false;
  // jika baris selepas tajuk juga tajuk (tiada nama orang), gabungkan
  if (sub.filter(function (c) { return String(c).trim(); }).length >= 2 && !sub.some(function (c) { return /\b(BIN|BINTI|BT)\b/i.test(c); }) && sub.every(function (c) { return String(c).length < 40; })) useSub = true;
  var hdr = A[hr], lastH = "";
  for (c = 0; c < nc; c++) { var h = String(hdr[c] || "").trim(); if (h) lastH = h; else if (useSub && w.M.some(function (m) { return m.s.r === hr && m.s.c <= c && m.e.c >= c; })) h = lastH;
    var parts = [top[c] && top[c] !== h ? top[c] : "", h, useSub ? String(sub[c] || "").trim() : ""].filter(Boolean); H.push(parts.join(" - ") || "Lajur " + (c + 1)); }
  MP.up.hr = hr + (useSub ? 2 : 1); MP.up.H = H;
  var U = H.map(function (h) { return h.toUpperCase(); }), D = A.slice(MP.up.hr);
  var pick = function (f) { for (var k = 0; k < U.length; k++) if (f(U[k])) return k; return -1; };
  var isPP = function (h) { return /\bPP\b|PPP|PENILAI|PENYELIA/.test(h); };
  var nm = pick(function (h) { return /NAMA|NAME/.test(h) && /PYD|PEGAWAI YANG DINILAI|STAF|PEGAWAI/.test(h) && !isPP(h); }); if (nm < 0) nm = pick(function (h) { return /NAMA|NAME/.test(h) && !isPP(h); });
  var kp = pick(function (h) { return /NO\.? ?K\/?P|MYKAD|KAD PENGENALAN|\bIC\b/.test(h) && !isPP(h); });
  var pp = pick(function (h) { return isPP(h) && /NAMA|NAME/.test(h); }); if (pp < 0) pp = pick(function (h) { return isPP(h) && !/K\/?P|IC|GRED|JAWATAN/.test(h); });
  var jw = pick(function (h) { return /JAWATAN|DESIGNATION/.test(h) && !isPP(h); }); if (jw < 0) jw = pick(function (h) { return /SKIM/.test(h) && !isPP(h); });
  MP.up.gr = pick(function (h) { return /GRED/.test(h) && !isPP(h); });
  var kt = pick(function (h) { return /KATEGORI|KUMPULAN/.test(h) && !isPP(h); }); if (kt < 0) kt = pick(function (h) { return /BAHAGIAN|JABATAN|UNIT/.test(h) && !isPP(h); });
  var o = function (v) { return '<option value="-1">(tiada)</option>' + H.map(function (h, k) { return '<option value="' + k + '"' + (k === v ? " selected" : "") + ">" + esc(h) + "</option>"; }).join(""); };
  $("mpMN").innerHTML = o(nm); $("mpMK").innerHTML = o(kp); $("mpMP").innerHTML = o(pp); $("mpMJ").innerHTML = o(jw); $("mpMC").innerHTML = o(kt);
  // komponen: tajuk dikenali ATAU lajur yang nilainya kelihatan status
  var used = [nm, kp, pp, jw, kt];
  var KC = H.map(function (h, k) { var u = U[k], vals = D.map(function (r) { return String(r[k] == null ? "" : r[k]).trim(); }).filter(Boolean), uq = uniq(vals);
    var name = /\bSKU\b|P\s*&\s*S|PERANCANGAN|\bKF\b|FUNGSIONAL|\bKTL\b|TERAS|NILAI SEPUNYA|\bNS\b|\bSKT\b|LNPT/.test(u), stat = vals.length && uq.length <= 8 && vals.filter(mpDoneGuess).length > 0;
    return {k: k, on: used.indexOf(k) < 0 && (name || stat) && !/BIL|^NO\.?$|TARIKH|DATE/.test(u), cand: used.indexOf(k) < 0 && uq.length <= 12 && vals.length > 0}; }).filter(function (x) { return x.cand || x.on; });
  $("mpMKomp").innerHTML = KC.map(function (x) { return '<label style="display:flex;gap:5px;align-items:center;margin:0"><input type="checkbox" style="width:auto" data-k="' + x.k + '"' + (x.on ? " checked" : "") + ">" + esc(H[x.k]) + "</label>"; }).join("") || "Tiada lajur status dijumpai.";
  ["mpMN", "mpMK", "mpMP", "mpMJ", "mpMC"].forEach(function (id) { $(id).onchange = mpVals; }); $("mpMKomp").onchange = mpVals; mpVals();
}
function mpKName(h) { // nama pendek komponen (ikut paparan HRMIS)
  var u = String(h).replace(/^STATUS[_\s-]*/i, "").replace(/[_\s-]*STATUS$/i, "").trim(), U = u.toUpperCase().replace(/[_\s]/g, "");
  if (/^SKU/.test(U)) return "SKU"; if (/PENGLIBATAN|SUMBANGAN|^P&S/.test(U)) return "P&S"; if (/FUNGSIAN|FUNGSIONAL|^KF$/.test(U)) return "KF";
  if (/TINGKAHLAKU|TERAS|^KTL$/.test(U)) return "KTL"; if (/NILAISEPUNYA|^NS$/.test(U)) return "Nilai Sepunya"; return u.replace(/_/g, " ");
}
function mpKs() { return [].slice.call($("mpMKomp").querySelectorAll("input:checked")).map(function (i) { return +i.dataset.k; }); }
function mpVals() { // senarai nilai berbeza dalam lajur komponen, tanda yang dianggap selesai
  var A = MP.up.W[$("mpMS").value].A.slice(MP.up.hr), ks = mpKs(), V = {};
  A.forEach(function (r) { ks.forEach(function (k) { var v = String(r[k] == null ? "" : r[k]).trim(); V[v] = (V[v] || 0) + 1; }); });
  var keep = {}; [].slice.call($("mpMVal").querySelectorAll("input")).forEach(function (i) { keep[i.dataset.v] = i.checked; });
  $("mpMVal").innerHTML = Object.keys(V).sort(function (a, b) { return V[b] - V[a]; }).slice(0, 40).map(function (v) { var on = v in keep ? keep[v] : mpDoneGuess(v); return '<label style="display:flex;gap:5px;align-items:center;margin:0"><input type="checkbox" style="width:auto" data-v="' + esc(v) + '"' + (on ? " checked" : "") + ">" + esc(v || "(kosong)") + ' <span style="color:#888">(' + V[v] + ")</span></label>"; }).join("") || "Pilih lajur komponen dulu.";
  $("mpMVal").onchange = mpPrev; mpPrev();
}
function mpBuild() {
  var A = MP.up.W[$("mpMS").value].A.slice(MP.up.hr), H = MP.up.H, ks = mpKs(), ok = {};
  [].slice.call($("mpMVal").querySelectorAll("input:checked")).forEach(function (i) { ok[i.dataset.v] = 1; });
  var g = function (r, id) { var k = +$(id).value; return k < 0 ? "" : String(r[k] == null ? "" : r[k]).replace(/\s+/g, " ").trim(); };
  var KN = ks.map(function (k) { return mpKName(H[k]); });
  var R = A.map(function (r) { var o = {}; ks.forEach(function (k, i) { var v = String(r[k] == null ? "" : r[k]).trim(); o[KN[i]] = ok[v] && !MP_PPS.test(v) ? 1 : 0; o["_" + KN[i]] = v; }); var gr = MP.up.gr >= 0 && MP.up.gr !== +$("mpMJ").value ? String(r[MP.up.gr] == null ? "" : r[MP.up.gr]).trim() : ""; return {nm: g(r, "mpMN"), kp: g(r, "mpMK"), jw: [g(r, "mpMJ"), gr].filter(Boolean).join(" "), kat: g(r, "mpMC"), pp: g(r, "mpMP"), k: o}; })
    .filter(function (r) { return r.nm && !/^(JUMLAH|TOTAL|BIL)/i.test(r.nm) && /[A-Za-z]{2}/.test(r.nm); });
  return {R: R, K: KN};
}
function mpPrev() { var b = mpBuild(), s = b.R.filter(function (r) { return b.K.length && b.K.every(function (c) { return r.k[c] === 1; }); }).length;
  $("mpMPv").innerHTML = "Pratonton: <b>" + b.R.length + " PYD</b>, " + b.K.length + " komponen (" + esc(b.K.join(", ")) + "), <b>" + s + "</b> selesai semua." + (b.R[0] ? " Contoh: " + esc(b.R[0].nm) + (b.R[0].pp ? " (PP: " + esc(b.R[0].pp) + ")" : "") : ""); }
$("mpMS").onchange = mpGuess;
$("mpGo").onclick = async function () {
  var b = mpBuild(), m = $("mpMsg"), btn = this; if (!b.R.length) return toast("Tiada PYD dibaca. Semak lajur Nama PYD.");
  if (!b.K.length) return toast("Tanda sekurang-kurangnya satu lajur komponen.");
  if (MP.rows.length && !confirm("Ganti " + MP.rows.length + " PYD sedia ada dengan " + b.R.length + " PYD dari " + MP.up.fn + "?")) return;
  var C = [], cur = [], len = 0; b.R.forEach(function (r) { var a = [r.nm, r.kp, r.jw, r.kat, r.pp, JSON.stringify(r.k)], l = encodeURIComponent(JSON.stringify(a)).length; if (cur.length && len + l > 6000) { C.push(cur); cur = []; len = 0; } cur.push(a); len += l; }); if (cur.length) C.push(cur);
  btn.disabled = true;
  try { for (var i = 0; i < C.length; i++) { m.textContent = "Menyimpan " + (i + 1) + "/" + C.length + "... jangan tutup halaman"; await call("mpImport", {mula: i === 0, akhir: i === C.length - 1, fail: MP.up.fn, komp: JSON.stringify(b.K), rows: C[i]}); }
    m.textContent = ""; $("mpMap").classList.add("hide"); MP.up = null; toast(b.R.length + " PYD disimpan."); await mpLoad(); }
  catch (e) { m.textContent = "Gagal: " + e.message; }
  btn.disabled = false;
};
$("mpXls").onclick = function () {
  if (!MP.rows.length) return toast("Belum ada data."); var K = MP.komp, N = MP.rows.length, P = mpPPRows();
  var L = {sheet: "SENARAI PYD", title: "PEMANTAUAN MYPERFORMANCE - SENARAI PYD", sub: (MP.meta.fail || "") + " · upload " + (MP.meta.tarikh || ""), xh: ["BIL", "NAMA PYD", "NO. KP", "JAWATAN", "KATEGORI", "PP"].concat(K, ["STATUS"]),
    xr: MP.rows.map(function (r, i) { return [i + 1, r.nm, r.kp, r.jw, r.kat, r.pp].concat(K.map(function (c) { return r.k[c] === 1 ? "Selesai" : (r.k["_" + c] || "Belum"); }), [mpAll(r) ? "SELESAI" : "BELUM"]); }), filter: true};
  var S = {sheet: "RINGKASAN", title: "PEMANTAUAN MYPERFORMANCE - RINGKASAN", sub: N + " PYD", xh: ["PERKARA", "BILANGAN", "PERATUS"],
    xr: [["Semua komponen selesai", MP.rows.filter(mpAll).length, +(100 * MP.rows.filter(mpAll).length / N).toFixed(1)]].concat(K.map(function (c) { var n = MP.rows.filter(function (r) { return r.k[c] === 1; }).length; return [c + " selesai", n, +(100 * n / N).toFixed(1)]; }))};
  var A = {sheet: "ANALISIS PP", title: "ANALISIS MENGIKUT PP", sub: P.length + " PP", xh: ["RANKING", "NAMA PP", "JUMLAH PYD", "SELESAI SEMUA", "BELUM SELESAI", "KEMAJUAN (%)", "BAHAGIAN BEBAN (%)"],
    xr: P.map(function (x, i) { return [i + 1, x.pp, x.n, x.s, x.n - x.s, +(x.n ? 100 * x.s / x.n : 0).toFixed(1), +(100 * x.n / N).toFixed(1)]; }), filter: true};
  S.extra = [A, L]; doXls(S);
};
$("mpPrn").onclick = function () {
  if (!MP.rows.length) return toast("Belum ada data."); var L = mpList(), K = MP.komp, f = $("mpF").value, fp = $("mpFP").value, q = $("mpQ").value.trim();
  if (!L.length) return toast("Tiada PYD dalam senarai.");
  var tapis = [f === "s" ? "Selesai semua" : f === "b" ? "Belum selesai" : f === "p" ? "Di PPS (Permohonan Penilaian Semula)" : "Semua status", fp ? "PP: " + fp : "Disusun mengikut PP", q ? 'Carian: "' + q + '"' : ""].filter(Boolean).join(" · ");
  var N = L.length, S = L.filter(mpAll).length, pc = function (n) { return N ? 100 * n / N : 0; };
  var tile = function (l, v, sub, p, hi) { return "<div" + (hi ? ' class="hi"' : "") + "><span>" + esc(l) + "</span><b>" + v + "</b><i>" + sub + '</i><u><s style="width:' + p + '%"></s></u></div>'; };
  var tl = '<div class="tl">' + tile("Jumlah PYD", N, "dalam senarai ini", 100) + tile("Selesai semua", S + " / " + N, pc(S).toFixed(1) + "%", pc(S), true) +
    K.map(function (c) { var n = L.filter(function (r) { return r.k[c] === 1; }).length; return tile(c, n, pc(n).toFixed(1) + "%", pc(n)); }).join("") + "</div>";
  var tk = function (v, raw) { return v === 1 ? '<span class="ok">&#10003;</span>' : MP_PPS.test(raw || "") ? '<span class="pp2">PPS</span>' : '<span class="no">&#10007;</span>'; };
  var grp = !fp, th = function () { return "<table><thead><tr><th style=\"width:26px\">Bil</th><th style=\"text-align:left\">Nama PYD / No. KP</th><th style=\"text-align:left\">Jawatan</th>" + (grp ? "" : "<th style=\"text-align:left\">Pegawai Penilai (PP)</th>") + K.map(function (c) { return "<th>" + esc(c) + "</th>"; }).join("") + "<th>Status</th></tr></thead><tbody>"; };
  var row = function (r, i) { var a = mpAll(r); return '<tr><td style="text-align:center;color:#777">' + (i + 1) + '</td><td class="nm"><b>' + esc(r.nm) + "</b><small>" + esc(r.kp) + '</small></td><td class="jw">' + esc(r.jw) + "</td>" + (grp ? "" : '<td class="pp">' + esc(r.pp) + "</td>") + K.map(function (c) { return '<td class="c" title="' + esc(r.k["_" + c] || "") + '">' + tk(r.k[c], r.k["_" + c]) + "</td>"; }).join("") + '<td class="c" style="width:56px"><span class="pl ' + (a ? "s" : mpPps(r).length ? "p" : "b") + '">' + (a ? "SELESAI" : mpPps(r).length ? "DI PPS" : "BELUM") + "</span></td></tr>"; };
  var tbl;
  if (grp) { var G = {}; L.forEach(function (r) { (G[r.pp || "(tiada PP)"] = G[r.pp || "(tiada PP)"] || []).push(r); });
    tbl = Object.keys(G).sort(function (x, y) { return G[y].length - G[x].length || x.localeCompare(y, "ms"); }).map(function (k, gi) { var A = G[k], s2 = A.filter(mpAll).length, p2 = 100 * s2 / A.length;
      return '<div class="gh"><b><span>PP ' + (gi + 1) + "</span>" + esc(k) + '</b><i>' + A.length + " PYD · selesai semua " + s2 + " (" + p2.toFixed(0) + '%)<u><s style="width:' + p2 + '%"></s></u></i></div>' + th() + A.map(row).join("") + "</tbody></table>"; }).join(""); }
  else tbl = th() + L.map(row).join("") + "</tbody></table>";
  var body = tl + tbl +
    '<div class="lg"><span class="ok">&#10003;</span> selesai &nbsp; <span class="no">&#10007;</span> belum selesai / dalam penilaian &nbsp; <span class="pp2">PPS</span> permohonan penilaian semula · Sumber: ' + esc(MP.meta.fail || "") + "</div>";
  preview(paper(f === "p" ? "LAPORAN PYD DI PPS (PERMOHONAN PENILAIAN SEMULA)" : "PEMANTAUAN MYPERFORMANCE - SENARAI PYD", tapis + " · Data HRMIS sehingga " + String(MP.meta.tarikh || "").replace(/^'/, ""), body, false).replace('class="paper"', 'class="paper mpr"'));
};
