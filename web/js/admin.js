/**
 * 관리자 화면 (admin.html). 서버로 열어야 동작해요: http://localhost:8000/admin.html
 * - 로그인 토큰(POST /api/auth/login)을 이 브라우저에 저장하고 관리자 API(🔒)에 붙여 보내요.
 * - 탭 세 개
 *   제보: 학생이 올린 것 (수정 제보 → 건물에 반영, 분실물 → 찾아감, 평가 → 삭제)
 *   건물: 층별 시설 고치기, 혼잡도 초기화
 *   학식·일정: 날짜별 학식 메뉴 입력, 일정 추가·수정
 *   계정: 학식 담당 계정 만들기·삭제
 * - 학식 담당 계정(role: staff)은 "학식 메뉴 · 식당 이름" 탭 하나, 자기 식당 메뉴 입력 칸만 보여요.
 * - 모양은 학생 화면 하단 시트(style.css)와 같게 맞췄어요.
 */
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const TOKEN_KEY = "campusmap-admin-token";
  const BACK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1D1D1F" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg>';
  const CHEV = '<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg>';

  const REPORT_KINDS = { new: "새 시설", edit: "정보 수정", menu: "학식", etc: "기타" };
  const EVENT_CATS = { academic: "학사", club: "동아리", festival: "축제", event: "교내 행사" };
  const DAY_KO = "일월화수목금토";

  const state = {
    tab: "inbox",        // inbox | buildings | food
    inbox: "reports",    // reports | lost | reviews
    showDone: false,     // 처리한 제보도 보기
    food: "menu",        // menu | events
    edit: null,          // 건물 편집 중: { id, reportId? }
    date: null,          // 학식 날짜 YYYY-MM-DD
    meal: "lunch",
    buildings: [],
    facilities: [],      // [[key, 이름]]
    cafeterias: [],
    events: [],
    pending: 0,
    user: null,          // { username, role: admin | staff, cafeteriaId }
  };
  const isStaff = () => state.user?.role === "staff";
  const buildingName = (id) => state.buildings.find((b) => b.id === id)?.name || "";
  // 단품 메뉴 식당(교수회관 1층, 밀겨울)은 메뉴판이 data.js CAFE_INFO 에 고정 → 날짜별 메뉴 칸 없음
  const isFixed = (c) => CAFE_INFO[c.id]?.style === "fixed";
  const hasPin = (l) => l.lat != null && l.lng != null;
  const lostWhere = (l) => {
    const name = buildingName(l.buildingId);
    if (hasPin(l)) return [name && `${name} 근처`, l.place].filter(Boolean).join(", ") || "지도에 표시한 곳";
    return [name, l.place].filter(Boolean).join(" ");
  };

  /* ---------- 서버 ---------- */
  async function api(method, path, body) {
    const token = localStorage.getItem(TOKEN_KEY);
    const res = await fetch(path, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== "/api/auth/login") {
      showLogin("로그인이 끝났어요. 다시 로그인해 주세요.");
      throw new Error(data.error || "로그인이 필요해요.");
    }
    if (!res.ok) throw new Error(data.error || `요청 실패 (${res.status})`);
    return data;
  }
  let toastTimer;
  function toast(text) {
    const t = $("#toast");
    t.textContent = text;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
  }
  /** 버튼 하나로 하는 일: 도는 동안 버튼을 막고, 끝나면 다시 그림 */
  async function run(btn, fn, done) {
    if (btn) btn.disabled = true;
    try {
      await fn();
      if (done) toast(done);
      await render();
    } catch (e) {
      alert(e.message);
      if (btn) btn.disabled = false;
    }
  }

  /* ---------- 로그인 ---------- */
  function showLogin(message) {
    localStorage.removeItem(TOKEN_KEY);
    $("#app").hidden = true;
    $("#logout").hidden = true;
    $("#mapLink").hidden = false;
    $("#mapLink").href = "./";
    $("#mapLink").textContent = "지도 보기";
    $("#loginForm").hidden = false;
    $("#loginError").hidden = !message;
    $("#loginError").textContent = message || "";
  }
  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      const res = await api("POST", "/api/auth/login", { username: f.username.value, password: f.password.value });
      localStorage.setItem(TOKEN_KEY, res.token);
      f.reset();
      start(res.user);
    } catch (err) {
      $("#loginError").hidden = false;
      $("#loginError").textContent = err.message;
    }
  });
  $("#logout").addEventListener("click", () => showLogin());

  async function start(user) {
    state.user = user;
    if (isStaff()) {
      // 학식 담당: 자기 식당 메뉴만
      state.cafeterias = (await api("GET", "/api/cafeterias")).filter((c) => c.id === user.cafeteriaId);
      state.tab = "food";
      state.food = "menu";
      $("#mapLink").hidden = true; // 지도에서 관리는 앱 관리자만
      $("#loginForm").hidden = true;
      $("#app").hidden = false;
      $("#logout").hidden = false;
      return render();
    }
    const [buildings, types, cafes] = await Promise.all([api("GET", "/api/buildings"), api("GET", "/api/facility-types"), api("GET", "/api/cafeterias")]);
    state.buildings = buildings.sort((a, b) => a.name.localeCompare(b.name, "ko"));
    state.facilities = Object.entries(types);
    state.cafeterias = cafes;
    state.pending = (await api("GET", "/api/reports?status=pending")).length;
    state.edit = null;
    $("#loginForm").hidden = true;
    $("#app").hidden = false;
    $("#logout").hidden = false;
    $("#mapLink").href = "./?admin";
    $("#mapLink").textContent = "지도에서 관리";
    render();
  }

  /* ---------- 화면 ---------- */
  const TABS = [["inbox", "제보"], ["buildings", "건물"], ["food", "학식·일정"], ["accounts", "계정"]];
  async function render() {
    let html;
    try {
      html = state.edit ? await viewBuilding() : await VIEWS[state.tab]();
    } catch (e) {
      html = `<div class="empty">불러오지 못했어요<br><small class="quiet">${esc(e.message)}</small></div>`;
    }
    const tabs = isStaff() ? [["food", `학식 메뉴 · ${state.cafeterias[0]?.name || ""}`]] : TABS;
    $("#tabs").innerHTML = tabs.map(([k, l]) => `<button data-act="tab" data-v="${k}" class="${state.tab === k ? "on" : ""}">${l}${k === "inbox" && state.pending ? `<span class="count">${state.pending}</span>` : ""}</button>`).join("");
    $("#view").innerHTML = html;
  }
  const opts = (list, cur, act) => `<div class="opts">${list.map(([k, l]) => `<button data-act="${act}" data-v="${k}" class="${cur === k ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const shortDate = (s) => (s ? `${Number(s.slice(5, 7))}.${Number(s.slice(8, 10))}` : "");

  /* ---------- 제보: 학생이 올린 것 ---------- */
  async function viewInbox() {
    const [reports, lost, reviews] = await Promise.all([api("GET", "/api/reports"), api("GET", "/api/lost"), api("GET", "/api/reviews")]);
    const pending = reports.filter((r) => r.status === "pending").reverse();
    const done = reports.filter((r) => r.status !== "pending").reverse();
    state.pending = pending.length;
    const chips = opts([["reports", `수정 제보 ${pending.length}`], ["lost", `분실물 ${lost.length}`], ["reviews", `평가 ${reviews.length}`]], state.inbox, "inbox");

    if (state.inbox === "lost") {
      return chips + `<p class="quiet note">올린 지 30일이 지난 분실물 글은 자동으로 정리돼요.</p>` + (lost.length ? `<ul class="rows">${lost.map((l) => `<li class="row">
          ${l.imageUrl ? `<a href="${esc(l.imageUrl)}" target="_blank" title="사진 크게 보기"><img class="thumb" src="${esc(l.imageUrl)}" alt="${esc(l.title)} 사진" /></a>` : ""}
          <div><small>${l.type === "found" ? "주웠어요" : "잃어버렸어요"} · ${esc(lostWhere(l))} · ${shortDate(l.date)}</small>
            <p><b>${esc(l.title)}</b>${l.desc ? ` ${esc(l.desc)}` : ""}</p>${l.contact ? `<small>연락: ${esc(l.contact)}</small>` : ""}
            ${hasPin(l) ? `<a class="pin-link" href="./?admin&lost=${l.id}">지도에서 위치 보기</a>` : ""}
            <div class="acts small"><button class="btn pri" data-act="lost-done" data-id="${l.id}">찾아감</button><button class="btn danger" data-act="lost-del" data-id="${l.id}">삭제</button></div></div></li>`).join("")}</ul>`
        : `<div class="empty">찾는 중인 분실물이 없어요</div>`);
    }
    if (state.inbox === "reviews") {
      return chips + (reviews.length ? `<ul class="rows">${reviews.map((r) => `<li class="row"><div>
          <small>${esc(buildingName(r.buildingId))} · 시설 ${r.scores.facility} · 깨끗함 ${r.scores.clean} · 자리 ${r.scores.space} · ${shortDate(r.date)}</small>
          <p>${esc(r.text) || `<span class="quiet">점수만 남겼어요</span>`}</p></div>
          <button class="btn danger" style="flex:none;padding:6px 12px;font-size:13px" data-act="review-del" data-id="${r.id}">삭제</button></li>`).join("")}</ul>`
        : `<div class="empty">아직 평가가 없어요</div>`);
    }
    const reportRow = (r) => `<li class="row"><div>
        <small>${esc(buildingName(r.buildingId) || "건물 없음")}${r.floor ? ` ${esc(r.floor)}` : ""} · ${REPORT_KINDS[r.kind] || ""} · ${shortDate(r.date)}${r.status === "done" ? " · 반영함" : r.status === "rejected" ? " · 반려함" : ""}</small>
        <p>${esc(r.content)}</p>
        ${r.status === "pending" ? `<div class="acts small">
            ${r.buildingId ? `<button class="btn pri" data-act="report-apply" data-id="${r.id}" data-b="${esc(r.buildingId)}">건물에 반영</button>`
              : `<button class="btn pri" data-act="report-set" data-id="${r.id}" data-v="done">확인함</button>`}
            <button class="btn" data-act="report-set" data-id="${r.id}" data-v="rejected">반려</button></div>`
          : `<button class="more" style="text-align:left;padding-top:6px" data-act="report-set" data-id="${r.id}" data-v="pending">다시 대기로</button>`}
      </div></li>`;
    return chips
      + (pending.length ? `<ul class="rows">${pending.map(reportRow).join("")}</ul>` : `<div class="empty">새 제보가 없어요</div>`)
      + (done.length ? `<button class="more" data-act="show-done">${state.showDone ? "처리한 제보 접기" : `처리한 제보 ${done.length}개 보기`}</button>` : "")
      + (state.showDone ? `<ul class="rows">${done.map(reportRow).join("")}</ul>` : "");
  }

  /* ---------- 건물 ---------- */
  async function viewBuildings() {
    state.buildings = (await api("GET", "/api/buildings")).sort((a, b) => a.name.localeCompare(b.name, "ko"));
    return `<ul class="rows">${state.buildings.map((b) => `<li class="row tap" data-act="building" data-id="${esc(b.id)}"><div>
        <b>${esc(b.name)}</b>${b.crowd ? ` <small style="display:inline;color:var(--warm)">지금 ${esc(b.crowd.label)}</small>` : ""}
        <small>${b.floors.map((f) => f.floor).join(", ") || "층 정보 없음"}</small></div>${CHEV}</li>`).join("")}</ul>`;
  }
  async function viewBuilding() {
    const { id, reportId } = state.edit;
    const [b, report] = await Promise.all([
      api("GET", `/api/buildings/${encodeURIComponent(id)}`),
      reportId ? api("GET", "/api/reports").then((all) => all.find((r) => r.id === reportId)) : null,
    ]);
    const floor = (f) => `<div class="floor" data-note="${esc(f.note || "")}">
        <div class="floor-top"><input name="floor" value="${esc(f.floor)}" placeholder="예: 2층" /><span></span>
          <button class="icon-btn" data-act="floor-del">층 삭제</button></div>
        <div class="opts">${state.facilities.map(([k, l]) => `<button data-act="fac" data-v="${k}" class="${f.facilities.includes(k) ? "on" : ""}">${esc(l)}</button>`).join("")}</div>
        <input name="places" value="${esc((f.places || []).join(", "))}" placeholder="카드에 보일 이름 (예: GS25, 열람실)" />
      </div>`;
    state.floorTemplate = floor({ floor: "", facilities: [], note: "" });
    return `<div class="page-head"><button class="back" data-act="edit-close" aria-label="뒤로">${BACK}</button><h2>${esc(b.name)}</h2></div>
      ${report ? `<div class="from-report"><b>학생 제보${report.floor ? ` · ${esc(report.floor)}` : ""}</b><br>${esc(report.content)}</div>` : ""}
      ${b.crowd ? `<div class="crowd"><span class="live">지금 ${esc(b.crowd.label)}</span><span class="quiet">${b.crowd.votes}명 응답 <button class="icon-btn" data-act="crowd-reset" data-id="${esc(b.id)}">초기화</button></span></div>` : ""}
      <div id="floors">${b.floors.map(floor).join("")}</div>
      <button class="add-floor" data-act="floor-add">층 추가</button>
      <div class="acts">
        <button class="btn" data-act="edit-close">취소</button>
        <button class="btn pri" data-act="building-save" data-id="${esc(b.id)}">${report ? "저장하고 제보 반영" : "저장"}</button>
      </div>`;
  }
  function readFloors() {
    const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);
    return [...document.querySelectorAll("#floors .floor")]
      .map((el) => ({
        floor: $("[name=floor]", el).value.trim(),
        facilities: [...el.querySelectorAll("[data-act=fac].on")].map((x) => x.dataset.v),
        places: list($("[name=places]", el).value),
        note: el.dataset.note,
      }))
      .filter((f) => f.floor);
  }

  /* ---------- 학식 · 일정 ---------- */
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  function weekday(from, step) {
    const d = parse(from);
    do d.setDate(d.getDate() + step); while (d.getDay() === 0 || d.getDay() === 6);
    return ymd(d);
  }
  async function viewFood() {
    const chips = isStaff() ? `<p class="quiet note">맡은 식당의 학식 메뉴만 올릴 수 있는 계정이에요.</p>` : opts([["menu", "학식 메뉴"], ["events", "일정"]], state.food, "food");
    if (state.food === "events") {
      const today = ymd(new Date());
      state.events = await api("GET", `/api/events?from=${today}`);
      return chips + `<ul class="rows">${state.events.map((e) => `<li class="row tap" data-act="event" data-id="${e.id}">
          <span class="k">${shortDate(e.start || e.end)}${e.start && e.end ? `~${shortDate(e.end)}` : ""}</span>
          <div><b>${esc(e.title)}</b><small>${EVENT_CATS[e.cat]}${e.due ? ` · ${esc(e.due)}` : ""}${e.place ? ` · ${esc(e.place)}` : ""}</small></div>${CHEV}</li>`).join("")}</ul>
        ${state.events.length ? "" : `<div class="empty">다가오는 일정이 없어요</div>`}
        <div class="acts"><button class="btn pri" data-act="event">일정 추가</button></div>`;
    }
    state.date ||= weekday(ymd(new Date(Date.now() - 864e5)), 1);
    const menus = await api("GET", `/api/menus?from=${state.date}&to=${state.date}`);
    const d = parse(state.date);
    const items = (cid) => menus.find((m) => m.cafeteriaId === cid && m.meal === state.meal)?.items || [];
    return chips + `<div class="mdate">
        <button class="mdate-step" data-act="day" data-v="-1" aria-label="이전 평일">${BACK}</button>
        <label class="mdate-pick">${d.getMonth() + 1}월 ${d.getDate()}일 ${DAY_KO[d.getDay()]}요일<input type="date" data-act="date" value="${state.date}" /></label>
        <button class="mdate-step flip" data-act="day" data-v="1" aria-label="다음 평일">${BACK}</button>
      </div>
      ${opts([["lunch", "점심"], ["dinner", "저녁"]], state.meal, "meal")}
      ${state.cafeterias.map((c) => `<div class="cafe"><span><span class="strong">${esc(c.name)}</span> <span class="quiet">${esc(c.hours)}</span></span>
        ${isFixed(c) ? `<p class="quiet">단품 메뉴 식당이라 날짜별 메뉴가 없어요. 학생 화면에는 정해진 메뉴판과 가격이 나와요.</p>`
          : `<textarea data-cafe="${esc(c.id)}" rows="${Math.max(3, items(c.id).length + 1)}" placeholder="한 줄에 메뉴 하나씩">${esc(items(c.id).join("\n"))}</textarea>`}</div>`).join("")}
      <div class="acts"><button class="btn pri" data-act="menu-save">${state.meal === "lunch" ? "점심" : "저녁"} 메뉴 저장</button></div>`;
  }
  function openEvent(id) {
    const e = state.events.find((x) => x.id === Number(id)) || { cat: "academic" };
    $("#eventForm").innerHTML = `<h2>${e.id ? "일정 수정" : "일정 추가"}</h2>
      <label>제목 <input name="title" value="${esc(e.title)}" required maxlength="100" /></label>
      <label>분류 <select name="cat">${Object.entries(EVENT_CATS).map(([k, l]) => `<option value="${k}" ${e.cat === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      <div class="two"><label>시작일 <input name="start" type="date" value="${esc(e.start)}" /></label><label>마감일 <input name="end" type="date" value="${esc(e.end)}" /></label></div>
      <div class="two"><label>마감 문구 <input name="due" value="${esc(e.due)}" placeholder="신청 마감" /></label><label>장소·시간 <input name="place" value="${esc(e.place)}" placeholder="학생회관 · 10:00" /></label></div>
      <div class="acts">${e.id ? `<button type="button" class="btn danger" data-act="event-del" data-id="${e.id}">삭제</button>` : `<button type="button" class="btn" data-act="modal-close">취소</button>`}
        <button class="btn pri" data-id="${e.id || ""}">저장</button></div>`;
    $("#modal").showModal();
  }
  $("#eventForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.target));
    if (!f.start && !f.end) return alert("시작일이나 마감일 중 하나는 넣어 주세요.");
    const btn = ev.submitter;
    const id = btn.dataset.id;
    const body = { cat: f.cat, title: f.title, start: f.start || null, end: f.end || null, due: f.due, place: f.place };
    run(btn, async () => { await api(id ? "PUT" : "POST", id ? `/api/events/${id}` : "/api/events", body); $("#modal").close(); }, id ? "일정을 고쳤어요" : "일정을 추가했어요");
  });

  /* ---------- 계정: 학식 담당 계정 ---------- */
  async function viewAccounts() {
    const staff = await api("GET", "/api/users");
    const cafeName = (id) => state.cafeterias.find((c) => c.id === id)?.name || id;
    return `<p class="quiet note">식당 계정은 로그인하면 맡은 식당의 학식 메뉴만 올릴 수 있어요. 제보, 건물, 일정은 볼 수도 고칠 수도 없어요.</p>
      ${staff.length ? `<ul class="rows">${staff.map((u) => `<li class="row account">
          <div><b>${esc(u.username)}</b><small>${esc(cafeName(u.cafeteriaId))} 메뉴 담당</small></div>
          <button class="btn danger" data-act="staff-del" data-id="${u.id}" data-name="${esc(u.username)}">삭제</button></li>`).join("")}</ul>`
        : `<div class="empty">아직 식당 계정이 없어요</div>`}
      <form id="staffForm" class="card">
        <h3>식당 계정 만들기</h3>
        <label>식당 <select name="cafeteriaId">${state.cafeterias.filter((c) => !isFixed(c)).map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select></label>
        <label>아이디 <input name="username" required placeholder="예: angol" autocomplete="off" pattern="[a-z0-9_]{3,20}" title="영어 소문자, 숫자, _ 로 3~20자" /></label>
        <label>비밀번호 <input name="password" type="password" required minlength="6" placeholder="6자 이상" autocomplete="new-password" /></label>
        <button class="btn pri">계정 만들기</button>
      </form>`;
  }
  document.addEventListener("submit", (e) => {
    if (e.target.id !== "staffForm") return;
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    run(e.submitter, () => api("POST", "/api/users", f), `${f.username} 계정을 만들었어요`);
  });

  const VIEWS = { inbox: viewInbox, buildings: viewBuildings, food: viewFood, accounts: viewAccounts };

  /* ---------- 누르기 ---------- */
  document.addEventListener("click", (e) => {
    if (e.target.matches(".mdate-pick input")) return e.target.showPicker?.();
    const el = e.target.closest("[data-act]");
    if (!el || el.tagName === "INPUT") return;
    const { act, id, v } = el.dataset;
    switch (act) {
      case "tab": state.tab = v; state.edit = null; return render();
      case "inbox": state.inbox = v; return render();
      case "food": state.food = v; return render();
      case "show-done": state.showDone = !state.showDone; return render();
      case "report-set":
        return run(el, async () => { await api("PATCH", `/api/reports/${id}`, { status: v }); },
          { done: "확인했어요", rejected: "반려했어요", pending: "대기로 되돌렸어요" }[v]);
      case "report-apply": state.edit = { id: el.dataset.b, reportId: Number(id) }; return render();
      case "building": state.edit = { id }; return render();
      case "edit-close": state.edit = null; return render();
      case "fac": return el.classList.toggle("on");
      case "floor-add": {
        $("#floors").insertAdjacentHTML("beforeend", state.floorTemplate);
        return $("#floors .floor:last-child [name=floor]").focus();
      }
      case "floor-del": return el.closest(".floor").remove();
      case "building-save": {
        const { reportId } = state.edit;
        return run(el, async () => {
          await api("PUT", `/api/buildings/${encodeURIComponent(id)}`, { floors: readFloors() });
          if (reportId) {
            await api("PATCH", `/api/reports/${reportId}`, { status: "done" });
            state.tab = "inbox";
          }
          state.edit = null;
        }, reportId ? "건물 정보를 고치고 제보를 반영했어요" : "저장했어요");
      }
      case "crowd-reset":
        return run(el, () => api("DELETE", `/api/buildings/${encodeURIComponent(id)}/crowd`), "혼잡도를 초기화했어요");
      case "lost-done": return run(el, () => api("PATCH", `/api/lost/${id}`, { resolved: true }), "찾아감으로 바꿨어요");
      case "lost-del":
        if (!confirm("이 분실물 글을 삭제할까요?")) return;
        return run(el, () => api("DELETE", `/api/lost/${id}`), "삭제했어요");
      case "review-del":
        if (!confirm("이 평가를 삭제할까요?")) return;
        return run(el, () => api("DELETE", `/api/reviews/${id}`), "평가를 삭제했어요");
      case "day": state.date = weekday(state.date, Number(v)); return render();
      case "meal": state.meal = v; return render();
      case "menu-save": {
        const menus = [...document.querySelectorAll("[data-cafe]")].map((t) => ({
          cafeteriaId: t.dataset.cafe, date: state.date, meal: state.meal,
          items: t.value.split("\n").map((x) => x.trim()).filter(Boolean),
        }));
        return run(el, () => api("PUT", "/api/menus", { menus }), "메뉴를 저장했어요");
      }
      case "event": return openEvent(id);
      case "event-del":
        if (!confirm("이 일정을 삭제할까요?")) return;
        return run(el, async () => { await api("DELETE", `/api/events/${id}`); $("#modal").close(); }, "일정을 삭제했어요");
      case "modal-close": return $("#modal").close();
      case "staff-del":
        if (!confirm(`${el.dataset.name} 계정을 삭제할까요? 이 계정으로는 더 이상 로그인할 수 없어요.`)) return;
        return run(el, () => api("DELETE", `/api/users/${id}`), "계정을 삭제했어요");
    }
  });
  document.addEventListener("change", (e) => {
    if (e.target.dataset.act === "date" && e.target.value) { state.date = e.target.value; render(); }
  });

  /* ---------- 시작 ---------- */
  (async () => {
    if (!location.protocol.startsWith("http")) {
      $("#view").closest(".sheet").insertAdjacentHTML("beforeend", `<div class="empty">관리자 화면은 서버로 열어야 해요.<br><small class="quiet">server 폴더에서 python app.py 실행 후 http://localhost:8000/admin.html</small></div>`);
      return;
    }
    if (!localStorage.getItem(TOKEN_KEY)) return showLogin();
    try {
      await start(await api("GET", "/api/auth/me"));
    } catch {
      showLogin();
    }
  })();
})();
