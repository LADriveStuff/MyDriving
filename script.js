const $ = (selector) => document.querySelector(selector);
const icon = (name) => `<svg class="icon"><use href="#${name}"/></svg>`;

// MARK: Theme

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("meta[name=theme-color]").content = getComputedStyle(document.documentElement).getPropertyValue("--page").trim();
  for (const button of $("#theme").children) button.setAttribute("aria-pressed", button.dataset.theme === theme);
  for (const image of document.querySelectorAll("img.phone:not([data-look])")) {
    image.src = image.getAttribute("src").replace(/(light|dark)/, theme);
  }
  showLook(theme);
}
// The settings section shows both looks in turn, starting with the page's own.
function showLook(theme) {
  for (const image of document.querySelectorAll("[data-look]")) image.classList.toggle("on", image.dataset.look === theme);
}
$("#theme").addEventListener("click", ({ target }) => {
  const theme = target.closest("button")?.dataset.theme;
  if (!theme) return;
  setTheme(theme);
  try { localStorage.theme = theme; } catch {} // Private windows may refuse. The switch still works.
});
setTheme(document.documentElement.dataset.theme);

// MARK: The live card, drawn the way the app draws it

const roads = {
  straight: "M80 60V-10",
  bend: "M80 60V24C80 8 72 4 66-10",
  ramp: "M80 60V28C80 18 90 12 104 4",
  right: "M80 60V24H110",
  left: "M80 60V24H40",
  winding: "M80 60V34C80 24 90 24 90 15S76 8 76-6",
};

/** `turn` is what's next; with `speed` or `limit` it is a camera. The line below is `then`, or else the arrival time. */
function card({ symbol, distance = "", title, road, limit, speed, pace = "", then, eta, cameraAt }) {
  const way = road && !pace ? `
    <svg class="way" viewBox="0 0 100 44.400" preserveAspectRatio="xMaxYMax slice" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${roads[road]}" stroke="#fff" stroke-opacity=".16" stroke-width="7.400"/><path d="${roads[road]}" stroke="#B99BFF" stroke-width="3.200"/>
      ${cameraAt ? `<circle cx="80" cy="${cameraAt}" r="3.400" fill="#E9524E" stroke="#fff" stroke-width=".8"/>` : ""}
      <circle cx="80" cy="35" r="5.200" fill="#fff"/><path d="M80 31.500l2.600 6.600-2.600-1.500-2.600 1.500z" fill="#0A84FF"/>
    </svg>` : "";
  const numbers = `${speed ? `<span class="gap"></span>${speed}` : ""}${limit ? `${speed ? "" : '<span class="gap"></span>'}<em>${limit}</em>` : ""}`;
  return `<span class="live ${pace}">${way}<span class="words ${way ? "beside" : ""}">
    <span class="top">${speed ? "" : icon(symbol)}${distance}${numbers}</span>
    <span class="title ${title.length > 15 ? "long" : ""}">${speed ? icon(symbol) : ""}${title}</span>
    ${then ? `<span class="second">${icon(then[0])}${then[1]}</span>` : eta ? `<span class="second eta">ETA ${eta}</span>` : ""}</span></span>`;
}

