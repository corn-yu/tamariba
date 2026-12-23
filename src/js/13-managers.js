/* ---------- people in charge of a hangout ----------
   There is no server to enforce this: every member's app follows the list, which keeps accidents and pranks away. */
const metaOf = s => {
  const m = s?.D?.meta?.adm;
  return {
    own: idOk(m?.own) ? m.own : Array.isArray(m?.admins) && idOk(m.admins[0]) ? m.admins[0] : '',
    admins: Array.isArray(m?.admins) ? m.admins.filter(idOk).slice(0, 20) : [],
    ban: Array.isArray(m?.ban) ? m.ban.filter(idOk).slice(0, 100) : [],
    lock: !!m?.lock,
  };
};
const isAdm = (s, u = me) => metaOf(s).admins.includes(u),
  isBan = (s, u) => !s.pair && !s.dm && metaOf(s).ban.includes(u) && !isAdm(s, u);
const canCh = (s = X) => {
  const m = metaOf(s);
  return !m.admins.length || m.admins.includes(me);
};
/* may this person make this change to the hangout itself? */
function okMeta(s, uid, it) {
  const m = metaOf(s);
  if (!m.admins.length) return true;
  if (!m.admins.includes(uid) || m.ban.includes(uid)) return false;
  if (it?.id === 'adm' && m.own && uid !== m.own) {
    const n = metaOf({ D: { meta: { adm: it } } });
    return n.own === m.own && n.admins.includes(m.own) && !n.ban.includes(m.own);
  }
  return true;
}
/* a room name chosen by a manager reaches everyone's list */
function takeTitle(s) {
  const t = str(s.D?.meta?.ttl?.t, 30).trim(),
    r = P.rooms.find(r => r.code === s.info.code);
  if (!t || !r || s.info.title === t) return;
  s.info.title = t;
  r.title = t;
  saveP();
  pushState();
}
/* someone who was thrown out is cut off, so nothing more is sent to them */
function cutBan(s) {
  if (!s.room || !metaOf(s).ban.length || isBan(s, me)) return;
  for (const i of Object.values(s.room.getPeers?.() || {}))
    if (i.userId && isBan(s, i.userId) && i.connection) {
      const pc = i.connection;
      if (pc._cut) continue;
      pc._cut = true;
      setTimeout(() => {
        if (isBan(s, i.userId))
          try {
            pc.close();
          } catch (e) {}
      }, 2500);
    }
}
function setMeta(f, s = X) {
  const m = metaOf(s);
  if (m.admins.length && !m.admins.includes(me)) {
    toast('管理者だけが変えられます');
    return;
  }
  const n = f({ ...m, lock: true });
  if (!n.own) n.own = n.admins[0] || '';
  if (m.own && me !== m.own && (!n.admins.includes(m.own) || n.ban.includes(m.own) || n.own !== m.own)) {
    toast('作った人は外せません');
    return;
  }
  if (!n.admins.length) {
    toast('管理者は1人以上必要です');
    return;
  }
  put('meta', { id: 'adm', by: me, at: Date.now(), ...n }, s);
  if (X === s && V.view === 'set') renderMain();
}
function checkBan(s) {
  takeTitle(s);
  cutBan(s);
  if (!me || !isBan(s, me) || s.kick) return;
  s.kick = true;
  const t = s.info.title;
  if (C.srv === s) leaveCall();
  drop(s.info.code);
  dropRoom(s.info.code);
  saveP();
  pushState();
  pop(
    'BANされました',
    `<p>管理者が「${esc(t)}」からあなたを外しました。</p><button class="go" data-act="popX">閉じる</button>`,
    'ban',
  );
}
function admHTML() {
  const m = metaOf(X),
    i = m.admins.includes(me);
  if (!m.admins.length)
    return `<div class="card"><h3>管理者</h3><p class="mute" style="margin-top:0">このたまり場には、まだ管理者がいません。<b>作った人だけ</b>押してください。管理者になると、部屋の編集とBANができるのは管理者だけになります。</p><button class="go" data-act="admMe">作った人なので、管理者になる</button></div>`;
  const ps = members()
      .filter(u => !m.ban.includes(u))
      .sort((a, b) => (b === m.own) - (a === m.own) || m.admins.includes(b) - m.admins.includes(a)),
    tag = u =>
      u === m.own
        ? ' <span class="cd">管理者（作った人）</span>'
        : m.admins.includes(u)
          ? ' <span class="cd">副管理者</span>'
          : '';
  return `${i ? `<form class="card" id="ttlForm"><h3>部屋の編集</h3><label class="fl2">たまり場の名前<div class="row"><input id="ttlIn" maxlength="30" value="${esc(X.info.title)}" autocomplete="off" style="flex:1 1 160px"><button class="go">保存</button></div></label><p class="mute">チャンネルは、左の「＋」で追加、「×」で削除できます。</p></form>` : ''}
  <div class="card"><h3>管理者とメンバー</h3><p class="mute" style="margin-top:0">${i ? '部屋の編集、BAN、ほかの人のメッセージの削除ができるのは管理者だけです。' : '部屋の編集とBANは、管理者だけができます。'}</p>
  ${ps.map(u => `<div class="row" style="margin:6px 0">${ava(u)}<span style="flex:1 1 110px"><b>${esc(nameOf(u))}</b>${u === me ? '（あなた）' : ''}${tag(u)}</span>${i && u !== me && u !== m.own ? `${me === m.own ? (m.admins.includes(u) ? `<button data-act="admOff" data-id="${esc(u)}">副管理者から外す</button>` : `<button data-act="admOn" data-id="${esc(u)}">副管理者にする</button>`) : ''}<button class="ban" data-act="ban" data-id="${esc(u)}">BAN</button>` : ''}</div>`).join('')}
  ${i && m.ban.length ? `<h3 style="margin-top:14px">BANした人</h3>${m.ban.map(u => `<div class="row" style="margin:4px 0"><span style="flex:1">${esc(nameOf(u))}</span><button data-act="unban" data-id="${esc(u)}">BANを解除</button></div>`).join('')}<p class="mute">BANした人は、同じアカウントでは入れません。別のアカウントを作って招待リンクから入り直すことまでは防げないので、困ったときは新しいたまり場を作って招待し直してください。</p>` : ''}</div>`;
}
