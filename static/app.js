const GOAL = window.GOAL;
const fmt = (n) => n.toLocaleString("pl-PL", { maximumFractionDigits: 2 });
const lanes = [...document.querySelectorAll(".lane")];
const shown = {};          // aktualnie wyświetlana kwota (do animacji licznika)
let lastIds = new Set();   // żeby podświetlić nowe wpisy
let firstLoad = true;

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const MOODS = [
  [0,   "Jeszcze śpi na kanapie 🛋️"],
  [1,   "Rozgrzewka. Skarpetki założone 🧦"],
  [10,  "Świnka skarbonka coś czuje 🐷"],
  [25,  "Ćwierć drogi, zero wakacji 🏖️❌"],
  [40,  "Kebab już tylko w weekendy 🥙"],
  [50,  "Półmetek! Mama byłaby dumna 👵"],
  [65,  "Doradca bankowy zaczyna dzwonić 📞"],
  [80,  "Czuć zapach mety i nowych butów 👟"],
  [95,  "Ostatnia prosta, nie kupuj niczego!!! 😤"],
  [100, "MILIONER. No, 6% milionera 🏆"],
];

const ADD_QUIPS = [
  (n, k) => `${n} wrzuca ${k} zł. Portfel płacze, przyszłość się śmieje 💰`,
  (n, k) => `+${k} zł dla ${n}. Ktoś tu odmówił sobie kawy z mlekiem owsianym ☕`,
  (n, k) => `${n}: +${k} zł. Rywal właśnie poczuł niepokój 👀`,
  (n, k) => `Brrr! ${k} zł ląduje na koncie ${n}. Skarbonka robi przysiady 🐷💪`,
  (n, k) => `${n} dorzuca ${k} zł. Elon Musk nerwowo spogląda przez ramię 🚀`,
];
const MINUS_QUIPS = [
  (n, k) => `${n} wypłaca ${k} zł. Pizza była tego warta? 🍕`,
  (n, k) => `-${k} zł… ${n}, co ty robisz?! 😱`,
  (n, k) => `${n} „pożycza od siebie” ${k} zł. Jasne, jasne 🙄`,
];
// docinki na pasku pod nagłówkiem: l = prowadzący, o = goniący, d = różnica w zł
const TAUNTS = [
  (l, o, d) => `${l} prowadzi o ${d} zł. ${o}, weź się w garść 💅`,
  (l, o, d) => `${l} ucieka o ${d} zł! ${o} szuka drobnych w kanapie 🛋️`,
  (l, o, d) => `${d} zł przewagi dla ${l}. ${o} ogląda plecy rywala 🏃‍♂️💨`,
  (l, o, d) => `${o} traci ${d} zł. Może sprzedaj coś na OLX? 📦`,
  (l, o, d) => `${l} +${d} zł do przodu. ${o}, słoik na drobne czeka 🫙`,
  (l, o, d) => `Komentator: „${l} odjeżdża o ${d} zł! ${o} chyba zgubił portfel!” 🎙️`,
  (l, o, d) => `${o}, ${d} zł straty to tylko kilka kebabów mniej 🥙`,
  (l, o, d) => `${l} prowadzi o ${d} zł i już zamawia szampana 🍾 (za wcześnie!)`,
  (l, o, d) => `Różnica: ${d} zł. ${o} twierdzi, że to „strategia” 🧠`,
  (l, o, d) => `${o} goni ${l}a jak ZUS przedsiębiorcę — ${d} zł z tyłu 🏃`,
  (l, o, d) => `${l} na prowadzeniu (+${d} zł). ${o} właśnie odwołał subskrypcję Netflixa 📺❌`,
  (l, o, d) => `${d} zł różnicy. Mama ${o}a pyta, czy wszystko w porządku 👵`,
  (l, o, d) => `${l} uśmiecha się szyderczo. ${o} liczy paragony 🧾 (−${d} zł)`,
  (l, o, d) => `Sędzia potwierdza: ${l} +${d} zł. ${o} składa protest 📢`,
  (l, o, d) => `${o}, od dziś obiad z mikrofali. Brakuje ${d} zł do ${l}a 🍲`,
];
const TAUNTS_BY = {
  Damian: [ // prowadzi Damian
    (l, o, d) => `🚀 Rakieta Damiana wchodzi na orbitę (+${d} zł). Samolot Dawida jeszcze kołuje ✈️`,
    (l, o, d) => `🔭 Damian widzi Dawida przez teleskop — tak daleko jest w tyle (${d} zł)`,
    (l, o, d) => `📸 Damian zrobił zdjęcie przewagi: ${d} zł. Ostre jak nowy obiektyw`,
    (l, o, d) => `🧑‍🚀 „Houston, mamy przewagę ${d} zł”. Dawid, Tajlandia trochę się oddala 🇹🇭`,
    (l, o, d) => `🌌 Damian prowadzi o ${d} zł. Dawid, miłość nie zapłaci za bilety 💔✈️`,
    (l, o, d) => `🪐 Damian o ${d} zł przed Dawidem. Ukochana pyta, czemu tak wolno 😤💌`,
  ],
  Dawid: [ // prowadzi Dawid
    (l, o, d) => `✈️ Samolot Dawida już nad Bangkokiem (+${d} zł). Rakieta Damiana stoi na rampie 🚀`,
    (l, o, d) => `💘 Miłość napędza! Dawid +${d} zł. Damian, teleskop poczeka 🔭`,
    (l, o, d) => `🥭 Dawid prowadzi o ${d} zł i już je mango sticky rice. Damian je kanapkę 🥪`,
    (l, o, d) => `💍 Dawid +${d} zł bliżej pierścionka. Damian +0 bliżej teleskopu 🔭`,
    (l, o, d) => `🛺 Tuk-tuk Dawida wyprzedza rakietę Damiana o ${d} zł. Fizyka płacze 🤯`,
    (l, o, d) => `🌙 Damian, zamiast Księżyca oglądasz plecy Dawida (−${d} zł)`,
  ],
};
const TIE_TEXTS = [
  (t) => `⚖️ Remis po ${t} zł. Napięcie jak w finale Mundialu`,
  (t) => `🤝 ${t} zł vs ${t} zł. Bliźniacy finansowi`,
  (t) => `😬 Remis ${t} zł! Kto pierwszy mrugnie, ten stawia pizzę 🍕`,
];
const START_TEXTS = [
  "🏁 Start! Na razie obaj są równie biedni 🤝",
  "🐷 Świnki skarbonki głodne. Kto je pierwszy nakarmi?",
  "🚀 vs ✈️ — silniki rozgrzane, konta puste",
  "💤 0 zł vs 0 zł. Pasjonujące jak mecz bez bramek",
];