const eta = "10:24 AM", ramp = ["slight", "1.1 mi · US-101 South"];
const moments = {
  settingOff: ["Setting off", "Until you are on your route.", { symbol: "line", title: "Head for the purple line", road: "winding" }],
  turn: ["Next turn", "How far it is, and when you arrive.", { symbol: "slight", distance: "1.4 mi", title: "US-101 South", road: "straight", eta }],
  close: ["Almost there", "The bend comes down to meet you.", { symbol: "slight", distance: "400 ft", title: "US-101 South", road: "ramp", eta }],
  long: ["Long road name", "Two lines, clear of the road.", { symbol: "right", distance: "0.8 mi", title: "Silver Creek Valley Place", road: "right", eta }],
  far: ["Further on", "A dot on the road, no warning yet.", { symbol: "left", distance: "0.6 mi", title: "Bernal Rd", road: "bend", cameraAt: 14, eta }],
  over: ["Too fast", "Red. The warning sound repeats.", { symbol: "camera", distance: "900 ft", title: "Blossom Hill Rd", speed: 46, limit: 35, pace: "over", then: ramp }],
  within: ["At or under the limit", "Green. One soft sound, then quiet.", { symbol: "camera", distance: "600 ft", title: "Blossom Hill Rd", speed: 33, limit: 35, pace: "within", then: ramp }],
  debris: ["Something on the road", "Orange. How far, and what it is.", { symbol: "warning", distance: "0.5 mi", title: "Debris on the road", pace: "caution", then: ["slight", "1.4 mi · US-101 South"] }],
  tree: ["Nearly there", "Your next turn stays below it.", { symbol: "tree", distance: "700 ft", title: "Tree on the road", pace: "caution", then: ["right", "0.8 mi · Bernal Rd"] }],
  around: ["A way around it", "The new route says why.", { symbol: "tree", title: "Going around: tree on the road" }],
  gas: ["Gas stop", "Your next stop after you tap gas.", { symbol: "fuel", distance: "500 ft", title: "ARCO", road: "left", eta }],
  stop: ["Your own stops", "The places you added, in order.", { symbol: "pin", distance: "0.3 mi", title: "Grand Central Market", road: "straight", eta }],
  arriving: ["Arriving", "The end of the drive.", { symbol: "flag", distance: "0.2 mi", title: "Garlic World", road: "bend", eta: "9:42 AM" }],
  again: ["Missed a turn", "It looks for a new way by itself.", { symbol: "again", title: "Finding a new way…", road: "winding" }],
  free: ["Free drive", "No route, just camera warnings.", { symbol: "waves", title: "Watching for cameras ahead" }],
  stale: ["No fresh update", "Old numbers disappear.", { symbol: "camera", title: "Blossom Hill Rd", limit: 35, pace: "over", then: ["slight", "US-101 South"] }],
  off: ["Location is off", "Says how to turn it on.", { symbol: "nowhere", title: "Location is off. Turn it on in Settings → My Driving." }],
};
const groups = [
  ["Turns", "What’s next, how far, the shape of the road, and your arrival time.", ["turn", "close", "long"]],
  ["Cameras", "Your speed beside the limit, in red or green.", ["far", "over", "within"]],
  ["Road hazards", "Trees, rocks, floods, debris and crashes ahead.", ["debris", "tree", "around"]],
  ["Stops", "Everywhere you asked to go.", ["gas", "stop", "arriving"]],
  ["Without a next turn", "Before the route, off the route, or with no route.", ["settingOff", "again", "free"]],
  ["When something is missing", "It says so, and never shows old numbers as new.", ["stale", "off"]],
];

$("#events").innerHTML = groups.map(([name, note, keys]) => `<div class="group"><div><h3 id="card-${name.split(" ").pop().toLowerCase()}">${name}</h3><p>${note}</p></div><ul>${
  keys.map((key) => `<li>${card(moments[key][2])}<div><b>${moments[key][0]}</b>${moments[key][1]}</div></li>`).join("")}</ul></div>`).join("");
$("#lockturn").innerHTML = card(moments.close[2]);
$("#lockcamera").innerHTML = card(moments.over[2]);

// MARK: A link to each main heading

