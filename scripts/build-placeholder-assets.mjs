// Draws the temporary illustrations of the image bank as SVG and renders them to WebP.
// Usage: node scripts/build-placeholder-assets.mjs
// To replace an illustration with a final photo: add the photo as public/assets/<id>.webp and
// delete the id from ILLUSTRATIONS below, so this script never overwrites it.
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const WIDE = [1600, 900];
const SQUARE = [1200, 1200];

// ---- drawing helpers. One light from the upper left: shadows fall to the right. ----

const rect = (x, y, w, h, fill, r = 0, extra = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const circle = (cx, cy, r, fill, extra = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const ellipse = (cx, cy, rx, ry, fill, extra = "") =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const path = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, stroke, width, extra = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const group = (content, extra = "") => `<g ${extra}>${content}</g>`;
const times = (count, draw) => Array.from({ length: count }, (_, index) => draw(index)).join("");

// Objects standing in front of a wall or lying on a table throw a soft shadow.
const lifted = (content) => group(content, 'filter="url(#cast)"');
// Contact shadow under an object resting on a surface.
const contact = (cx, y, rx, ry = 18) => ellipse(cx + rx * 0.18, y, rx, ry, "#000", 'opacity="0.28" filter="url(#soft)"');

// A wall, a table or floor, and the line where they meet.
function room([w, h], { wall, table, edge, horizon }) {
  return (
    rect(0, 0, w, h, wall) +
    path(`M0 0H${w * 0.62}L${w * 0.2} ${horizon}H0Z`, "#fff", 'opacity="0.09"') +
    rect(0, horizon, w, h - horizon, table) +
    rect(0, horizon, w, 8, edge)
  );
}

function svg([w, h], content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
<filter id="cast" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="30" dy="16" stdDeviation="20" flood-color="#1a1208" flood-opacity="0.24"/></filter>
<filter id="soft" x="-40%" y="-200%" width="180%" height="500%"><feGaussianBlur stdDeviation="12"/></filter>
</defs>${content}</svg>`;
}

// ---- scenes ----

function perfumeLight() {
  const bottle = (x, y, w, h, liquid) =>
    contact(x + w / 2, y + h, w * 0.62) +
    lifted(
      rect(x, y, w, h, "#eef0ec", 34) +
        rect(x + 18, y + h * 0.24, w - 36, h * 0.69, liquid, 20) +
        rect(x + w * 0.73, y + 18, w * 0.2, h - 36, "#000", 14, 'opacity="0.07"') +
        rect(x + 14, y + 26, 14, h - 70, "#fff", 7, 'opacity="0.8"') +
        rect(x + w / 2 - 34, y - 38, 68, 42, "#c9b48c") +
        rect(x + w / 2 - 58, y - 132, 116, 98, "#f7f3ea", 16) +
        rect(x + w / 2 + 14, y - 132, 44, 98, "#d9d1c0", 14),
    );
  return (
    room(WIDE, { wall: "#e7ddd2", table: "#f3f0ea", edge: "#fdfcf9", horizon: 660 }) +
    line("M80 720C300 760 420 700 640 790S900 850 1010 900M900 690C1060 760 1220 720 1340 790S1500 800 1600 780", "#d6d0c6", 5) +
    group(
      bottle(920, 340, 250, 390, "#efd3c4") + bottle(1230, 450, 200, 280, "#d3ddd3"),
      'transform="translate(1175 730) scale(1.22) translate(-1175 -730)"',
    )
  );
}

function perfumeFlatlay() {
  // Seen from above: every bottle lies flat on the cloth.
  const bottle = (x, y, angle, w, h, glass, cap, round = 26) =>
    group(
      lifted(
        rect(-w / 2, -h / 2, w, h, glass, round) +
          rect(w * 0.18, -h / 2 + 12, w * 0.22, h - 24, "#000", 12, 'opacity="0.1"') +
          rect(-w / 2 + 12, -h / 2 + 18, 12, h - 46, "#fff", 6, 'opacity="0.7"') +
          rect(-22, -h / 2 - 26, 44, 30, "#b99a5f") +
          rect(-38, -h / 2 - 90, 76, 68, cap, 12),
      ),
      `transform="translate(${x} ${y}) rotate(${angle})"`,
    );
  const petal = ([x, y, angle, size, fill]) =>
    group(
      lifted(path("M0 -34C30 -30 40 8 0 36C-38 12 -30 -30 0 -34Z", fill)) + line("M0 -18Q6 4 0 24", "#fff", 3, 'opacity="0.35"'),
      `transform="translate(${x} ${y}) rotate(${angle}) scale(${size})"`,
    );
  const petals = [
    [790, 210, 30, 1.3, "#b86a70"], [860, 640, -50, 1.6, "#c9878a"], [700, 760, 80, 1, "#a9575f"], [1010, 790, 15, 1.2, "#d9a29e"],
    [1130, 130, -70, 1.5, "#c9878a"], [1290, 660, 45, 1.7, "#b86a70"], [1500, 250, -20, 1.2, "#d9a29e"], [1470, 780, 100, 1.4, "#a9575f"],
    [1150, 470, 130, 1, "#d9a29e"], [640, 420, -110, 0.8, "#d9a29e"], [1380, 110, 60, 0.9, "#a9575f"], [930, 330, -140, 0.9, "#c9878a"],
  ];
  return (
    rect(0, 0, ...WIDE, "#eadfd3") +
    path("M0 0H900L380 900H0Z", "#fff", 'opacity="0.16"') +
    petals.map(petal).join("") +
    bottle(1000, 500, -28, 180, 290, "#e6c3b4", "#4a3b33") +
    bottle(1270, 330, 22, 200, 240, "#efe6d4", "#c2a266", 90) +
    bottle(1370, 540, 68, 120, 260, "#d5ddd2", "#f4efe6")
  );
}

function fashionLinen() {
  // Folded shirts seen from above: collar, placket and buttons.
  const shirt = (x, y, angle, cloth, fold, collar) =>
    group(
      lifted(
        rect(-220, -290, 440, 580, cloth, 26) +
          path("M-220 -264Q-220 -290 -194 -290H-130L-150 290H-194Q-220 290 -220 264Z", fold) +
          path("M220 -264Q220 -290 194 -290H130L150 290H194Q220 290 220 264Z", fold) +
          line("M-146 190H146", fold, 5) +
          rect(-24, -214, 48, 504, collar) +
          line("M-24 -214V288M24 -214V288", fold, 3) +
          path("M-92 -292Q0 -236 92 -292L76 -306Q0 -270 -76 -306Z", fold) +
          path("M-92 -292L-128 -214L-34 -160L0 -226Z", collar) +
          path("M92 -292L128 -214L34 -160L0 -226Z", collar) +
          line("M-92 -292L-128 -214L-34 -160L0 -226L34 -160L128 -214L92 -292", fold, 5) +
          times(5, (i) => circle(0, -150 + i * 92, 11, "#8a7355") + circle(0, -150 + i * 92, 3, "#efe6d6")) +
          line("M52 -90H122V6Q87 26 52 6Z", fold, 5) +
          // Linen slubs.
          times(16, (i) => line(`M${-118 + ((i * 97) % 220)} ${-120 + i * 24}h${30 + ((i * 17) % 34)}`, "#fff", 3, 'opacity="0.35"')),
      ),
      `transform="translate(${x} ${y}) rotate(${angle})"`,
    );
  return (
    rect(0, 0, ...WIDE, "#b99c7c") +
    times(5, (i) => line(`M0 ${90 + i * 180}H1600`, "#a98c6c", 4)) +
    path("M0 0H880L360 900H0Z", "#fff", 'opacity="0.1"') +
    shirt(940, 500, -11, "#f3eee3", "#ddd4c2", "#faf7f0") +
    shirt(1300, 440, 7, "#cbb593", "#b59e7b", "#d8c5a6")
  );
}

function fashionStreet() {
  const window_ = (x) =>
    rect(x, -20, 250, 500, "#c5bbae") + rect(x + 24, -20, 202, 476, "#8f9ca0") + rect(x + 120, -20, 10, 476, "#c5bbae") + rect(x + 24, 220, 202, 10, "#c5bbae");
  return (
    room(WIDE, { wall: "#d9d0c4", table: "#a8a29a", edge: "#8d877f", horizon: 700 }) +
    window_(110) +
    window_(490) +
    line("M260 708L80 900M700 708L620 900M1150 708L1180 900M1520 708L1700 900", "#948e86", 4) +
    contact(1170, 848, 230, 26) +
    lifted(
      // Legs and boots.
      path("M1080 600H1160L1140 810H1090Z", "#2f3640") +
        path("M1180 600H1260L1270 815H1216Z", "#262c35") +
        path("M1088 790H1142V846H1030Q1030 816 1088 808Z", "#3a2a22") +
        path("M1216 795H1270V850H1160Q1162 822 1216 814Z", "#2f211b") +
        // Sleeves, hands and coat.
        path("M1036 66Q986 82 974 150L934 468L996 480L1056 200Z", "#a97f52") +
        path("M1304 66Q1354 82 1366 150L1406 468L1344 480L1284 200Z", "#96703f") +
        ellipse(965, 500, 24, 34, "#c99873") +
        ellipse(1375, 500, 24, 34, "#b98562") +
        path("M1122 42H1218Q1290 56 1318 76L1284 260L1346 700Q1170 738 994 700L1056 260L1022 76Q1050 56 1122 42Z", "#c19463") +
        path("M1218 42Q1290 56 1318 76L1284 260L1346 700Q1282 716 1224 718L1232 300Z", "#b08455") +
        rect(1122, -20, 96, 80, "#c99873") +
        path("M1122 30L1170 70L1218 30L1224 70L1170 300L1116 70Z", "#3d434b") +
        path("M1122 30L1064 92L1096 140L1074 162L1170 330Z", "#cda272") +
        path("M1218 30L1276 92L1244 140L1266 162L1170 330Z", "#a97f52") +
        rect(1052, 370, 236, 42, "#8f6a3f", 8) +
        rect(1146, 366, 52, 50, "#6f5130", 8) +
        path("M1160 408L1150 520L1186 524L1188 408Z", "#8f6a3f") +
        line("M1170 416L1168 716", "#8f6a3f", 5) +
        line("M1060 470L1036 540M1280 470L1304 540", "#8f6a3f", 8),
    )
  );
}

function fashionLeather() {
  return (
    room(SQUARE, { wall: "#efe6d8", table: "#cdbba3", edge: "#e2d5c1", horizon: 880 }) +
    contact(600, 980, 400, 34) +
    lifted(
      line("M440 520C420 190 780 190 760 520", "#7c4a26", 40) +
        path("M300 470H900L980 940Q984 975 940 975H260Q216 975 220 940Z", "#b87440") +
        path("M780 470H900L980 940Q984 975 940 975H830Z", "#a26234") +
        path("M300 470H900L925 620Q600 760 275 620Z", "#c6854e") +
        line("M302 615Q600 738 898 615", "#e9c49b", 5, 'stroke-dasharray="14 14"') +
        line("M262 940H938", "#e9c49b", 5, 'stroke-dasharray="14 14"') +
        rect(556, 650, 88, 76, "#d8b566", 14) +
        rect(580, 674, 40, 28, "#8a6a2c", 8) +
        circle(440, 520, 24, "#d8b566") +
        circle(760, 520, 24, "#d8b566"),
    )
  );
}

function homeLiving() {
  const cushion = (x, y, angle, fill, seam, size = 190) =>
    group(
      lifted(
        path("M-100 -100Q0 -76 100 -100Q78 0 100 100Q0 78 -100 100Q-78 0 -100 -100Z", fill) +
          line("M-72 -72Q0 -55 72 -72Q55 0 72 72Q0 55 -72 72Q-55 0 -72 -72Z", seam, 4),
      ),
      `transform="translate(${x} ${y}) rotate(${angle}) scale(${size / 200})"`,
    );
  return (
    room(WIDE, { wall: "#e8e4d8", table: "#c7a983", edge: "#d9c2a0", horizon: 710 }) +
    rect(150, 80, 330, 440, "#fbf9f2") +
    line("M315 80V520M150 300H480", "#cfc8b6", 12) +
    contact(1130, 795, 450, 30) +
    lifted(
      rect(740, 280, 750, 340, "#7f9479", 60) +
        rect(690, 450, 130, 310, "#728770", 48) +
        rect(1410, 450, 130, 310, "#62765f", 48) +
        rect(800, 570, 630, 170, "#8a9f83", 30) +
        line("M1115 576V732", "#728770", 6) +
        rect(800, 672, 630, 76, "#728770", 18) +
        rect(730, 755, 30, 46, "#6e5137") +
        rect(1470, 755, 30, 46, "#6e5137"),
    ) +
    cushion(900, 500, -9, "#efe6d2", "#cdbf9f", 220) +
    cushion(1090, 515, 6, "#c4775a", "#e0a58b") +
    cushion(1320, 500, 10, "#e3c9a0", "#c3a574", 210)
  );
}

function homeKitchen() {
  const plate = (y, fill) =>
    path(`M160 ${y}C200 ${y + 34} 270 ${y + 42} 290 ${y + 44}H510C530 ${y + 42} 600 ${y + 34} 640 ${y}Z`, fill) +
    ellipse(400, y, 240, 22, "#fbf7ef") +
    ellipse(400, y + 3, 170, 13, fill);
  const bowl = (cx, y, r, fill, shade) =>
    path(`M${cx - r} ${y}H${cx + r}C${cx + r} ${y + r * 0.62} ${cx + r * 0.5} ${y + r * 0.78} ${cx + r * 0.36} ${y + r * 0.8}H${cx - r * 0.36}C${cx - r * 0.5} ${y + r * 0.78} ${cx - r} ${y + r * 0.62} ${cx - r} ${y}Z`, fill) +
    ellipse(cx, y, r, r * 0.17, "#f7f0e4") +
    ellipse(cx, y + 4, r - 16, r * 0.12, shade);
  return (
    room(SQUARE, { wall: "#dfe0d2", table: "#b68d63", edge: "#d0ad85", horizon: 850 }) +
    line("M0 970H1200M0 1090H1200", "#a57d55", 5) +
    // A plate standing against the wall.
    lifted(circle(330, 620, 235, "#f1e9da") + circle(330, 620, 165, "#e4d9c4")) +
    contact(400, 970, 260, 26) +
    lifted(plate(930, "#d9cfbc") + plate(886, "#8fa08a") + plate(842, "#e7dcc8") + plate(798, "#c4775a") + plate(754, "#efe7d8")) +
    contact(850, 1050, 250, 30) +
    lifted(bowl(850, 890, 230, "#e9dfcc", "#cbbd9f") + bowl(850, 790, 190, "#7f9479", "#647860") + bowl(850, 705, 150, "#c4775a", "#a35d43"))
  );
}

function homeLamp() {
  return (
    room(SQUARE, { wall: "#d8d6c6", table: "#a98763", edge: "#c6a780", horizon: 930 }) +
    path("M300 360L150 930H720L520 360Z", "#ffe9ae", 'opacity="0.28"') +
    contact(420, 1065, 170, 24) +
    lifted(
      ellipse(420, 1055, 150, 30, "#9c7a34") +
        ellipse(420, 1044, 150, 28, "#d0ab54") +
        rect(409, 330, 22, 715, "#c59f49") +
        rect(409, 330, 7, 715, "#ecd28b") +
        path("M322 170H498L590 385H230Z", "#d3ae58") +
        path("M440 170H498L590 385H490Z", "#ab8737") +
        path("M346 180H380L310 375H265Z", "#f0d991", 'opacity="0.8"') +
        ellipse(410, 385, 180, 26, "#fff1bd") +
        circle(420, 165, 18, "#c59f49"),
    ) +
    contact(880, 1050, 260, 28) +
    lifted(
      path("M690 560Q690 500 760 500H1010Q1070 500 1070 570V900H690Z", "#b7694d") +
        rect(640, 720, 120, 250, "#a95d43", 46) +
        rect(1020, 720, 120, 250, "#8f4c37", 46) +
        rect(730, 810, 320, 110, "#c4775a", 30) +
        rect(730, 890, 320, 80, "#a95d43", 14) +
        path("M690 970H720L704 1050H684ZM1080 970H1110L1116 1050H1096Z", "#5c4330") +
        path("M790 660Q880 682 970 660Q950 740 970 815Q880 795 790 815Q810 740 790 660Z", "#efe6d2"),
    )
  );
}

function techDesk() {
  const cup = (x, fill, inner) =>
    rect(x, 500, 150, 230, fill, 70) + rect(x + (inner ? 120 : -20), 530, 50, 170, "#1e252c", 22);
  return (
    room(WIDE, { wall: "#c9d3da", table: "#8f7560", edge: "#ab917b", horizon: 640 }) +
    contact(1110, 786, 270, 24) +
    group(
    lifted(
      line("M1010 560C1000 130 1400 130 1390 560", "#2c353e", 58) +
        line("M1045 420C1070 180 1330 180 1355 420", "#4a5661", 14) +
        cup(935, "#39444f", true) +
        cup(1315, "#2c353e", false) +
        rect(958, 535, 16, 150, "#fff", 8, 'opacity="0.25"') +
        circle(1390, 615, 26, "#2a9d8f"),
    ),
    'transform="translate(1080 782) scale(1.2) translate(-1190 -730)"',
    ) +
    contact(1520, 790, 70, 14) +
    lifted(line("M1545 690Q1592 700 1545 752", "#e8e4dc", 18) + rect(1450, 660, 110, 134, "#e8e4dc", 16) + ellipse(1505, 664, 55, 9, "#6b5140"))
  );
}

function techPhone() {
  return (
    room(SQUARE, { wall: "#cdd6de", table: "#e4e7ea", edge: "#f7f8f9", horizon: 900 }) +
    contact(420, 1010, 200, 24) +
    contact(790, 1045, 230, 28) +
    // Back of the phone with its cameras.
    lifted(
      rect(250, 260, 350, 740, "#5f7488", 62) +
        rect(276, 288, 170, 190, "#4b5e70", 40) +
        circle(332, 345, 40, "#1c242c") + circle(332, 345, 18, "#3b5a75") +
        circle(332, 432, 40, "#1c242c") + circle(332, 432, 18, "#3b5a75") +
        circle(408, 388, 16, "#f3e6b8"),
    ) +
    // Front of the phone.
    lifted(
      rect(578, 236, 14, 90, "#2b323a", 6) +
        rect(590, 180, 390, 860, "#1f262d", 70) +
        rect(606, 196, 358, 828, "#e9ddd0", 56) +
        `<clipPath id="screen">${rect(606, 196, 358, 828, "#000", 56)}</clipPath>` +
        group(
          circle(880, 430, 110, "#e39a72") +
            path("M606 760Q730 560 850 690T964 650V1030H606Z", "#2a9d8f") +
            path("M606 870Q760 740 964 860V1030H606Z", "#1f5f70"),
          'clip-path="url(#screen)"',
        ) +
        rect(725, 218, 120, 36, "#1f262d", 18) +
        rect(720, 990, 130, 10, "#fff", 5),
    )
  );
}

function techSpeaker() {
  return (
    room(SQUARE, { wall: "#c6ced2", table: "#b9c2c6", edge: "#c6ced2", horizon: 1200 }) +
    lifted(rect(60, 930, 1080, 46, "#8f7560", 6) + rect(60, 930, 1080, 12, "#ab917b", 4)) +
    contact(600, 932, 250, 20) +
    lifted(
      path("M370 330V860C370 940 830 940 830 860V330Z", "#3f4c57") +
        path("M700 330V912C780 902 830 884 830 860V330Z", "#333e47") +
        // Woven fabric.
        times(25, (row) =>
          times(21, (col) => circle(390 + col * 21 + (row % 2) * 10, 380 + row * 19, 4.5, col > 15 ? "#4a5660" : "#66757f")),
        ) +
        path("M370 850C380 930 820 930 830 850V870C820 960 380 960 370 870Z", "#262f36") +
        rect(420, 360, 20, 480, "#fff", 10, 'opacity="0.14"') +
        ellipse(600, 330, 230, 62, "#56646f") +
        ellipse(600, 326, 190, 46, "#2e3840") +
        line("M520 326h36M538 308v36M644 326h36", "#d5dde1", 8) +
        circle(600, 326, 12, "#2a9d8f") +
        rect(540, 884, 120, 10, "#2a9d8f", 5),
    )
  );
}

function techCircuit() {
  const copper = "#d9b366";
  const chip = (x, y, w, h) =>
    times(Math.floor(w / 34), (i) => rect(x + 14 + i * 34, y - 18, 14, h + 36, "#cfd5d8", 3)) +
    times(Math.floor(h / 34), (i) => rect(x - 18, y + 14 + i * 34, w + 36, 14, "#cfd5d8", 3)) +
    lifted(rect(x, y, w, h, "#20272d", 10)) +
    rect(x + 16, y + 16, w - 32, h - 32, "#2b343c", 6) +
    circle(x + 38, y + 38, 9, "#59666f");
  const part = (x, y, fill, vertical) =>
    group(rect(-34, -15, 68, 30, "#cfd5d8", 4) + rect(-20, -16, 40, 32, fill, 3), `transform="translate(${x} ${y}) rotate(${vertical ? 90 : 0})"`);
  const can = (x, y, r) => lifted(circle(x, y, r, "#aeb8be") + circle(x, y, r - 9, "#d9dfe2")) + path(`M${x} ${y - r + 9}A${r - 9} ${r - 9} 0 0 1 ${x} ${y + r - 9}Z`, "#394650");
  const traces = [
    "M1130 390H1040L980 330H830", "M1130 424H1010L950 484H800", "M1130 458H1060L960 558V640H850", "M1180 340V260L1120 200H930",
    "M1214 340V220L1284 150H1420", "M1248 340V280L1308 220H1460", "M1340 410H1400L1450 460V580", "M1340 444H1380L1420 484V700H1300",
    "M1220 560V640L1160 700H980", "M1254 560V720L1200 774H900", "M1288 560V610L1340 662", "M780 190H900L960 250H1060",
  ];
  return (
    rect(0, 0, ...WIDE, "#27323a") +
    path("M0 0H760L250 900H0Z", "#fff", 'opacity="0.05"') +
    lifted(rect(700, 80, 830, 750, "#1f6b5c", 34)) +
    traces.map((d) => line(d, "#4f9c84", 10)).join("") +
    traces.map((d) => { const [, x, y] = /M(\d+) (\d+)/.exec(d); return d.startsWith("M1130") || d.startsWith("M1180") || d.startsWith("M1214") || d.startsWith("M1248") || d.startsWith("M1340") || d.startsWith("M1220") || d.startsWith("M1254") || d.startsWith("M1288") ? "" : circle(Number(x), Number(y), 13, copper) + circle(Number(x), Number(y), 5, "#27323a"); }).join("") +
    [[830, 330], [800, 484], [850, 640], [930, 200], [1420, 150], [1460, 220], [1450, 580], [1300, 700], [980, 700], [900, 774], [1340, 662], [1060, 250]]
      .map(([x, y]) => circle(x, y, 14, copper) + circle(x, y, 5, "#27323a"))
      .join("") +
    [[738, 118], [1492, 118], [738, 792], [1492, 792]].map(([x, y]) => circle(x, y, 24, copper) + circle(x, y, 12, "#27323a")).join("") +
    chip(1130, 340, 210, 220) +
    chip(820, 660, 110, 76) +
    can(820, 250, 48) +
    can(1400, 340, 40) +
    can(890, 560, 34) +
    part(1080, 640, "#8a5a3c", false) +
    part(1080, 590, "#394650", false) +
    part(1080, 690, "#8a5a3c", false) +
    part(1010, 160, "#394650", true) +
    part(1070, 160, "#8a5a3c", true) +
    lifted(rect(1080, 790, 320, 70, "#20272d", 6)) +
    times(9, (i) => rect(1098 + i * 32, 808, 16, 52, copper, 3))
  );
}

function neutralBoxes() {
  // Front face lit, right side in shade, top the lightest.
  const box = (x, y, w, h, d) =>
    lifted(
      path(`M${x} ${y}L${x + d} ${y - d * 0.55}H${x + w + d}L${x + w} ${y}Z`, "#d9bd93") +
        path(`M${x + w} ${y}L${x + w + d} ${y - d * 0.55}V${y + h - d * 0.55}L${x + w} ${y + h}Z`, "#a98a62") +
        rect(x, y, w, h, "#c6a678") +
        path(`M${x + w * 0.4} ${y}l${d} ${-d * 0.55}h${w * 0.2}l${-d} ${d * 0.55}Z`, "#b59568") +
        rect(x + w * 0.4, y, w * 0.2, h * 0.28, "#b59568"),
    );
  return (
    room(WIDE, { wall: "#e9e4da", table: "#cfc8bb", edge: "#e3ddd2", horizon: 650 }) +
    contact(1100, 790, 320, 30) +
    box(850, 510, 400, 280, 120) +
    box(920, 290, 260, 175, 90) +
    contact(1400, 820, 130, 22) +
    box(1310, 670, 170, 150, 70)
  );
}

// Delete an id from this list once its final photo is in public/assets.
const ILLUSTRATIONS = {
  "perfume-light-01": [WIDE, perfumeLight],
  "perfume-flatlay-03": [WIDE, perfumeFlatlay],
  "fashion-linen-01": [WIDE, fashionLinen],
  "fashion-street-03": [WIDE, fashionStreet],
  "fashion-leather-04": [SQUARE, fashionLeather],
  "home-living-01": [WIDE, homeLiving],
  "home-kitchen-02": [SQUARE, homeKitchen],
  "home-lamp-03": [SQUARE, homeLamp],
  "tech-desk-01": [WIDE, techDesk],
  "tech-phone-02": [SQUARE, techPhone],
  "tech-circuit-03": [WIDE, techCircuit],
  "tech-speaker-04": [SQUARE, techSpeaker],
  "neutral-texture-01": [WIDE, neutralBoxes],
};

const outputDir = join(import.meta.dirname, "..", "public", "assets");
await mkdir(outputDir, { recursive: true });

for (const [id, [size, draw]] of Object.entries(ILLUSTRATIONS)) {
  await sharp(Buffer.from(svg(size, draw())))
    .webp({ quality: 84 })
    .toFile(join(outputDir, `${id}.webp`));
  console.log(`${id}.webp ${size.join("x")}`);
}