const moodFor = (pct) => MOODS.filter(([t]) => pct >= t).pop()[1];

let leaderState = null;
function leaderText({ names, totals, lead }) {
  if (lead === null) return totals[0] === 0 ? pick(START_TEXTS) : pick(TIE_TEXTS)(fmt(totals[0]));
  const l = names[lead], o = names[1 - lead], d = fmt(Math.abs(totals[0] - totals[1]));
  return pick([...TAUNTS, ...(TAUNTS_BY[l] || [])])(l, o, d);
}
function rotateLeader(immediate) {
  if (!leaderState) return;
  const el = document.getElementById("leader");
  let next, tries = 0;
  do { next = leaderText(leaderState); } while (next === el.textContent && ++tries < 10);
  if (immediate) { el.textContent = next; return; }
  el.classList.add("out");
  setTimeout(() => { el.textContent = next; el.classList.remove("out"); }, 350);
}
setInterval(() => rotateLeader(), 7000);

function animateNumber(el, from, to, ms = 1200) {
  const start = performance.now();
  const step = (t) => {
    const p = Math.min((t - start) / ms, 1);
    const e = 1 - Math.pow(1 - p, 4);
    el.textContent = fmt(Math.round((from + (to - from) * e) * 100) / 100);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

const esc = (t) => String(t).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let lastData = null;
const expanded = new Set();  // zawodnicy z rozwiniętą pełną historią
const MONTHS = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
// "2026-12-05 18:22" → "5 gru, 18:22" (rok tylko, gdy inny niż bieżący)
function niceDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(s || "");
  if (!m) return esc(s);
  const year = +m[1] !== new Date().getFullYear() ? ` ${m[1]}` : "";
  return `${+m[3]} ${MONTHS[+m[2] - 1]}${year}${m[4] ? ", " + m[4] : ""}`;
}
let editingId = null;   // wpis otwarty do edycji — odświeżenie danych go nie zamknie

function render(data) {
  lastData = data;
  const names = Object.keys(data.players);
  const totals = names.map((n) => data.players[n].total);
  names.forEach((n, i) => (lastTotals[n] = totals[i]));
  const lead = totals[0] === totals[1] ? null : totals[0] > totals[1] ? 0 : 1;

  const newIds = new Set();
  lanes.forEach((lane) => {
    const name = lane.dataset.player;
    const p = data.players[name];
    const pct = Math.max(0, Math.min(100, (p.total / GOAL) * 100));

    const totalEl = lane.querySelector("[data-total]");
    const prev = shown[name] ?? 0;
    if (prev !== p.total) {
      animateNumber(totalEl, prev, p.total);
      if (!firstLoad) {
        const money = lane.querySelector(".money");
        money.classList.remove("pop"); void money.offsetWidth; money.classList.add("pop");
      }
    }
    shown[name] = p.total;

    lane.querySelector("[data-pct]").textContent = pct.toFixed(1).replace(".", ",");
    lane.querySelector("[data-left]").textContent = fmt(Math.max(0, GOAL - p.total));
    lane.querySelector("[data-bar]").style.width = pct + "%";
    lane.querySelector("[data-mood]").textContent = moodFor(pct);
    lane.classList.toggle("leading", lead !== null && names[lead] === name);

    const ul = lane.querySelector("[data-history]");
    ul.innerHTML = "";
    if (!p.history.length) {
      ul.innerHTML = `<li class="empty">Pusto jak w portfelu po weekendzie 🦗</li>`;
    }
    p.history.forEach((h, i) => {
      newIds.add(h.id);
      const li = document.createElement("li");
      if (!firstLoad && !lastIds.has(h.id)) li.classList.add("new");
      li.style.animationDelay = firstLoad ? `${i * 0.05}s` : "0s";
      const neg = h.kwota < 0;
      li.dataset.id = h.id;
      if (!firstLoad && lastIds.has(h.id)) li.classList.add("static"); // bez ponownej animacji
      if (!h.opis) li.classList.add("nonote");
      li.innerHTML = `
        <span class="date">${niceDate(h.created_at)}</span>
        <span class="amt ${neg ? "neg" : ""}">${neg ? "−" : "+"}${fmt(Math.abs(h.kwota))} zł</span>
        <span class="note ${h.opis ? "" : "none"}">${h.opis ? "📝 " + esc(h.opis) : ""}</span>
        <span class="actions">
          <button class="edit" type="button" title="Edytuj wpis" aria-label="Edytuj wpis">✏️</button>
          <button class="del" type="button" title="Usuń wpis" aria-label="Usuń wpis" data-id="${h.id}">🗑️</button>
        </span>`;
      ul.appendChild(li);
    });
    // długa historia: 5 ostatnich + przycisk „pokaż wszystkie”
    const LIMIT = 5;
    ul.classList.toggle("collapsed", p.history.length > LIMIT && !expanded.has(name));
    if (p.history.length > LIMIT) {
      const more = document.createElement("li");
      more.className = "more";
      more.innerHTML = expanded.has(name)
        ? `<button type="button" data-more>Zwiń ▲</button>`
        : `<button type="button" data-more>Pokaż wszystkie (${p.history.length}) ▼</button>`;
      ul.appendChild(more);
    }

  });
  lastIds = newIds;
  if (editingId !== null) {
    const li = document.querySelector(`.history li[data-id="${editingId}"]`);
    if (li) openEdit(li); else editingId = null;
  }

  // zwycięzca = ten, kto PIERWSZY przekroczył 60 000 zł (i nadal ma ≥ 60 000).
  // Animacja zwycięstwa wraca przy każdym wejściu na stronę i kręci się w pętli.
  const winner = findWinner(data);
  if (winner && celebrating !== winner) celebrate(winner);
  else if (!winner && celebrating && !demo) { closeWin(); celebrating = null; } // np. usunięto wpłatę

  // ikona w nagłówku i duży napis „kto prowadzi”
  const ICON = { Damian: "🚀", Dawid: "✈️" };
  const icon = lead === null ? "🏁" : ICON[names[lead]];
  const badgeText = lead === null
    ? (totals[0] === 0 ? "🏁 Nikt jeszcze nie prowadzi" : "🤝 REMIS — nikt nie prowadzi")
    : `👑 Prowadzi: ${names[lead].toUpperCase()} ${icon}`;
  const headIcon = document.getElementById("headIcon");
  const badge = document.getElementById("leadBadge");
  if (headIcon.textContent !== icon) {
    headIcon.textContent = icon;
    headIcon.classList.remove("swap"); void headIcon.offsetWidth; headIcon.classList.add("swap");
  }
  if (badge.textContent !== badgeText) {
    badge.textContent = badgeText;
    badge.classList.remove("swap"); void badge.offsetWidth; badge.classList.add("swap");
  }

  names.forEach((n, i) => {
    const it = document.querySelector(`[data-sb="${n}"]`);
    if (!it) return;
    it.querySelector(".sb-total").textContent = `${fmt(totals[i])} zł`;
    it.classList.toggle("lead", lead === i);
  });

  leaderState = { names, totals, lead };
  rotateLeader(firstLoad);
  firstLoad = false;
}

async function api(url, opts) {
  const res = await fetch(url, opts);
  if (res.status === 401) { location.href = "login"; throw new Error("Zaloguj się 🔒"); }
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Coś wybuchło 💥");
  return json;
}

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 3500);
}