const base = location.href.split(/[?#]/)[0];

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  // The older way, for browsers that refuse.
  const field = Object.assign(document.createElement("textarea"), { value: text, className: "unseen", readOnly: true });
  document.body.append(field);
  field.select();
  const isCopied = document.execCommand("copy");
  field.remove();
  return isCopied;
}

for (const heading of document.querySelectorAll("h1, h2")) {
  const id = heading.closest("section").id, words = heading.textContent.split(" "), last = words.pop();
  const link = Object.assign(document.createElement("a"), { className: "copy", href: `#${id}`, title: "Copy link", innerHTML: icon("link") });
  link.setAttribute("aria-label", `Copy link to “${heading.textContent}”`);
  const end = Object.assign(document.createElement("span"), { className: "last", textContent: last });
  end.append(link);
  heading.replaceChildren(`${words.join(" ")} `, end);
  let timer;
  link.addEventListener("click", async (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return; // Opening it in a new tab still works.
    event.preventDefault();
    history.replaceState(null, "", link.hash);
    const isCopied = await copy(base + link.hash);
    link.dataset.note = $("#copied").textContent = isCopied ? "Link copied" : "Copy it from the address bar";
    link.classList.add("copied");
    link.querySelector("use").setAttribute("href", isCopied ? "#done" : "#link");
    clearTimeout(timer);
    timer = setTimeout(() => {
      link.classList.remove("copied");
      link.querySelector("use").setAttribute("href", "#link");
      $("#copied").textContent = "";
    }, 1800);
  });
}
// The browser looks for the one in the address too early: some headings are made here, and the font moves things.
if (location.hash) addEventListener("load", () => document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" }));

// MARK: Things to try

/** Repeats `step` while the element is on screen. Returns a way to stop. Never starts for people who asked for less motion. */
function repeat(element, milliseconds, step) {
  let timer;
  const watcher = new IntersectionObserver(([{ isIntersecting }]) => {
    clearInterval(timer);
    if (isIntersecting) timer = setInterval(step, milliseconds);
  });
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) watcher.observe(element);
  return () => { watcher.disconnect(); clearInterval(timer); };
}

function show(kind) {
  for (const element of document.querySelectorAll("#roads [data-kind]")) {
    const isShown = element.dataset.kind === kind;
    if (element.matches("button")) element.setAttribute("aria-pressed", isShown); else element.classList.toggle("on", isShown);
  }
}
repeat($("#settings .phones"), 2000, () => showLook($("#settings .on").dataset.look === "dark" ? "light" : "dark"));
const stopFlipping = repeat($("#roads"), 2000, () => show($("#roads .on").dataset.kind === "regular" ? "enthusiast" : "regular"));
$("#kind").addEventListener("click", ({ target }) => {
  if (!target.dataset.kind) return;
  stopFlipping(); // Whoever picks one wants to read it.
  show(target.dataset.kind);
});

// A drive on the CarPlay screen, one moment after another.
const drive = ["settingOff", "turn", "over", "within", "close", "debris", "gas", "again", "arriving"];
let moment = 0;
function play() {
  const [name, , state] = moments[drive[moment++ % drive.length]];
  $("#shown").innerHTML = card(state);
  $("#moment").textContent = name;
}
play();
repeat($("#shown"), 2500, play);

// Up to a camera too fast, down to the limit, and past it. At twice real speed, then again.
const banner = $("#banner"), start = 900, end = -450, frame = 50;
let ahead = start, mph = 46;
repeat($("#approach"), frame, () => {
  if (ahead <= end) [ahead, mph] = [start, 46];
  if (ahead < 600) mph = Math.max(mph - 0.4, 33);
  ahead -= mph * 1.467 * 2 * frame / 1000;
  const isPassed = ahead <= 0;
  banner.className = `banner ${isPassed ? "passed" : Math.round(mph) > 35 ? "over" : ""}`;
  banner.querySelector("use").setAttribute("href", isPassed ? "#slight" : "#camera");
  banner.querySelector(".where b").textContent = distance(isPassed ? 4900 + ahead : ahead);
  banner.querySelector(".where span").textContent = isPassed ? "US-101 South" : "Blossom Hill Rd";
  banner.querySelector(".now b").textContent = Math.round(mph);
  $("#approach .car").style.left = `${(start - ahead) / (start - end) * 100}%`;
});

// MARK: The road down the page

const main = $("main"), road = $("#road"), way = road.querySelector(".way"), driven = road.querySelector(".driven"), car = $("#car");
const sections = [...document.querySelectorAll("main section")];
let length = 0, places = [], shown = "", speed = 0, last = { y: scrollY, time: performance.now() };

/** Down the side margins, crossing over between sections. Always downwards, so every height has one point. */
function layRoad() {
  const width = main.clientWidth, isNarrow = width < 780;
  const side = isNarrow ? 19 : Math.max(26, Math.min(width * 0.045, (width - 1360) / 2 + 65));
  const x = (index) => (isNarrow || index % 2 === 0 ? side : width - side);
  let line = `M${x(0)} 0`;
  places = sections.map((section) => section.offsetTop);
  sections.forEach((section, index) => {
    const top = section.offsetTop, bottom = top + section.offsetHeight, next = sections[index + 1];
    line += `V${bottom + 10}`;
    if (next) line += `C${x(index)} ${bottom + 110} ${x(index + 1)} ${next.offsetTop - 110} ${x(index + 1)} ${next.offsetTop - 10}`;
  });
  for (const path of road.children) path.setAttribute("d", line);
  length = way.getTotalLength();
  move();
}

/** How far along the road a height on the page is. */
function along(height) {
  let low = 0, high = length;
  while (high - low > 1) {
    const middle = (low + high) / 2;
    if (way.getPointAtLength(middle).y < height) low = middle; else high = middle;
  }
  return low;
}

function move() {
  if (!length) return; // Opened partway down, before there is a road.
  const reach = document.documentElement.scrollHeight - innerHeight;
  const height = Math.min(scrollY + innerHeight * (0.3 + 0.35 * (scrollY / Math.max(reach, 1))), main.offsetHeight - 24);
  const at = along(height), here = way.getPointAtLength(at), ahead = way.getPointAtLength(Math.min(at + 6, length));
  const angle = at + 6 < length ? Math.atan2(ahead.y - here.y, ahead.x - here.x) * 180 / Math.PI + 90 : 180;
  car.style.transform = `translate(${here.x}px, ${here.y}px) rotate(${angle}deg)`;
  driven.style.strokeDasharray = `${at} ${length}`;

  const next = places.findIndex((top) => top > height), current = sections[next < 0 ? sections.length - 1 : next - 1];
  // The CarPlay picture shows the card itself.
  $("#next").classList.toggle("away", current?.id === "carplay");
  let state;
  if (current?.id === "cameras") {
    const mph = Math.min(Math.round(speed / 40), 99);
    const left = places[next] - height;
    state = { symbol: "camera", distance: feet(left), title: "This page", speed: mph || "0", limit: 35, pace: mph > 35 ? "over" : "within", then: [sections[next].dataset.turn, sections[next].dataset.next] };
  } else if (next < 0) {
    state = { symbol: "flag", title: "You have arrived" };
  } else {
    const turn = sections[next].dataset.turn, left = places[next] - height;
    state = { symbol: turn, distance: feet(left), title: sections[next].dataset.next, road: left < innerHeight * 0.5 ? (next % 2 ? "right" : "left") : left < innerHeight ? "bend" : "straight" };
  }
  const html = card(state);
  if (html !== shown) $("#next").innerHTML = shown = html;
}

/** As the app writes it. */
function distance(feet) {
  return feet < 1000 ? `${Math.max(Math.round(feet / 50) * 50, 50)} ft` : `${(feet / 5280).toFixed(1)} mi`;
}
const feet = (pixels) => distance(Math.max(pixels, 0) * 1.5);

let waiting = false, resting;
addEventListener("scroll", () => {
  clearTimeout(resting);
  resting = setTimeout(() => { speed = 0; move(); }, 180);
  if (waiting) return;
  waiting = true;
  requestAnimationFrame((time) => {
    const passed = Math.max(time - last.time, 8);
    if (passed < 400) speed = speed * 0.8 + Math.abs(scrollY - last.y) / passed * 1000 * 0.2;
    last = { y: scrollY, time };
    waiting = false;
    move();
  });
}, { passive: true });
new ResizeObserver(layRoad).observe(main);
