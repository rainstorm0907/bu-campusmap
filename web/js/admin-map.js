/**
 * 지도 위 관리자 모드 (index.html?admin)
 * - admin.html 에서 로그인한 브라우저에서만 켜져요. 로그인 안 했으면 admin.html 로 보냄.
 * - 검토할 제보가 있는 건물 마커에 빨간 숫자를 달고,
 *   건물을 누르면 시트 맨 위에 그 건물 제보가 나와요. "반영하기"로 층별 시설을 고치면 지도에 바로 반영돼요.
 * - app.js 는 CampusAdmin.block(b) 로 시트에 넣을 HTML 을 받고, CampusAdmin.attach(...) 로 다시 그리는 방법을 넘겨줘요.
 * - index.html?admin&lost=3 : admin.html 분실물 탭의 "지도에서 위치 보기" → 그 분실물 핀을 지도에 보여줌
 * - 서버 API: GET /api/reports, PATCH /api/reports/:id, PUT /api/buildings/:id (관리자 토큰)
 */
const CampusAdmin = (() => {
  const TOKEN_KEY = "campusmap-admin-token"; // admin.js 와 같은 값
  const token = localStorage.getItem(TOKEN_KEY);
  const wanted = new URLSearchParams(location.search).has("admin");
  if (wanted && !token) location.replace("admin.html");
  const active = wanted && !!token;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const KINDS = { new: "새 시설", edit: "정보 수정", menu: "학식", etc: "기타" };
  let pending = [];
  let hooks = {};
  let editing = null; // { buildingId, reportId }

  async function api(method, path, body) {
    const res = await fetch(path, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      location.replace("admin.html");
    }
    if (!res.ok) throw new Error(data.error || `요청 실패 (${res.status})`);
    return data;
  }

  /** 제보를 다시 받아 마커 숫자, 위쪽 알림을 맞추고 화면을 다시 그림 */
  async function sync({ reload } = {}) {
    if (reload) await hooks.reload();
    pending = (await api("GET", "/api/reports?status=pending")).reverse();
    BUILDINGS.forEach((b) => { b.badge = pending.filter((r) => r.buildingId === b.id).length || 0; });
    const onMap = pending.filter((r) => r.buildingId).length; // 건물 없는 제보는 admin.html 에서만 처리
    const pill = document.getElementById("adminPill");
    pill.innerHTML = `<b>관리자</b><button data-adm="next">${onMap ? `검토할 제보 ${onMap}건` : "검토할 제보 없음"}</button><a href="admin.html">관리 화면</a><a href="./">나가기</a>`;
    hooks.refresh();
  }

  /** 시트 건물 카드 맨 위에 들어갈 제보 목록 */
  function block(b) {
    if (!active) return "";
    const list = pending.filter((r) => r.buildingId === b.id);
    if (!list.length) return "";
    return `<div class="adm-box"><p class="adm-title">검토할 제보 ${list.length}건</p>
      ${list.map((r) => `<div class="adm-item"><small>${esc(KINDS[r.kind] || "")}${r.floor ? ` · ${esc(r.floor)}` : ""} · ${Number(r.date.slice(5, 7))}.${Number(r.date.slice(8, 10))}</small>
        <p>${esc(r.content)}</p>
        <div class="acts small"><button class="btn pri" data-adm="apply" data-id="${r.id}">반영하기</button><button class="btn" data-adm="reject" data-id="${r.id}">반려</button></div></div>`).join("")}
    </div>`;
  }

  /* ---------- 층별 시설 고치는 창 ---------- */
  function floorHTML(f) {
    return `<div class="adm-floor" data-note="${esc(f.note || "")}">
      <div class="adm-floor-top"><input name="floor" value="${esc(f.floor)}" placeholder="예: 2층" /><button type="button" class="adm-del" data-adm="floor-del">층 삭제</button></div>
      <div class="opts">${Object.entries(FACILITY_TYPES).map(([k, l]) => `<button type="button" data-adm="fac" data-v="${k}" class="${f.facilities.includes(k) ? "on" : ""}">${esc(l)}</button>`).join("")}</div>
      <input name="places" value="${esc((f.places || []).join(", "))}" placeholder="카드에 보일 이름 (예: GS25, 열람실)" />
    </div>`;
  }
  function openEditor(reportId) {
    const r = pending.find((x) => x.id === reportId);
    const b = BUILDINGS.find((x) => x.id === r.buildingId);
    editing = { buildingId: b.id, reportId };
    const dlg = document.getElementById("adminEdit");
    dlg.querySelector("form").innerHTML = `<h2>${esc(b.name)} 정보 고치기</h2>
      <div class="adm-quote"><b>학생 제보${r.floor ? ` · ${esc(r.floor)}` : ""}</b><br>${esc(r.content)}</div>
      <div id="admFloors">${(b.floors || []).map(floorHTML).join("")}</div>
      <button type="button" class="adm-add" data-adm="floor-add">층 추가</button>
      <div class="modal-actions"><button type="button" data-adm="cancel">취소</button><button class="primary-btn">저장하고 반영</button></div>`;
    dlg.showModal();
  }
  function readFloors() {
    const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);
    return [...document.querySelectorAll("#admFloors .adm-floor")].map((el) => ({
      floor: el.querySelector("[name=floor]").value.trim(),
      facilities: [...el.querySelectorAll("[data-adm=fac].on")].map((x) => x.dataset.v),
      places: list(el.querySelector("[name=places]").value),
      note: el.dataset.note,
    })).filter((f) => f.floor);
  }

  function toast(text) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = text;
    t.classList.add("show");
    setTimeout(() => t.classList.remove("show"), 1800);
  }
  async function act(btn, fn, done) {
    if (btn) btn.disabled = true;
    try {
      await fn();
      toast(done);
    } catch (e) {
      alert(e.message);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function attach(h) {
    if (!active) return;
    hooks = h;
    document.body.insertAdjacentHTML("beforeend", `<div id="adminPill" class="adm-pill"></div><dialog id="adminEdit"><form method="dialog"></form></dialog>`);

    document.addEventListener("click", (e) => {
      const el = e.target.closest("[data-adm]");
      if (!el) return;
      const id = Number(el.dataset.id);
      switch (el.dataset.adm) {
        case "next": {
          // 제보가 있는 건물을 차례로 보여줌
          const ids = [...new Set(pending.map((r) => r.buildingId).filter(Boolean))];
          if (!ids.length) return;
          const i = (ids.indexOf(hooks.currentId()) + 1) % ids.length;
          return hooks.select(ids[i]);
        }
        case "apply": return openEditor(id);
        case "reject":
          return act(el, async () => { await api("PATCH", `/api/reports/${id}`, { status: "rejected" }); await sync(); }, "반려했어요");
        case "fac": return el.classList.toggle("on");
        case "floor-add": {
          const wrap = document.getElementById("admFloors");
          wrap.insertAdjacentHTML("beforeend", floorHTML({ floor: "", facilities: [] }));
          return wrap.lastElementChild.querySelector("input").focus();
        }
        case "floor-del": return el.closest(".adm-floor").remove();
        case "cancel": return document.getElementById("adminEdit").close();
      }
    });
    document.getElementById("adminEdit").addEventListener("submit", (e) => {
      e.preventDefault();
      const btn = e.submitter;
      const { buildingId, reportId } = editing;
      act(btn, async () => {
        await api("PUT", `/api/buildings/${encodeURIComponent(buildingId)}`, { floors: readFloors() });
        await api("PATCH", `/api/reports/${reportId}`, { status: "done" });
        document.getElementById("adminEdit").close();
        await sync({ reload: true });
      }, "건물 정보를 고치고 제보를 반영했어요");
    });
    // 학식 담당 계정은 지도 관리를 못 해서 자기 메뉴 화면(admin.html)으로 보냄
    api("GET", "/api/auth/me")
      .then((me) => (me.role === "admin" ? sync() : location.replace("admin.html")))
      .catch((e) => alert(e.message));
    const lostId = new URLSearchParams(location.search).get("lost");
    if (lostId) setTimeout(() => hooks.showLost(lostId), document.getElementById("splash") ? 3400 : 0); // 오프닝이 끝난 뒤
  }

  return { active, block, attach };
})();