function floaty(el, text, color) {
  const r = el.getBoundingClientRect();
  const f = document.createElement("div");
  f.className = "floaty";
  f.textContent = text;
  f.style.color = color;
  f.style.left = r.left + r.width / 2 - 40 + "px";
  f.style.top = r.top - 10 + "px";
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 1500);
}

/* ---------- losowe teksty pod formularzem (po 30 na osobę) ---------- */
const HINTS = {
  Damian: [
    "🔭 Każde 500 zł to kolejny milimetr apertury teleskopu",
    "📸 Nowy obiektyw sam się nie kupi. Chociaż Damian próbował go o to prosić",
    "🌌 Droga Mleczna czeka. Konto oszczędnościowe też",
    "🪐 Saturn ma pierścienie, Damian będzie miał montaż paralaktyczny",
    "📷 Matryca full frame: 0 zł. Żart. Wpłacaj dalej",
    "🌠 Spadająca gwiazda spełnia życzenia. Przelew spełnia je szybciej",
    "🔭 Mgławica Oriona nie sfotografuje się sama w 4K",
    "💸 Ujemna kwota? Chyba kupiłeś filtr H-alpha bez pytania…",
    "🌙 Księżyc jest za darmo. Teleskop do niego — niestety nie",
    "📸 „To tylko jeden obiektyw” — powiedział każdy fotograf przed bankructwem",
    "🧑‍🚀 Armstrong zrobił mały krok. Ty zrób mały przelew",
    "🌌 Astrofotografia: hobby, w którym czekasz 6 godzin na 1 zdjęcie i 6 lat na sprzęt",
    "☁️ Kupisz teleskop — będzie pochmurno przez 3 miesiące. Taka jest umowa",
    "🔋 Zasilacz, kable, guider, kamera… lista zakupów dłuższa niż do Andromedy",
    "📷 Statyw z włókna węglowego. Brzmi jak NASA, kosztuje jak NASA",
    "🌠 Za 60 tysięcy możesz w końcu powiedzieć: „to nie szum, to galaktyka”",
    "🪐 Jowisz ma 95 księżyców. Ty masz cel: 60 000 zł",
    "🛰️ Satelity Starlinka psują zdjęcia, ale nie psują motywacji",
    "🔭 Dobsona nie kupisz za uśmiech. Sprawdzaliśmy",
    "📸 Obiektyw 600 mm: żeby widzieć z daleka, jak Dawid odpływa do Tajlandii",
    "🌌 Ciemne niebo bez smogu — jedyne, co jest tańsze niż sprzęt",
    "💡 Wpłać teraz, a za rok zrobisz zdjęcie, na którym widać kosmos, a nie latarnię sąsiada",
    "🌙 Faza Księżyca: przybywający. Faza konta: też przybywające 📈",
    "📷 Mówią, że najlepszy aparat to ten, który masz. Damian chce mieć lepszy",
    "🚀 Houston, mamy problem: Dawid jest za blisko",
    "🔭 Każda złotówka to foton zebrany do lepszej przyszłości",
    "⭐ Gwiazdy świeciły miliardy lat, poczekają aż uzbierasz",
    "🧾 Paragon za sprzęt astro to też rodzaj mapy nieba — długi i przerażający",
    "🌌 Cel: Mgławica Konia. Środek transportu: oszczędności",
    "🛸 Kosmici obserwują. Pokaż im, że umiesz oszczędzać",
  ],
  Dawid: [
    "💘 Każda złotówka to jeden krok bliżej ukochanej. Romeo miał balkon, Dawid ma przelewy",
    "🥭 5 lat w Tajlandii = ok. 1825 mango sticky rice. Liczymy na ciebie",
    "🛵 Skuter w Bangkoku dla dwojga: on prowadzi, ona mówi, gdzie skręcić ❤️",
    "🍜 Pad thai na dwa widelce, jak w „Zakochanym kundlu” 🍝❤️",
    "🏝️ Koh Phi Phi woła. Konto odpowiada: „jeszcze chwila”",
    "🐘 Słonie w Chiang Mai już ćwiczą marsza weselnego 💍",
    "💸 Ujemna kwota? Za wcześnie na tajski masaż, Dawid…",
    "☀️ Tam 32°C, a i tak najgoręcej jest, gdy ona się uśmiecha 🥵❤️",
    "🌶️ Ostrość tajskiej kuchni: 🔥🔥🔥. Ostrość oszczędzania: musi być taka sama",
    "🛺 Tuk-tukiem prosto do ołtarza — następna stacja: 60 000 zł 💒",
    "🥥 Kokos z rurką w hamaku. Wystarczy tylko… wszystko uzbierać",
    "🙏 „Chan rak khun” znaczy „kocham cię”. Dawid ćwiczy codziennie, przelewy też 💌",
    "🏯 Świątynie Bangkoku przetrwały wieki. Twoja motywacja niech przetrwa 5 lat",
    "🧳 Walizka spakowana, serce już dawno w Tajlandii 💓",
    "🍹 Drink z parasolką kosztuje 80 batów. Ten przelew przybliża cię do 1000 takich",
    "💍 Pierścionek sam się nie kupi. Kolano do klęknięcia już rozgrzane",
    "🏖️ Krok 1: uzbierać. Krok 2: Tajlandia. Krok 3: powiedzieć „tak” na plaży 👰🤵",
    "📆 1825 dni bez polskiej zimy. To jest motywacja",
    "🥢 Dwie pary pałeczek, jedna miłość, zero wymówek",
    "🌴 Miłość rośnie jak palma. Konto też musi, bo wesele samo się nie opłaci 💸",
    "🛫 Samolot Dawida tankuje — każda wpłata to litr paliwa",
    "🦈 Nurkowanie w Koh Tao: z rekinami wielorybimi. Wcześniej: z wydatkami",
    "💌 Odległość to tylko liczba. 60 000 zł też. Obie da się pokonać",
    "🍍 Ananas na plaży — 40 batów. Spokój ducha — bezcenny. Wpłata — wymagana",
    "🎉 Full Moon Party czeka. Damian ma tylko księżyc w teleskopie 😏",
    "💒 Ślub na plaży o zachodzie słońca — mnich błogosławi, Damian płacze w kącie",
    "🐠 Rafa koralowa poczeka. Ukochana też, ale lepiej się pospiesz 😘",
    "🏄 Fale w Khao Lak są dobre. Fala przelewów — jeszcze lepsza",
    "😍 Zakochany Dawid oszczędza 2x szybciej. Nauka tego nie potwierdza, ale my tak",
    "🌅 Zachód słońca nad Andamanem, ona obok — za to warto oddać każdą złotówkę ❤️",
  ],
};

