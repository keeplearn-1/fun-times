// 中文语音：用手机自带的朗读。重要的话（3）打断小的话，数数（1）不打断别人。
// 手机没有中文、或者声音被拦住时不会卡住游戏：同一句话一直写在屏幕下面，还有小兔子做动作。
(() => {
  "use strict";
  const has = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
  let voice = null, known = false, muted = false, cur = null, until = 0, timer = 0, silent = 0, blocked = false, onDuck = null, onBlocked = null;
  try { muted = localStorage.getItem("star-kids-muted") === "1"; } catch {}
  function load() { if (!has) return; try { const vs = speechSynthesis.getVoices(); if (vs.length) known = true; const zh = vs.filter((v) => /^(zh|cmn)/i.test(v.lang) && !/HK|yue/i.test(v.lang)); voice = zh.find((v) => /CN|Hans/i.test(v.lang)) || zh[0] || null; } catch {} }
  if (has) { load(); try { speechSynthesis.addEventListener("voiceschanged", load); } catch {} }
  const now = () => performance.now(), duck = (on) => { if (onDuck) onDuck(on); };
  function speak(text, pri) {
    const u = new SpeechSynthesisUtterance(text), me = { u, pri, started: false }; cur = me; until = now() + 700 + text.length * 260;
    u.lang = "zh-CN"; if (voice) u.voice = voice; u.rate = 0.95; u.pitch = 1.2;
    u.onstart = () => { me.started = true; silent = 0; blocked = false; if (cur === me) duck(true); };
    u.onend = () => { if (cur === me) { cur = null; duck(false); } };
    u.onerror = (e) => { if (cur === me) { cur = null; duck(false); } if (e.error === "not-allowed") { blocked = true; if (onBlocked) onBlocked(); } };
    try { speechSynthesis.resume(); speechSynthesis.speak(u); } catch { cur = null; }
    setTimeout(() => { if (cur === me && !me.started) { cur = null; if (++silent === 3 && onBlocked) onBlocked(); } }, 2600);
  }
  function say(text, pri = 2) {
    clearTimeout(timer); if (!text) { hush(); return false; }
    if (muted || !has || (known && !voice)) return false;
    const busy = cur && now() < until;
    if (busy && pri < cur.pri) return false;
    if (cur || (has && speechSynthesis.speaking)) { cur = null; try { speechSynthesis.cancel(); } catch {} timer = setTimeout(() => speak(text, pri), 60); } // 有些手机刚取消就开口会吞掉这句，等一小下
    else speak(text, pri);
    return true;
  }
  function hush() { clearTimeout(timer); cur = null; duck(false); try { has && speechSynthesis.cancel(); } catch {} }
  window.Voice = { say, hush, get muted() { return muted; }, set muted(v) { muted = v; if (v) hush(); try { localStorage.setItem("star-kids-muted", v ? "1" : "0"); } catch {} }, none: () => !has || (known && !voice), get blocked() { return blocked || silent >= 3; }, set onDuck(f) { onDuck = f; }, set onBlocked(f) { onBlocked = f; } };
})();
