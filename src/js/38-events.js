/* ---------- events ---------- */
let rolling = false;
document.addEventListener('click', async e => {
  const g = e.target.closest('[data-go]');
  if (g) {
    go(g.dataset.go, g.dataset.ch);
    return;
  }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act,
    id = b.dataset.id;
  if (a === 'menu') document.body.classList.toggle('menu');
  else if (a === 'srv') open(S.get(id));
  else if (a === 'addSrv') {
    document.body.classList.remove('menu');
    showSetup(null);
  } else if (a === 'closeSetup') $('#setup').hidden = true;
  else if (a === 'dmHome') {
    const x = [...DM.values()].sort((p, q) => totalUn(q) - totalUn(p) || lastAt(q) - lastAt(p))[0];
    if (x && totalUn(x) && matchMedia('(min-width:821px)').matches) open(x);
    else {
      const m = document.body.classList.contains('menu');
      open(HOME, 'home');
      document.body.classList.toggle('menu', m);
    }
  } else if (a === 'dm') open(getDM(id, true), 'chat', 'dm');
  else if (a === 'block') {
    if (popIs('more')) popX();
    if (P.block.includes(id)) P.block = P.block.filter(u => u !== id);
    else {
      if (!confirm(`${nameOf(id)} をブロックしますか？（この人からのDMとつつくが届かなくなります。相手には知らされません）`))
        return;
      P.block.push(id);
      delete P.tk[id];
    }
    P.blu = Date.now();
    saveP();
    pushState();
    if (!P.block.includes(id)) shareSub();
    if (!P.block.includes(id))
      routes(id)
        .slice(0, 1)
        .forEach(s => peersOf(s, id).forEach(p => dmSyncTo(s, id, p)));
    renderSide();
    renderMain();
  } else if (a === 'logout') logout();
  else if (a === 'siOn' || a === 'siOff') {
    V.si = a === 'siOn';
    {
      const v = parseInvite(location.hash);
      showSetup(v);
    }
    $(V.si ? '#liNum' : '#sName')?.focus();
  } else if (a === 'bkOn') {
    P.bk = { code: rnd(24), at: 0 };
    V.bkShow = true;
    saveP();
    devLink();
    redrawBk();
    if (await backup(true)) toast('保存しました。コードをメモかスクショで残してね');
  } else if (a === 'bkShow') {
    V.bkShow = !V.bkShow;
    redrawBk();
  } else if (a === 'bkCopy') {
    try {
      await navigator.clipboard.writeText(showCode(P.bk.code));
      toast('コピーしました。ブラウザの外に残してね');
    } catch (err) {
      toast('コピーできませんでした。選択してコピーしてね');
    }
  } else if (a === 'bkNow') {
    if (await backup(true)) toast('保存しました');
  } else if (a === 'bkDel') {
    if (!confirm('バックアップを消して、引き継ぎコードを使えなくしますか？')) return;
    try {
      const r = await bkCall('DELETE', await bkKeys(P.bk.code));
      if (!r.ok && r.status !== 403) throw 0;
      if (P.lg) await bkCall('DELETE', P.lg).catch(() => {});
      P.lg = null;
      dl?.room?.leave().catch(() => {});
      dl = null;
      P.bk = null;
      V.bkShow = false;
      bkErr = '';
      saveP();
      redrawBk();
      toast('バックアップを消しました');
    } catch (err) {
      toast('消せませんでした。あとでもう一度試してね');
    }
  } else if (a === 'bkGo') restore($('#bkCode').value);
  else if (a === 'acct') showAcct();
  else if (a === 'toMine') {
    $('#acct').hidden = true;
    open(FUN, 'mine');
  } else if (a === 'acctX') $('#acct').hidden = true;
  else if (a === 'toChat') toChat();
  else if (a === 'fun') open(FUN, FUN.last.view);
  else if (a === 'claim') claim(id);
  else if (a === 'solo') solo(id);
  else if (a === 'soloX')
    (($('#play').hidden = true), ($('#play').innerHTML = ''), ($('#play').k = null), X === FUN && renderMain());
  else if (a === 'raid') raidPlay(id);
  else if (a === 'rejoin') rejoin();
  else if (a === 'popX') popX();
  else if (a === 'search') searchPop();
  else if (a === 'more') moreMenu();
  else if (a === 'mute') setMute();
  else if (a === 'pin') (pinMsg(id), (V.openRx = null), renderChatList());
  else if (a === 'pinList') pinList();
  else if (a === 'jump') jump(id);
  else if (a === 'latest') go('chat', V.ch);
  else if (a === 'reply') {
    V.re = id;
    V.openRx = null;
    if (V.edit) endEdit();
    renderChatList();
    showRe();
    $('#msg')?.focus();
  } else if (a === 'reX') {
    V.re = null;
    showRe();
  } else if (a === 'sug') {
    const i = $('#msg'),
      p = i.selectionStart,
      l = i.value.slice(0, p).replace(/@[^\s@]*$/, '@' + b.dataset.n + ' ');
    i.value = l + i.value.slice(p);
    setKey(X.drafts, V.ch, i.value);
    i.focus();
    i.setSelectionRange(l.length, l.length);
    sug();
  } else if (a === 'sta') staPop();
  else if (a === 'staK') setSta(id);
  else if (a === 'callMore') {
    V.cm = !V.cm;
    renderMain();
  } else if (a === 'fxRow') {
    V.fx = !V.fx;
    renderMain();
  } else if (a === 'sfx') sendSfx(id);
  else if (a === 'dmCall') dmCall();
  else if (a === 'dmAns') {
    $('#ring').hidden = true;
    joinCall(!!b.dataset.v, getDM(id, true));
  } else if (a === 'rec') recStart();
  else if (a === 'recOk') recStop(true);
  else if (a === 'recX') recStop(false);
  else if (a === 'icPick') $('#icIn').click();
  else if (a === 'icDel') setIcon(null);
  else if (a === 'admMe') {
    if (confirm('このたまり場の管理者になりますか？')) setMeta(m => ({ ...m, own: me, admins: [me], lock: true }));
  } else if (a === 'admOn') setMeta(m => ({ ...m, admins: [...m.admins, id] }));
  else if (a === 'admOff') setMeta(m => ({ ...m, admins: m.admins.filter(u => u !== id) }));
  else if (a === 'ban') {
    if (confirm(`${nameOf(id)} をBANしますか？\nこのたまり場から外れて、入れなくなります。（あとで解除できます）`))
      setMeta(m => ({ ...m, admins: m.admins.filter(u => u !== id), ban: [...m.ban.filter(u => u !== id), id] }));
  } else if (a === 'unban') setMeta(m => ({ ...m, ban: m.ban.filter(u => u !== id) }));
  else if (a === 'flip') {
    b.disabled = true;
    flipCam();
  } else if (a === 'boost') {
    C.boost = !C.boost;
    if (C.boost && tone?.state !== 'running') newTone();
    setTimeout(syncBoost, 150);
    renderDevs();
    toast(C.boost ? '別の方法で鳴らします' : '普通の鳴らし方に戻しました');
  } else if (a === 'gWgo') act({ k: 'go' });
  else if (a === 'gVote') act({ k: 'v', u: id });
  else if (a === 'gNg') act({ k: 'ng' });
  else if (a === 'gDoor') {
    const i = $('#eIn'),
      c = i.value.normalize('NFKC').replace(/\D/g, '');
    if (c.length !== M.s.len) {
      toast(M.s.len + 'けたの数字を入れてね');
      return;
    }
    i.value = '';
    i.blur();
    act({ k: 'door', c });
  } else if (a === 'petFeed') petFeed();
  else if (a === 'let') letPop();
  else if (a === 'seaGift') seaGift();
  else if (a === 'seaBonus') seaBonus(id);
  else if (a === 'letOpen') letOpen(id);
  else if (a === 'fixNotif') {
    b.disabled = true;
    resetPush().then(() =>
      toast(ownSub?.e && !pushErr ? '登録し直しました。「テスト通知」で確かめてください' : '登録できませんでした'),
    );
  } else if (a === 'ntMore') b.classList.toggle('full');
  else if (a === 'moveOn' || a === 'unLite') {
    if (a === 'moveOn') setMove(true);
    else {
      setLite(false);
      if (sysCalm()) setMove(true);
    }
    if (popIs('tx')) txPop();
    else renderMain();
  } else if (a === 'letGet') letGet(id);
  else if (a === 'tx') txPop();
  else if (a === 'txSet') {
    V.tx = id || null;
    popX();
    const t = $('#txB');
    if (t) t.textContent = V.tx ? '動く文字：' + TX[V.tx][1] : '動く文字';
    $('#msg')?.focus();
  } else if (a === 'toShop') {
    popX();
    open(FUN, 'shop');
  } else if (a === 'bdPat') bdPat();
  else if (a === 'mt') {
    V.mt = id;
    renderMain();
  } else if (a === 'hat') hatPop();
  else if (a === 'hatSet') {
    put('pet', { id: 'hat', k: id, by: me, at: Date.now() });
    popX();
    renderMain();
    petHop();
  } else if (a === 'petPat') {
    petMsg = ['うれしそう！', 'ゴロゴロ…', 'しっぽをふっている', 'もっと、って顔'][ri(4)];
    beep(880, 1);
    renderMain();
    petHop();
  } else if (a === 'petName') {
    const s = X;
    askText('ペットの名前', 'たまり場のみんなに同じ名前で見えます。12文字まで。', petOf(X).name, 12, n => {
      put('pet', { id: 'name', name: n, by: me, at: Date.now() }, s);
      renderMain();
    });
  } else if (a === 'memMo') {
    V.mo = Math.min(0, +b.dataset.n);
    renderMain();
  } else if (a === 'memPost') {
    const s = S.get(id),
      m = memory(V.mo || 0);
    if (s) {
      post(
        {
          kind: 'pick',
          text: `${m.ym.replace(/^(\d+)-0?(\d+)$/, '$2月')}の思い出：メッセージ ${m.msg}回・通話 ${hm(m.call)}・ミニゲーム ${m.mg}回`,
          ch: homeCh(s),
        },
        s,
      );
      toast('投稿しました');
    }
  } else if (a === 'gFix') act({ k: 'fix', i: +b.dataset.n, v: +b.dataset.v });
  else if (a === 'gWhere') where(id);
  else if (a === 'gPicker') pickGame();
  else if (a === 'gHere') startGame(id, X);
  else if (a === 'gAt') {
    const x = S.get(id) || DM.get(id);
    if (x) {
      open(x, 'chat', x.dm ? 'dm' : homeCh(x));
      startGame(b.dataset.g, x);
    }
  } else if (a === 'gJoin') {
    const m = D.msgs[id];
    if (m) joinGame(m.gid, m.by, m.game, X);
  } else if (a === 'gOpen') gShow();
  else if (a === 'gX') {
    leaveGame();
    if (!M && V.view === 'chat') renderChatList();
  } else if (a === 'gGo') act({ k: 'start' });
  else if (a === 'gDrop') act({ k: 'drop', c: +b.dataset.n });
  else if (a === 'gPick') act({ k: 'pick', i: +b.dataset.n });
  else if (a === 'gCol') {
    dCol = id;
    gKey = '';
    gShow();
  } else if (a === 'gW') {
    dW = +b.dataset.n;
    gKey = '';
    gShow();
  } else if (a === 'gUn') drawSend(-1);
  else if (a === 'gCl') drawSend(0);
  else if (a === 'buy') buy(id);
  else if (a === 'pull') gacha(+b.dataset.n);
  else if (a === 'equip') equip(b.dataset.slot, id);
  else if (a === 'stamp2') {
    if (has(id)) {
      post({ kind: 'stamp', sid: id, text: ST[id][1] });
      slUsed('i:' + id);
    }
  } else if (a === 'useFx') useFx(id);
  else if (a === 'verChk') {
    verMsg = '確認中…';
    redrawVer();
    checkVer(true);
  } else if (a === 'update') doUpdate();
  else if (a === 'reload') reloadApp();
  else if (a === 'pingTry') {
    pingAt = 0;
    ping();
  } else if (a === 'petKd') petKinds();
  else if (a === 'petKdSet') {
    put('pet', { id: 'kind', k: PKD[id] ? id : '', by: me, at: Date.now() });
    popX();
    petMsg = '';
    renderMain();
    petHop();
    beep(784, 2);
  } else if (a === 'updNow') {
    popX();
    doUpdate(true);
  } else if (a === 'updEnd') {
    popX();
    updAfter = true;
    updLabel('通話のあとに更新します');
    toast('通話が終わったら、自動で更新します');
  } else if (a === 'safe') pop('安全について', safeText(), 'safe');
  else if (a === 'pcTm') pcTimer();
  else if (a === 'inst') install();
  else if (a === 'instX') {
    P.instLater = true;
    saveP();
    instBar();
    toast('左下の●→「アプリとして使う」から、いつでも入れられます');
  } else if (a === 'updLater') $('#upd')?.remove();
  else if (a === 'frHome') open(HOME, 'home');
  else if (a === 'copyNum' || a === 'copyFr') {
    try {
      await navigator.clipboard.writeText(a === 'copyNum' ? numFmt(P.num) : friendCode());
      toast(a === 'copyNum' ? '番号をコピーしました' : '招待コードをコピーしました');
    } catch (err) {
      toast('コピーできませんでした。長押しか選択でコピーしてね');
    }
  } else if (a === 'newFr') {
    if (confirm('招待コードを作り直しますか？（前のコードは使えなくなります）')) {
      P.fcode = rnd(16);
      saveP();
      renderMain();
    }
  } else if (a === 'frYes') {
    const r = P.reqs[id];
    if (!r) return;
    addFriend(id, r.n, rnd(12), rnd(20));
    const f = P.friends.find(f => f.uid === id);
    f.num = r.num;
    saveP();
    replies[id]?.({ t: 'ok', n: P.name, code: f.code, secret: f.secret });
    delete replies[id];
    toast(r.n + ' と友達になりました！');
  } else if (a === 'frNo') {
    delete P.reqs[id];
    saveP();
    replies[id]?.({ t: 'no' });
    delete replies[id];
    redrawHome();
  } else if (a === 'frCancel') endVisit(id);
  else if (a === 'frAsk') {
    popX();
    const num = await numOf(id);
    P.out[num] = { at: Date.now(), tk: '', st: '', n: nameOf(id) };
    saveP();
    if (routes(id).length) dmSend(id, { t: 'fr', d: { t: 'req', n: P.name } });
    visit(num);
    toast('友達申請をしました');
  } else if (a === 'unfriend') {
    if (popIs('more')) popX();
    if (!confirm(`${nameOf(id)} と友達をやめますか？（DMの履歴は残ります）`)) return;
    dropFriend(id);
    drop('f' + id);
    saveP();
    renderSide();
    renderMain();
  } else if (a === 'begin') {
    const n = $('#sName').value.trim().slice(0, 24);
    if (!n) {
      toast('ニックネームを入れてね');
      return;
    }
    if (!P.name) P.nw = 1;
    P.name = n;
    saveP();
    const f = parseFriend(location.hash);
    clearHash();
    $('#setup').hidden = true;
    open(HOME, 'home');
    rollDay();
    applyTheme();
    await startLobby();
    if (f) askFriend(f);
  } else if (a === 'backCall') open(ctxOfSrv(C.srv), 'call', C.vc);
  else if (a === 'rxOpen') {
    V.openRx = V.openRx === id ? null : id;
    renderChatList();
  } else if (a === 'rx') {
    const m = D.msgs[id];
    if (!m) return;
    const c0 = own(m.react, me);
    const cur = Array.isArray(c0) ? c0 : [];
    const k = b.dataset.e;
    const nx = cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k];
    V.openRx = null;
    setOwn('msgs', id, 'react', nx);
  } else if (a === 'edMsg') startEdit(id);
  else if (a === 'edX') endEdit();
  else if (a === 'delMsg') {
    if (!confirm('このメッセージを削除しますか？（みんなの画面から消えます。元には戻せません）')) return;
    V.openRx = null;
    if (V.edit === id) endEdit();
    del('msgs', id);
  } else if (a === 'stamp') {
    post({ kind: 'stamp', text: b.dataset.s });
    slUsed('t:' + b.dataset.s);
  } else if (a === 'logCopy') {
    const z = n => String(n).padStart(2, '0'),
      l = CL.map(([t, x]) => {
        const d = new Date(t);
        return `${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())} ${x}`;
      });
    navigator.clipboard.writeText(`たまり場 ${APP_VER}${PC ? ' PC' : ''}\n${l.join('\n')}`).then(
      () => toast('コピーしました。名前やメッセージは入っていません'),
      () => toast('コピーできませんでした'),
    );
  } else if (/^sl[A-Z]/.test(a)) slAct(a, b);
  else if (a === 'rsvp') setOwn('plans', id, 'rsvp', b.dataset.v);
  else if (a === 'done') {
    setOwn('plans', id, 'done', true);
    payOnce('pd' + id, 30, '参加おつかれ！');
  } else if (a === 'delPlan') del('plans', id);
  else if (a === 'vote') setOwn('polls', id, 'votes', +b.dataset.i);
  else if (a === 'delPoll') del('polls', id);
  else if (a === 'delGame') setGames(D.games.list.filter((_, i) => i !== +b.dataset.i));
  else if (a === 'seedGames') setGames(SEED);
  else if (a === 'addCh') {
    const v = !!b.dataset.v,
      s = X;
    askText(
      v ? '新しい音声チャンネル' : '新しいテキストチャンネル',
      v ? '名前（例：スプラ部屋）' : '名前（例：マイクラ部）',
      '',
      24,
      n => {
        if (!me || s.gone) return;
        const cid = 'c' + nid();
        put('chans', { id: cid, name: n, by: me, ed: me, at: Date.now(), ...(v ? { v: true } : {}) }, s);
        if (X === s) go(v ? 'call' : 'chat', cid);
      },
    );
  } else if (a === 'delCh') {
    if (popIs('more')) popX();
    const vs = chAll(X, true).some(c => c.id === id),
      c = chAll(X, vs).find(c => c.id === id);
    if (!c) return;
    if (!vs && chans().length < 2) {
      toast('テキストチャンネルは最低1つ必要です');
      return;
    }
    if (vs && (inCallUsers(X, id).length || (C.srv === X && C.vc === id))) {
      toast('通話中の人がいるので、いまは消せません');
      return;
    }
    if (!confirm(`「${c.name}」を削除しますか？（みんなの画面から消えます。設定から元に戻せます）`)) return;
    put('chans', { ...(D.chans[id] || { at: 0, ...(vs ? { v: true } : {}) }), id, name: c.name, hid: true, ed: me });
    if (V.view === (vs ? 'call' : 'chat') && (vs ? V.vc : V.ch) === id) go('chat', homeCh());
  } else if (a === 'backCh') {
    const c = D.chans[id];
    if (c) {
      const { hid, ...o } = c;
      put('chans', { ...o, ed: me });
      renderMain();
    }
  } else if (a === 'invite' || a === 'copyInvite') {
    try {
      await navigator.clipboard.writeText(inviteLink());
      toast(
        location.protocol === 'file:'
          ? '招待コードをコピーしました！ファイルと一緒に送ってね'
          : '招待リンクをコピーしました！友達に送ってね',
      );
    } catch (err) {
      go('set');
    }
  } else if (a === 'poke') {
    const s = !X.dm && online.has(id) ? X : routes(id)[0];
    if (!s) return;
    s.A.poke.send({ to: id }, { target: peersOf(s, id) }).catch(() => {});
    toast(nameOf(id) + ' をつついた！');
  } else if (a === 'dice') {
    if (rolling || !me) return;
    rolling = true;
    const x = X,
      n = +b.dataset.n,
      f = $('#diceFace');
    let k = 0;
    const t = setInterval(() => {
      if (f) f.textContent = Array.from({ length: n }, () => DICE[(Math.random() * 6) | 0]).join('');
      if (++k > 8) {
        clearInterval(t);
        const v = Array.from({ length: n }, () => 1 + ((Math.random() * 6) | 0));
        if (f) f.textContent = v.map(x => DICE[x - 1]).join('');
        post({ kind: 'dice', vals: v }, x);
        rolling = false;
      }
    }, 70);
  } else if (a === 'gacha') {
    if (rolling) return;
    const x = X,
      L = D.games.list;
    if (!L.length) {
      toast('先にゲームを追加してね');
      return;
    }
    rolling = true;
    const o = $('#gachaOut');
    let k = 0;
    const t = setInterval(() => {
      if (o) o.textContent = L[(Math.random() * L.length) | 0];
      if (++k > 14) {
        clearInterval(t);
        const gm = L[(Math.random() * L.length) | 0];
        if (o) o.textContent = '★ ' + gm + ' ★';
        post({ kind: 'pick', text: `ゲームガチャ → 「${gm}」に決定！` }, x);
        rolling = false;
      }
    }, 90);
  } else if (a === 'joinCall') joinCall(true, b.dataset.srv ? S.get(b.dataset.srv) : X, b.dataset.vc || V.vc);
  else if (a === 'joinAudio') joinCall(false);
  else if (a === 'leaveCall') leaveCall();
  else if (a === 'mic' || a === 'cam') {
    const tr = a === 'mic' ? micT() : C.camTrack;
    if (tr) {
      tr.enabled = !tr.enabled;
      renderInbar();
      if (inCallView()) renderMain();
      renderPip();
    }
  } else if (a === 'screen') toggleScreen();
  else if (a === 'pcsnd') toggleSnd();
  else if (a === 'pip') openPip();
  else if (a === 'scrAgain') {
    toggleScreen();
    popX();
  } else if (a === 'crack') crack();
  else if (/^hp(On|Stop|Add|Off)$/.test(a)) helpAct(a, id);
  else if (a === 'lgV') {
    V.lgAll = !!b.dataset.v;
    renderMain();
  } else if (a === 'lgGo') open(FUN, 'log');
  else if (a === 'gmNew') gameStartPop();
  else if (a === 'gmPick') $('#gmN').value = b.dataset.v;
  else if (a === 'gshSet') {
    setShare(b.dataset.v === '1');
    popX();
    if (X.fun) renderMain();
  } else if (a === 'bigTx') {
    V.big = !V.big;
    b.textContent = V.big ? 'でっか文字：ON' : 'でっか文字';
  } else if (a === 'plGo') {
    setSta(b.dataset.v);
    if (X.fun) renderMain();
  } else if (a === 'lvGo') {
    popX();
    open(FUN, 'titles');
  } else if (a === 'lvAll') achTake('all');
  else if (a === 'lvSet') lvSet(b.dataset.n);
  else if (a === 'appDM') open(HOME, 'app');
  else if (a === 'mailOpen') mailOpen(id);
  else if (a === 'mailGet') mailGet(id);
  else if (a === 'tkAsk') tkAsk(id);
  else if (a === 'tkOk') tkUse(id);
  else if (a === 'tkShop') {
    popX();
    open(FUN, 'shop');
  } else if (/^cp(New|Kind|Take|Start|End|Luck|Give|Num|Vote|Del)$/.test(a)) cupAct(a, b);
  else if (a === 'stKind') {
    V.stF = !!b.dataset.v;
    stallForm();
  } else if (a === 'stBuyOk') stallBuy(id, +b.dataset.pt);
  else if (/^st(New|Edit|End|EndOk|Buy|Undo|Get|Drop|Dep)$/.test(a)) stallAct(a, id);
  else if (a === 'bellPop') bellPop();
  else if (a === 'bellGo') bellGo(b.dataset.v === '1');
  else if (a === 'bellStop') evOut ? evStop(true) : bellStop('止めました');
  else if (a === 'evPop') evPop();
  else if (a === 'evGo') evGo(b.dataset.v === '1', idOk(id) ? id : '');
  else if (a === 'bellJoin') {
    const i = bellOff();
    if (i?.s) joinCall(true, i.s, i.vc);
  } else if (a === 'bellOff') bellOff();
  else if (a === 'bellChat') bellOff(true);
  else if (a === 'miniNext') {
    nextSolo();
    syncMini();
  } else if (a === 'miniGo') open(ctxOfSrv(C.srv), 'call', C.vc);
  else if (a === 'bigX') closeBig();
  else if (a === 'bigTurn') {
    BIG.turn = !BIG.turn;
    syncBig();
  } else if (a === 'miniOff') {
    MINI.on = false;
    syncMini();
    toast('小窓をしまいました。通話の「その他」→「小窓で表示」でまた出せます');
  } else if (a === 'micTest') {
    if (C.test) {
      C.test.getTracks().forEach(t => t.stop());
      C.test = null;
      delete C.an.test;
      renderDevs();
      return;
    }
    try {
      tone = tone || new AudioContext();
      tone.resume();
    } catch (err) {}
    try {
      C.test = await navigator.mediaDevices.getUserMedia({
        audio: P.mic
          ? { deviceId: { ideal: P.mic }, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
          : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      delete C.an.test;
      renderDevs();
      setTimeout(() => {
        if (C.test && !C.local) {
          C.test.getTracks().forEach(t => t.stop());
          C.test = null;
          renderDevs();
        }
      }, 20000);
    } catch (err) {
      toast('マイクを使えませんでした（ブラウザのマイク許可を確認してね）');
    }
  } else if (a === 'attach') $('#fileIn')?.click();
  else if (a === 'getFile') {
    const m = D.msgs[id];
    if (m) askFile(m, false);
  } else if (a === 'testSound') {
    try {
      tone = tone || new AudioContext();
      if (tone.setSinkId) await tone.setSinkId(P.sink && P.sink !== 'default' ? P.sink : '').catch(() => {});
    } catch (err) {}
    beep(523, 3);
  } else if (a === 'gather') {
    if (!C.srv) return;
    if (C.srv.pair) {
      dmRing(C.srv, true);
      toast('もう一度呼びました');
      return;
    }
    evPop(C.srv, C.vc);
  } else if (a === 'closeRing') $('#ring').hidden = true;
  else if (a === 'notifLater') {
    P.notifAsk = false;
    saveP();
    renderMain();
  } else if (a === 'testNotif') {
    if (canNotif() && Notification.permission === 'granted') {
      if (ownSub?.e) {
        toast('5秒後に送ります。いまのうちに画面を閉じてもOK');
        if (!P.tk[me]) {
          P.tk[me] = rnd(24);
          saveP();
          pushState();
        }
        setTimeout(async () => {
          const st = await pushTo(me, ownSub, {
            dm: true,
            f: me,
            tk: P.tk[me],
            n: 'テスト',
            b: '通知のテストです。届いてるよ！',
          });
          if (!(st >= 200 && st < 300)) toast('うまく送れませんでした（' + st + '）');
        }, 5000);
      } else {
        toast('5秒後に鳴らします。いまのうちに画面を閉じてもOK');
        setTimeout(() => {
          pingAt = 0;
          ping();
          try {
            if (PC) PC.notify('テスト', { body: '通知のテストです。届いてるよ！', tag: 'test' });
            else new Notification('たまり場', { body: '通知のテストです。届いてるよ！' });
          } catch (err) {}
        }, 5000);
      }
    } else toast('通知が許可されていません');
  } else if (a === 'notif') {
    if (P.notif) {
      P.notif = false;
    } else {
      if (!canNotif()) {
        toast(
          isIOS
            ? '「ホーム画面に追加」したアイコンから開くと、通知をオンにできます'
            : 'この開き方では通知を出せません。アプリ内の音とお知らせで届きます',
        );
        P.notifAsk = false;
        saveP();
        renderMain();
        redrawNt();
        return;
      }
      const r = await Notification.requestPermission().catch(() => 'denied');
      P.notif = r === 'granted';
      if (!P.notif) toast('通知が許可されませんでした');
    }
    saveP();
    if (V.view === 'chat' && !X.dm) renderMain();
    redrawNt();
    ensurePush();
    postBox();
  } else if (a === 'leave') {
    const s = X;
    if (
      !confirm(
        metaOf(s).own === me && members().length > 1
          ? `あなたは「${s.info.title}」の管理者です。抜けると、管理する人がいなくなることがあります。それでも抜けますか？`
          : `「${s.info.title}」から抜けますか？`,
      )
    )
      return;
    if (C.srv === s) leaveCall();
    flush(s);
    S.delete(s.info.code);
    P.rooms = P.rooms.filter(r => r.code !== s.info.code);
    drop(s.info.code);
    saveP();
    s.room?.leave().catch(() => {});
    if (ownSub?.e) resetPush();
    else pushState();
    const n = S.values().next().value;
    X = null;
    open(n || HOME, n ? undefined : 'home');
  } else if (a === 'create' || a === 'join') {
    const n = P.name || $('#sName').value.trim().slice(0, 24);
    if (!n) {
      toast('名前を入れてね');
      return;
    }
    const info =
      a === 'join'
        ? parseInvite($('#sLink').value.trim())
        : { code: rnd(12), secret: rnd(20), title: $('#sTitle').value.trim().slice(0, 30) || 'ゲーム部', mk: 1 };
    if (!info) {
      toast('招待リンクが正しくないみたい');
      return;
    }
    if (!P.name) P.nw = 1;
    P.name = n;
    saveP();
    clearHash();
    rollDay();
    applyTheme();
    startLobby();
    const had = S.has(info.code);
    if (!addSrv(info)) return;
    if (a === 'create') {
      go('set');
      toast('たまり場ができました！招待リンクを友達に送ろう');
    } else if (had) toast('もう入っているたまり場です');
  }
});
document.addEventListener(
  'toggle',
  e => {
    if (e.target.id === 'dvb') V.dv = e.target.open;
  },
  true,
);
let popDown = false;
$('#pop').addEventListener('pointerdown', e => {
  popDown = e.target.id === 'pop';
});
$('#pop').addEventListener('click', e => {
  // the press has to begin outside as well: selecting text can end there
  if (e.target.id === 'pop' && popDown && !popForm()) popX();
});
document.addEventListener('change', e => {
  if (e.target.id === 'bellChk') {
    P.nobell = !e.target.checked;
    saveP();
    pushState();
    shareBell();
  }
  if (e.target.id === 'liteChk') setLite(e.target.checked);
  else if (e.target.id === 'moveChk') setMove(e.target.checked);
});
document.addEventListener('change', e => {
  if (e.target.id === 'bdChk') {
    G().bd = e.target.checked;
    G().equ = Date.now();
    saveP();
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'decoChk') {
    G().deco = e.target.checked;
    G().equ = Date.now();
    saveP();
    applyTheme();
  }
});
document.addEventListener('keydown', e => {
  // Escape also cancels a kana conversion
  if (e.key === 'Escape' && !e.isComposing && e.keyCode !== 229 && !$('#pop').hidden && !popForm()) popX();
  else if (e.key === 'Escape' && V.edit) {
    e.preventDefault();
    endEdit();
  } else if (e.key === 'ArrowUp' && e.target.id === 'msg' && !e.target.value && !V.edit && !e.isComposing) {
    const m = live('msgs')
      .filter(m => m.ch === V.ch && m.by === me && m.kind === 'text')
      .sort(byOrd)
      .pop();
    if (m) {
      e.preventDefault();
      startEdit(m.id);
    }
  }
});
document.addEventListener('pointerdown', e => {
  if (e.target.closest('.qk')) {
    e.preventDefault();
    gTap();
  }
});
document.addEventListener('keydown', e => {
  if ($('#play').hidden || e.isComposing || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.code === 'Space' && M?.game === 'quick' && $('.qk')) {
    e.preventDefault();
    if (!e.repeat) gTap();
  } else $('#play').k?.(e);
});
document.addEventListener('contextmenu', e => {
  const m = e.target.closest('.m[data-m]');
  if (!m || e.target.closest('a,img,video,audio') || String(getSelection())) return;
  e.preventDefault();
  V.openRx = m.dataset.m;
  renderChatList();
});
document.addEventListener(
  'pointerdown',
  () => {
    try {
      if (tone && tone.state !== 'running') tone.resume();
    } catch (e) {}
  },
  true,
);
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'askForm') return askEnd();
  if (f.id === 'sendForm') {
    const i = $('#msg'),
      t = i.value.trim();
    if (!t) return;
    if (V.edit) {
      const m = D.msgs[V.edit];
      if (m && !m.deleted && t !== m.text) put('msgs', { ...m, text: t.slice(0, 2000), ed: Date.now() });
      endEdit();
      typing(false);
      return;
    }
    i.value = '';
    setKey(X.drafts, V.ch, '');
    V.stick = true;
    {
      const r = V.re && D.msgs[V.re],
        men = findMen(t);
      V.re = null;
      V.at = null;
      post({
        text: t.slice(0, 2000),
        ...(V.big && abOn('big') ? { big: 1 } : {}),
        ...(isTx(V.tx) && has(V.tx) ? { tx: V.tx } : {}),
        ...(r && !r.deleted ? { re: { id: r.id, by: r.by, t: msgPreview(r) } } : {}),
        ...(men.length ? { men } : {}),
      });
      showRe();
      sug();
    }
    clearTimeout(typT);
    typing(false);
  } else if (f.id === 'planForm') {
    const t = $('#pTitle').value.trim(),
      ts = new Date($('#pWhen').value).getTime();
    if (!t || !ts || !me) return;
    const id = nid();
    put('plans', {
      id,
      by: me,
      title: t,
      note: $('#pNote').value.trim(),
      ts,
      rsvp: { [me]: { v: 'yes', t: Date.now() } },
      done: {},
      at: Date.now(),
    });
    track('plan');
    payOnce('pm' + id, 10, '約束を立てた！');
    post({ kind: 'system', text: `${P.name} が約束を立てた：${fmt(ts)} ${t}` });
    f.reset();
  } else if (f.id === 'gameForm') {
    const g = $('#gAdd').value.trim().slice(0, 40);
    if (!g || D.games.list.includes(g)) return;
    setGames([...D.games.list, g]);
  } else if (f.id === 'pickForm') {
    const pool = [...(me ? [me] : []), ...online];
    if (pool.length < 2) {
      toast('オンラインの人が2人以上いるときに使えます');
      return;
    }
    const w = pool[(Math.random() * pool.length) | 0];
    const t = $('#pickTopic').value.trim() || '次の担当';
    post({ kind: 'pick', text: `くじ「${t}」→ ${nameOf(w)} に決定！（${pool.length}人から）` });
    f.reset();
    toast(nameOf(w) + ' に決定！');
  } else if (f.id === 'pollForm') {
    const q = $('#qQ').value.trim(),
      opts = $('#qOpts')
        .value.split('\n')
        .map(s => s.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 8);
    if (!q || opts.length < 2) {
      toast('選択肢は2つ以上入れてね');
      return;
    }
    put('polls', { id: nid(), by: me, q, opts, votes: {}, at: Date.now() });
    track('vote');
    post({ kind: 'system', text: `${P.name} が投票をつくった：${q}` });
    f.reset();
  } else if (f.id === 'frForm') {
    const i = $('#frIn'),
      v = i.value;
    i.value = '';
    if (!askFriend(parseFriend(v))) $('#frIn').value = v;
  } else if (f.id === 'startForm') {
    if (V.si) {
      if (document.activeElement?.id === 'bkCode') return restore($('#bkCode').value);
      const g = f.querySelector('.go');
      g.disabled = true;
      await login($('#liNum').value, $('#liPw').value);
      g.disabled = false;
    } else f.querySelector('[data-act=begin]').click();
  } else if (f.id === 'letForm') letSend();
  else if (f.id === 'ttlForm') {
    const t = $('#ttlIn').value.trim().slice(0, 30);
    if (!t || !isAdm(X)) return;
    put('meta', { id: 'ttl', t, by: me, at: Date.now() });
    takeTitle(X);
    renderAll();
    renderMain();
    toast('名前を変えました');
  } else if (f.id === 'gForm') {
    const i = $('#gIn'),
      t = i.value.trim();
    i.value = '';
    if (t) act({ k: 'g', t });
  } else if (f.id === 'lgForm') {
    const i = $('#lgPw'),
      v = i.value;
    if (await setLogin(v)) {
      devLink();
      toast('決めました。ほかの機種では、番号とこのあいことばでログインしてね');
    }
  } else if (f.id === 'acctForm') {
    if (setName($('#acName').value)) $('#acct').hidden = true;
  }
});
document.addEventListener('submit', e => {
  if (!['askForm', 'sendForm', 'startForm', 'acctForm', 'gForm', 'lgForm', 'letForm', 'ttlForm'].includes(e.target.id) && D) {
    document.activeElement?.blur?.();
    renderMain();
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'seaIn') {
    searchRun();
    return;
  }
  if (e.target.id === 'msg') {
    sug();
    if (V.edit) return;
    setKey(X.drafts, V.ch, e.target.value);
    typing(true);
    clearTimeout(typT);
    typT = setTimeout(() => typing(false), 2500);
  }
});
window.addEventListener('focus', () => {
  if (D && V.view === 'chat') {
    renderChatList();
    renderSide();
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) drainInbox();
  if (!document.hidden && V.view === 'chat') {
    renderChatList();
    renderSide();
  }
});
setInterval(() => {
  if (!X || X.dm) return;
  if (V.view === 'chat') {
    const n = nextPlan(),
      e = $('#next');
    if (e && n) e.querySelector('.cd') && (e.querySelector('.cd').textContent = until(n.ts));
  } else if (V.view === 'plans' && !document.activeElement?.closest('form')) renderMain();
}, 30000);
