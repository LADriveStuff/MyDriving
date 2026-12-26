const $ = (selector) => document.querySelector(selector);
const icon = (name) => `<svg class="icon"><use href="#${name}"/></svg>`;

// MARK: The live card, drawn the way the app draws it

const roads = {
  straight: "M80 60V-10",
  bend: "M80 60V24C80 8 72 4 66-10",
  ramp: "M80 60V28C80 18 90 12 104 4",
  right: "M80 60V24H110",
  left: "M80 60V24H40",
  winding: "M80 60V34C80 24 90 24 90 15S76 8 76-6",
};

/** `turn` is what's next; with `speed` or `limit` it is a camera, and `then` is the line below it. */
function card({ symbol, distance = "", title, road, limit, speed, pace = "", then, cameraAt }) {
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
    ${then ? `<span class="second">${icon(then[0])}${then[1]}</span>` : ""}</span></span>`;
}

const ramp = ["slight", "1.1 mi · US-101 South"];
const events = [
  ["Next turn", "The turn, how far it is, and the road there.", { symbol: "slight", distance: "1.4 mi", title: "US-101 South", road: "straight" }],
  ["Setting off", "Shown until you are on your route.", { symbol: "line", title: "Head for the purple line", road: "winding" }],
  ["Too fast for a camera", "Red, with your speed beside the limit. The warning repeats.", { symbol: "camera", distance: "900 ft", title: "Blossom Hill Rd", speed: 46, limit: 35, pace: "over", then: ramp }],
  ["At or under the limit", "Green. A second sound plays once, then it’s quiet.", { symbol: "camera", distance: "600 ft", title: "Blossom Hill Rd", speed: 33, limit: 35, pace: "within", then: ramp }],
  ["Coming up to the turn", "The bend moves down the card as you get closer.", { symbol: "slight", distance: "400 ft", title: "US-101 South", road: "ramp" }],
  ["A long road name", "Goes over two lines and stays clear of the road.", { symbol: "right", distance: "0.8 mi", title: "Silver Creek Valley Place", road: "right" }],
  ["Camera further on", "Cameras are on the road before the warning starts.", { symbol: "left", distance: "0.6 mi", title: "Bernal Rd", road: "bend", cameraAt: 14 }],
  ["Gas stop ahead", "After you tap gas, the station is your next stop.", { symbol: "fuel", distance: "500 ft", title: "ARCO", road: "left" }],
  ["Passing a stop", "The places you added, in order.", { symbol: "pin", distance: "0.3 mi", title: "Grand Central Market", road: "straight" }],
  ["Finding a new way", "After a missed turn.", { symbol: "again", title: "Finding a new way…", road: "winding" }],
  ["No fresh update", "The numbers go away, because old ones would mislead.", { symbol: "camera", title: "Blossom Hill Rd", limit: 35, pace: "over", then: ["slight", "US-101 South"] }],
  ["Free drive", "No route, just a lookout for cameras.", { symbol: "waves", title: "Watching for cameras ahead" }],
  ["Location is off", "Says how to fix it.", { symbol: "nowhere", title: "Location is off. Turn it on in Settings → My Driving." }],
  ["Arriving", "The end of the drive.", { symbol: "flag", distance: "0.2 mi", title: "Garlic World", road: "bend" }],
];

$("#events").innerHTML = events.map(([name, note, state], index) =>
  `<li><button data-event="${index}" aria-pressed="${index === 0}">${card(state)}<span><b>${name}</b><span class="note">${note}</span></span></button></li>`).join("");
$("#events").addEventListener("click", ({ target }) => {
  const button = target.closest("button");
  if (!button) return;
  for (const other of $("#events").querySelectorAll("button")) other.setAttribute("aria-pressed", other === button);
  $("#shown").innerHTML = card(events[button.dataset.event][2]);
});
$("#shown").innerHTML = card(events[0][2]);
$("#lockturn").innerHTML = card(events[4][2]);
$("#lockcamera").innerHTML = card(events[2][2]);

// MARK: Things to try

const trips = {
  regular: ["52 min", "30 mi", "5", "The quickest way: down to the freeway, then along the coast.", "The regular route from Griffith Observatory to Malibu Pier, straight to the coast."],
  enthusiast: [$("#time").textContent, $("#miles").textContent, $("#seen").textContent, $("#why").textContent, $("#trip").alt],
};
$("#kind").addEventListener("click", ({ target }) => {
  const kind = target.dataset.trip;
  if (!kind) return;
  for (const button of $("#kind").children) button.setAttribute("aria-pressed", button === target);
  $("#trip").src = `img/${kind}.webp`;
  [$("#time").textContent, $("#miles").textContent, $("#seen").textContent, $("#why").textContent, $("#trip").alt] = trips[kind];
});

$("#speed").addEventListener("input", ({ target }) => {
  const isOver = target.value > 35;
  $("#mph").textContent = target.value;
  $("#banner").classList.toggle("over", isOver);
  $("#hears").textContent = isOver ? "The warning sound repeats" : "The green sound played once. Now it’s quiet.";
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

const feet = (pixels) => {
  const far = Math.max(pixels, 0) * 1.5;
  return far < 1000 ? `${Math.round(far / 50) * 50} ft` : `${(far / 5280).toFixed(1)} mi`;
};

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
