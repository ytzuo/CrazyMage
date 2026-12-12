import { ARENA_MAP_SPECS, type ArenaMapId } from '../game/arena/maps.ts';

// All scenery is drawn once per map selection. The middle stays open for the mage.
const pine = 'M0 0L-15 35L-8 32L-23 59L-14 56L-31 87L-5 80V96H5V80L31 87L14 56L23 59L8 32L15 35Z';

function grove(x: number, y: number, sizes: number[]): string {
  return sizes.map((size, i) =>
    `<path transform="translate(${x + i * 36} ${y - 93 * size}) scale(${size})" d="${pine}"/>`
  ).join('');
}

const skylines: Record<ArenaMapId, string> = {
  sanctum: `<g fill="#102b27">
    <path d="M0 270H58V290H49V557H94V380H150V405H141V680H0ZM1242 695V473H1228V456H1295V473H1283V555H1358V313H1348V292H1428V315H1416V600H1440V695Z"/>
    <path d="M1252 473Q1250 306 1382 302V338Q1294 339 1273 473Z"/>
    <path fill="#598771" opacity=".55" d="M0 270H58V275H0ZM94 380H150V385H94ZM1228 456H1295V460H1228ZM1348 292H1428V297H1348Z"/>
    <path fill="#66bf9c" d="M1262 372L1274 397L1262 429L1250 397Z"/>
    <path fill="#bce8be" d="M1262 372V398L1250 397Z"/>
    <path d="M511 676L610 625L730 647L874 616L896 707H511ZM1067 717L1083 636L1130 617L1220 632L1290 597L1440 630V718Z"/>
    ${grove(550,659,[.7,1,1.45,1.1,.6,1.2,1.8,1.24,1,.55])}
    ${grove(1100,663,[.8,1.2,1.65,1.22,1,1.94,1.3,2.32,1.76,2.7,2.4])}
  </g>
  <g fill="#0a1d1b">${grove(0,734,[3.8,2.5,3.1,1.75,2,1.25,1.4])}${grove(1300,760,[1.5,2.3,1.8,3.27,4.16])}</g>`,
  foundry: `<path fill="#441e19" d="M0 501L160 404L295 562L459 489L554 600L740 438L849 574L1003 520L1140 588L1294 451L1440 449V723H0Z"/>
    <path fill="#b54828" d="M683 500L735 436L750 442L801 510L748 463L767 510L728 469L710 500L723 465Z"/>
    <g fill="#251616">
      <path d="M0 305H47L57 545L110 516V413H148V502L243 478V727H0ZM1102 672V588L1207 560L1212 406H1248L1255 513L1304 484L1311 268H1364L1376 459L1440 418V713Z"/>
      <path d="M1199 392H1260V413H1199ZM1298 248H1379V275H1298ZM1298 309H1379V321H1298Z"/>
      <path fill="#ee8243" d="M1200 395H1259V400H1200ZM1300 251H1377V257H1300ZM1304 313H1373V317H1304ZM0 310H46V318H0ZM110 416H148V421H110Z"/>
      <path fill="#8e3f23" opacity=".48" d="M1312 248L1302 212L1327 172L1310 130L1351 78L1339 133L1363 174L1332 218L1356 248ZM1211 390L1191 352L1212 320L1206 283L1244 327L1226 354L1246 390Z"/>
      <path stroke="#ffc577" stroke-width="3" d="M1317 221l-4 -8M1355 197l4 -7M1338 156l-2 -6M1209 373l-4 -7M1232 349l4 -5"/>
      <path stroke="#bd4f27" stroke-width="8" stroke-dasharray="9 15" d="M1272 546H1404M45 581H168"/>
      <path fill="#e97636" d="M1268 608L1440 537V561L1320 601L1382 620L1240 674L1332 619ZM0 596L133 633L52 630L0 615Z"/>
    </g>`,
  observatory: `<path fill="#58749a" opacity=".55" d="M582 550L710 380L806 514L720 453L728 488L695 446ZM1140 545L1286 347L1440 539L1286 419L1255 456L1261 415Z"/>
    <g fill="#101e36">
      <path d="M0 385H44V312H48V385H55Q118 390 125 461V594H180V656H0ZM1186 649V583H1235V486H1259V451Q1268 384 1335 378V329H1340V378Q1401 383 1412 451V563H1440V731Z"/>
      <path fill="none" stroke="#6896b8" stroke-width="3" d="M1259 452Q1268 384 1337 378Q1401 383 1412 451ZM1316 450Q1316 396 1337 378Q1360 399 1360 450M0 390Q109 360 125 460"/>
      <path stroke="#84c4e8" stroke-width="22" d="M1245 480H1426M0 483H139" stroke-dasharray="5 21" opacity=".58"/>
    </g>
    <g fill="none" stroke="#8bb4df" opacity=".45">
      <path d="M60 207L175 120L243 145L360 50M1074 53L1166 125L1266 85L1367 194L1338 241"/>
      <path d="M778 0Q1140 27 1440 340M944 0Q1244 76 1440 280" opacity=".38"/>
    </g>`,
};

// Deterministic flecks keep their positions when revisiting an arena.
const flecks = Array.from({length: 76}, (_, i) => {
  const x = (i * 379 + 53) % 1440;
  const y = (i * i * 17 + i * 89 + 64) % 660;
  return i % 9 === 0
    ? `<path d="M${x} ${y}l1.5 5 4 1.5-4 1.5-1.5 5-1.5-5-4-1.5 4-1.5Z"/>`
    : `<circle cx="${x}" cy="${y}" r="${i % 3 * .5 + .6}"/>`;
}).join('');

export function launchLandscape(map: ArenaMapId): string {
  const { accentHex, bgHex } = ARENA_MAP_SPECS[map];
  return `<svg viewBox="0 0 1440 900" preserveAspectRatio="none" data-landscape="${map}" aria-hidden="true">
    <g fill="${accentHex}" opacity=".48">${flecks}</g>
    <path fill="${bgHex}" opacity=".48" d="M0 345L97 425L252 329L482 498L594 411L625 460L710 380L835 514L928 443L1086 552L1179 469L1286 347L1440 469V900H0Z"/>
    <path fill="${bgHex}" opacity=".65" d="M0 536L173 427L293 570L528 468L683 556L799 508L940 627L1128 524L1224 565L1440 462V900H0Z"/>
    ${skylines[map]}
    <path fill="${bgHex}" d="M0 609L116 674L185 654L301 716L430 693L635 630L778 671L989 696L1190 659L1314 683L1440 596V900H0Z"/>
    <path fill="#030909" opacity=".48" d="M0 626L76 685L102 684L135 726L234 742L314 811L560 897L755 871L886 894L1070 836L1230 798L1281 731L1342 716L1376 662L1440 615V900H0Z"/>
    <path fill="none" stroke="${accentHex}" stroke-width="1.4" opacity=".13"
      d="M0 750H1440M0 803H1440M0 884H1440M94 750L0 803M282 750L62 900M474 750L338 900M648 750L606 900M824 750L876 900M996 750L1140 900M1177 750L1410 900M1356 750L1440 797"/>
  </svg>`;
}