function rotateHint(lane, immediate) {
  const el = lane.querySelector("[data-hint]");
  const list = HINTS[lane.dataset.player];
  let next;
  do { next = pick(list); } while (list.length > 1 && next === el.textContent);
  if (immediate) { el.textContent = next; return; }
  el.classList.add("out");
  setTimeout(() => { el.textContent = next; el.classList.remove("out"); }, 400);
}
lanes.forEach((lane, i) => {
  rotateHint(lane, true);
  setTimeout(() => setInterval(() => rotateHint(lane), 8000), i * 4000); // naprzemiennie
});

lanes.forEach((lane) => {
  const form = lane.querySelector("[data-form]");
  const input = form.querySelector('input[name="kwota"]');
  const opisInput = form.querySelector('input[name="opis"]');
  const name = lane.dataset.player;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const data = await api("api/wplata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ osoba: name, kwota: input.value, opis: opisInput.value,
                               push_endpoint: await myPushEndpoint() }),
      });
      const k = parseFloat(input.value.replace(",", "."));
      const neg = k < 0;
      floaty(form.querySelector('button[type="submit"]'), `${neg ? "" : "+"}${fmt(k)} zł ${neg ? "🍕" : "💸"}`,
             neg ? "var(--red)" : "var(--c, #ffd60a)");
      if (!neg) coinRain(lane, Math.min(30, 6 + Math.round(k / 200)));
      playSound(name);
      toast(pick(neg ? MINUS_QUIPS : ADD_QUIPS)(name, fmt(Math.abs(k))));
      input.value = "";
      opisInput.value = "";
      document.activeElement?.blur?.(); // chowa klawiaturę, żeby było widać fajerwerki
      navigator.vibrate?.(neg ? [40, 60, 40] : 35);
      rotateHint(lane);
      render(data);
    } catch (err) {
      form.classList.remove("shake"); void form.offsetWidth; form.classList.add("shake");
      toast(err.message);
    }
  });

  // szybkie kwoty: dodają się do tego, co już wpisane
  form.querySelector(".chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-chip]");
    if (!b) return;
    if (b.dataset.chip === "clear") { input.value = ""; return; }
    const cur = parseFloat(input.value.replace(",", ".")) || 0;
    input.value = String(Math.round((cur + Number(b.dataset.chip)) * 100) / 100).replace(".", ",");
    navigator.vibrate?.(10);
  });

  const ul = lane.querySelector("[data-history]");
  ul.addEventListener("click", async (e) => {
    const li = e.target.closest("li");
    if (!li) return;
    if (e.target.closest("[data-more]")) {
      expanded.has(name) ? expanded.delete(name) : expanded.add(name);
      render(lastData);
      if (!expanded.has(name)) ul.scrollIntoView({ block: "nearest", behavior: "smooth" });
      return;
    }
    if (e.target.closest(".edit")) { editingId = Number(li.dataset.id); openEdit(li); return; }
    if (e.target.closest(".cancel")) { editingId = null; render(lastData); return; }
    const btn = e.target.closest(".del");
    if (!btn) return;
    if (!btn.classList.contains("confirm")) {   // 1. stuknięcie: pytamy
      ul.querySelectorAll(".del.confirm").forEach((b) => { b.classList.remove("confirm"); b.textContent = "🗑️"; });
      btn.classList.add("confirm");
      btn.textContent = "Usunąć?";
      clearTimeout(btn._t);
      btn._t = setTimeout(() => { btn.classList.remove("confirm"); btn.textContent = "🗑️"; }, 3000);
      return;
    }
    clearTimeout(btn._t);
    li.style.opacity = ".3";
    try {
      render(await api(`api/wplata/${btn.dataset.id}`, { method: "DELETE" }));
      toast("🗑️ Wpis usunięty. Nikt nic nie widział 🤫");
    } catch (err) { li.style.opacity = ""; toast(err.message); }
  });

  ul.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, li = f.closest("li");
    try {
      const data = await api(`api/wplata/${li.dataset.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kwota: f.kwota.value, opis: f.opis.value,
                               push_endpoint: await myPushEndpoint() }),
      });
      editingId = null;
      render(data);
      toast("✏️ Poprawione. Księgowa kiwa głową z aprobatą 🧮");
    } catch (err) {
      f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake");
      toast(err.message);
    }
  });

  ul.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && e.target.closest(".edit-form")) {
      e.stopPropagation(); editingId = null; render(lastData);
    }
  });
});

function openEdit(li) {
  const id = Number(li.dataset.id);
  const h = Object.values(lastData.players).flatMap((p) => p.history).find((x) => x.id === id);
  if (!h) return;
  li.classList.add("editing");
  li.innerHTML = `
    <form class="edit-form" autocomplete="off">
      <input name="kwota" type="text" inputmode="decimal" enterkeyhint="done" required value="${esc(String(h.kwota).replace(".", ","))}" aria-label="Kwota">
      <input name="opis" type="text" maxlength="120" enterkeyhint="done" placeholder="📝 Za co?" value="${esc(h.opis || "")}" aria-label="Za co">
      <button type="submit" class="save">✓ Zapisz</button>
      <button type="button" class="cancel">Anuluj</button>
    </form>`;
  const k = li.querySelector('input[name="kwota"]');
  k.focus({ preventScroll: true }); k.select();
  li.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/* ---------- monety i konfetti na canvasie ---------- */
const cv = document.getElementById("confetti");
const ctx = cv.getContext("2d");
let parts = [];
const resize = () => { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; };
addEventListener("resize", resize); resize();

function coinRain(lane, n) {
  const r = lane.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    parts.push({
      x: r.left + Math.random() * r.width, y: -20 - Math.random() * 200,
      vx: (Math.random() - .5) * 2, vy: 2 + Math.random() * 3,
      rot: Math.random() * 6, vr: (Math.random() - .5) * .3,
      emoji: pick(["🪙", "💰", "💵", "🪙"]), life: 220,
    });
  }
  loop();
}

function confetti() {
  const colors = ["#ffd60a", "#ffc300", "#fff6b0", "#ff8a00", "#ffffff"];
  for (let i = 0; i < 260; i++) {
    parts.push({
      x: innerWidth / 2, y: innerHeight / 2,
      vx: (Math.random() - .5) * 22, vy: (Math.random() - 1) * 20,
      rot: Math.random() * 6, vr: (Math.random() - .5) * .4,
      color: pick(colors), w: 6 + Math.random() * 8, life: 260,
    });
  }
  loop();
}

let running = false;
function loop() {
  if (running) return;
  running = true;
  const tick = () => {
    const d = devicePixelRatio;
    ctx.clearRect(0, 0, cv.width, cv.height);
    parts = parts.filter((p) => p.life-- > 0 && p.y < innerHeight + 60);
    for (const p of parts) {
      p.vy += p.g ?? (p.emoji ? .08 : .45); p.vx *= .99;
      p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x * d, p.y * d); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, p.life / 40);
      if (p.emoji) { ctx.font = `${(p.size || 26) * d}px serif`; ctx.fillText(p.emoji, 0, 0); }
      else if (p.spark) { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, 2.5 * d, 0, 7); ctx.fill(); }
      else { ctx.fillStyle = p.color; ctx.fillRect(-p.w * d / 2, -p.w * d / 4, p.w * d, p.w * d / 2); }
      ctx.restore();
    }
    if (parts.length) requestAnimationFrame(tick);
    else { running = false; ctx.clearRect(0, 0, cv.width, cv.height); }
  };
  requestAnimationFrame(tick);
}

/* ---------- dźwięki ---------- */
// Damian: Neil Armstrong, Apollo 11 (NASA, domena publiczna)
// Dawid: tradycyjna tajska orkiestra piphat (Wikimedia Commons, CC BY-SA 3.0)
const SOUNDS = {
  Damian: new Audio("static/sounds/damian-armstrong.m4a?v=3"),
  Dawid: new Audio("static/sounds/dawid-thai.m4a"),
};
Object.values(SOUNDS).forEach((a) => { a.preload = "auto"; a.volume = 0.9; });

function playSound(name) {
  Object.values(SOUNDS).forEach((a) => { a.pause(); a.currentTime = 0; });
  SOUNDS[name].play().catch(() => {});
}

/* ---------- licznik do końca 2027 ---------- */
const DEADLINE = new Date(2028, 0, 1, 0, 0, 0); // północ 31.12.2027 → 1.01.2028 (czas lokalny)
let lastTotals = {};

function updateCountdown() {
  const ms = Math.max(0, DEADLINE - new Date());
  const v = {
    d: Math.floor(ms / 864e5),
    h: String(Math.floor(ms / 36e5) % 24).padStart(2, "0"),
    m: String(Math.floor(ms / 6e4) % 60).padStart(2, "0"),
    s: String(Math.floor(ms / 1e3) % 60).padStart(2, "0"),
  };
  for (const k in v) {
    const el = document.querySelector(`[data-cd="${k}"]`);
    const txt = k === "d" ? v.d.toLocaleString("pl-PL") : v[k];
    if (el.textContent !== txt) {
      el.textContent = txt;
      el.classList.remove("tick"); void el.offsetWidth; el.classList.add("tick");
    }
  }
  updatePace(v.d);
}

function updatePace(days) {
  const pace = document.getElementById("cdPace");
  if (!Object.keys(lastTotals).length) return;
  if (days <= 0) { pace.textContent = "⏰ Czas minął! Kto nie zdążył, ten stawia pizzę 🍕"; return; }
  pace.innerHTML = Object.entries(lastTotals).map(([n, t]) => {
    const left = Math.max(0, GOAL - t);
    return left === 0
      ? `${n}: <b>cel osiągnięty 🏆</b>`
      : `${n} musi odkładać <b>${fmt(Math.ceil(left / days))} zł/dzień</b>`;
  }).join(" · ");
}

updateCountdown();
setInterval(updateCountdown, 1000);

/* ---------- WYGRANA: puchar, gotówka, fanfary, fajerwerki ---------- */
const VICTORY = new Audio("static/sounds/wygrana-aida.m4a");
VICTORY.preload = "auto";
const WIN_INFO = {
  Damian: { avatar: "🧑‍🚀🚀", sub: "Houston, mamy zwycięzcę! Teleskop zamówiony, aparat w koszyku, a Dawid… niech chociaż pozdrowi Tajlandię 🌏" },
  Dawid: { avatar: "👩‍❤️‍💋‍👨✈️", sub: "Miłość wygrywa wszystko — nawet z rakietą! Bilety do Tajlandii kupione, pierścionek gotowy 💍 Damian, możesz pooglądać to przez teleskop 🔭" },
};
VICTORY.loop = true;   // muzyka w pętli
let winTimers = [];
let celebrating = null;  // imię zwycięzcy, którego animacja trwa (lub została zamknięta w tej sesji)

function findWinner(data) {
  const all = [];
  for (const [n, p] of Object.entries(data.players)) p.history.forEach((h) => all.push({ ...h, n }));
  all.sort((a, b) => a.id - b.id);
  const sum = {};
  for (const h of all) {
    sum[h.n] = (sum[h.n] || 0) + h.kwota;
    if (sum[h.n] >= GOAL && data.players[h.n].total >= GOAL) return h.n;
  }
  return null;
}

// przeglądarka może zablokować muzykę po odświeżeniu → zagra po pierwszym dotknięciu/kliknięciu
function playVictory() {
  VICTORY.play().catch(() => {
    const retry = () => { if (!document.getElementById("win").hidden) VICTORY.play().catch(() => {}); };
    addEventListener("pointerdown", retry, { once: true, capture: true });
    addEventListener("keydown", retry, { once: true, capture: true });
  });
}

function celebrate(name) {
  closeWin();
  celebrating = name;
  const win = document.getElementById("win");
  const info = WIN_INFO[name] || { avatar: "🏆", sub: "" };
  document.getElementById("winAvatar").textContent = info.avatar;
  document.getElementById("winName").textContent = `${name.toUpperCase()} WYGRYWA!`;
  document.getElementById("winSub").textContent = `60 000 zł uzbierane! ${info.sub}`;
  win.hidden = false;

  Object.values(SOUNDS).forEach((a) => a.pause());
  VICTORY.currentTime = 0;
  playVictory();

  confetti();
  // gotówka z pucharu, fajerwerki i konfetti — w pętli, dopóki ekran jest otwarty
  winTimers.push(setTimeout(() => {
    winTimers.push(setInterval(cashFromTrophy, 120));
    winTimers.push(setInterval(firework, 700));
    winTimers.push(setInterval(confetti, 6000));
  }, 900));
}

function closeWin() {
  document.getElementById("win").hidden = true;
  winTimers.forEach((t) => { clearInterval(t); clearTimeout(t); });
  winTimers = [];
  VICTORY.pause();
}
document.getElementById("winClose").addEventListener("click", closeWin);
addEventListener("keydown", (e) => { if (e.key === "Escape") closeWin(); });

function cashFromTrophy() {
  const r = document.getElementById("trophy").getBoundingClientRect();
  for (let i = 0; i < 3; i++) {
    parts.push({
      x: r.left + r.width / 2 + (Math.random() - .5) * r.width * .4,
      y: r.top + r.height * .2,
      vx: (Math.random() - .5) * 14, vy: -6 - Math.random() * 9,
      rot: Math.random() * 6, vr: (Math.random() - .5) * .4,
      emoji: pick(["💵", "💵", "💰", "🪙", "💸", "💶"]), size: 30 + Math.random() * 16,
      g: .32, life: 200,
    });
  }
  loop();
}

function firework() {
  const x = innerWidth * (.15 + Math.random() * .7), y = innerHeight * (.1 + Math.random() * .3);
  const color = pick(["#ffd60a", "#ffc300", "#fff6b0", "#ff8a00", "#ffffff", "#5cffa1", "#ff5c9a"]);
  for (let i = 0; i < 50; i++) {
    const a = (i / 50) * Math.PI * 2, sp = 3 + Math.random() * 4;
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: 0, vr: 0,
                 color, w: 4, g: .06, life: 70, spark: true });
  }
  loop();
}

// podgląd bez zmiany danych: http://127.0.0.1:5000/?wygrana=Damian  (albo Dawid)
const demo = new URLSearchParams(location.search).get("wygrana");
if (demo) setTimeout(() => celebrate(demo), 600);

/* ---------- aplikacja na telefon (PWA): Android + iOS ---------- */
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
(() => {
  const btn = document.getElementById("installBtn");
  const bottom = document.getElementById("installBottom");
  const help = document.getElementById("iosHelp");
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (standalone) { // już zainstalowana — chowamy przycisk na dole
    if (bottom) { bottom.hidden = true; bottom.nextElementSibling.hidden = true; }
    return;
  }
  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
  const isAndroid = /Android/.test(ua);
  let deferred = null;

  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; btn.hidden = false; });
  addEventListener("appinstalled", () => { btn.hidden = true; if (bottom) bottom.hidden = true; toast("🎉 Zainstalowane! Szukaj ikony 🏆 na ekranie"); });

  // iOS nie ma przycisku instalacji — pokazujemy instrukcję. Android bez HTTPS też dostaje instrukcję.
  if (isIOS || isAndroid) btn.hidden = false;

  async function install() {
    if (deferred) {
      deferred.prompt();
      await deferred.userChoice;
      deferred = null;
      return;
    }
    if (!isIOS && !isAndroid) {
      help.querySelector("h3").textContent = "💻 Zainstaluj na komputerze";
      help.querySelector("ol").innerHTML = `
        <li><b>Chrome / Edge:</b> kliknij ikonę instalacji <b>⊕</b> po prawej stronie paska adresu</li>
        <li>albo menu <b>⋮</b> → <b>„Zapisz i udostępnij”</b> → <b>„Zainstaluj stronę jako aplikację”</b></li>
        <li><b>Safari (Mac):</b> menu <b>Plik</b> → <b>„Dodaj do Docka”</b></li>
        <li>📱 Na telefonie otwórz adres z tej samej sieci Wi-Fi i stuknij ten sam przycisk</li>`;
    } else if (!isIOS) {
      help.querySelector("h3").textContent = "📲 Zainstaluj na Androidzie";
      help.querySelector("ol").innerHTML = `
        <li>Otwórz tę stronę w <b>Chrome</b></li>
        <li>Stuknij menu <b>⋮</b> w prawym górnym rogu</li>
        <li>Wybierz <b>„Dodaj do ekranu głównego”</b> lub <b>„Zainstaluj aplikację”</b></li>
        <li>Potwierdź — ikona 🏆 pojawi się na ekranie!</li>`;
    }
    help.hidden = false;
  }
  btn?.addEventListener("click", install);
  bottom?.addEventListener("click", install);
  document.getElementById("iosClose")?.addEventListener("click", () => (help.hidden = true));
  help?.addEventListener("click", (e) => { if (e.target === help) help.hidden = true; });
})();



/* ---------- powiadomienia push o wpłatach (wymaga HTTPS) ---------- */
const pushSupported = "serviceWorker" in navigator && "PushManager" in window
  && "Notification" in window && window.isSecureContext;

async function currentSub() {
  if (!pushSupported) return null;
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}
// endpoint tego telefonu — serwer nie wysyła powiadomienia do urządzenia, z którego wpłacono
async function myPushEndpoint() {
  try { return (await currentSub())?.endpoint || ""; } catch (_) { return ""; }
}
const b64ToBytes = (b64) => {
  const s = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - b64.length % 4) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};
const jsonPost = (url, body) => api(url, {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

(async () => {
  const btn = document.getElementById("pushBtn");
  if (!btn || !pushSupported) return;
  let key;
  try { key = (await api("api/push/key")).key; } catch (_) { return; } // serwer bez push (np. wersja lokalna)
  if (!key) return;

  const paint = (on) => {
    btn.textContent = on ? "🔕 Wyłącz powiadomienia o wpłatach" : "🔔 Włącz powiadomienia o wpłatach";
    btn.dataset.on = on ? "1" : "";
  };
  let sub = await currentSub();
  // subskrypcja z innym kluczem serwera (np. po reinstalacji) jest bezużyteczna — odnawiamy
  if (sub && sub.options?.applicationServerKey) {
    const old = new Uint8Array(sub.options.applicationServerKey);
    if (old.join() !== b64ToBytes(key).join()) { await sub.unsubscribe(); sub = null; }
  }
  if (sub) jsonPost("api/push/subscribe", sub.toJSON()).catch(() => {}); // serwer mógł ją zgubić
  paint(!!sub && Notification.permission === "granted");
  btn.hidden = false;

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try {
      const s = await currentSub();
      if (btn.dataset.on && s) {
        await jsonPost("api/push/unsubscribe", { endpoint: s.endpoint }).catch(() => {});
        await s.unsubscribe();
        paint(false);
        toast("🔕 Cisza. Nie dowiesz się, kiedy rywal ucieka 🙈");
        return;
      }
      if (await Notification.requestPermission() !== "granted") {
        toast("🙅 Powiadomienia zablokowane — włącz je w ustawieniach telefonu dla tej apki");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const fresh = s || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
      await jsonPost("api/push/subscribe", fresh.toJSON());
      paint(true);
      toast("🔔 Gotowe! Dostaniesz powiadomienie przy każdej wpłacie rywala 👀");
    } catch (err) {
      toast("😵 Nie udało się włączyć powiadomień: " + err.message);
    } finally {
      btn.disabled = false;
    }
  });
})();

/* ---------- odświeżanie: po powrocie do aplikacji i co 30 s ---------- */
async function refresh() {
  if (document.hidden || editingId !== null || !lastData) return; // nie przerywamy edycji
  try {
    const data = await api("api/state");
    if (JSON.stringify(data) !== JSON.stringify(lastData)) render(data);
  } catch (_) { /* brak sieci — spróbujemy później */ }
}
document.addEventListener("visibilitychange", refresh);
addEventListener("focus", refresh);
setInterval(refresh, 30000);

/* ---------- pasek z wynikiem (telefon): pojawia się po przewinięciu nagłówka ---------- */
(() => {
  const bar = document.getElementById("scorebar");
  const head = document.querySelector("header");
  if (!bar || !head || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(([e]) => bar.classList.toggle("on", !e.isIntersecting), { threshold: 0 })
    .observe(head);
  bar.addEventListener("click", (e) => {
    const it = e.target.closest("[data-sb]");
    if (!it) return;
    document.querySelector(`.lane[data-player="${it.dataset.sb}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();

// start: pobierz dane (na końcu pliku, gdy wszystko jest już zdefiniowane)
api("api/state").then(render).catch((e) => {
  console.error(e);
  const b = document.getElementById("leadBadge");
  if (b) b.textContent = "😵 Nie udało się pobrać danych — odśwież stronę";
});
