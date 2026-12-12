import { ARENA_MAP_SPECS, type ArenaMapId } from '../game/arena/maps.ts';

// Coordinates are shared between the lightning endpoints and the conductor tips.
function conductor(x: number, y: number, scale: number) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path fill="#18152e" d="M0 0L14 66L45 49L25 104L38 246L72 271V470H-72V271L-38 246L-25 104L-45 49L-14 66Z"/>
    <path fill="#494473" d="M0 0L-14 66L-45 49L-25 104L-38 246L-16 226L-11 96L-28 67L-5 81Z"/>
    <path fill="#a997fc" d="M-31 111H31V118H-31ZM-32 128H32V131H-32ZM0 149L9 180L0 211L-9 180Z"/>
    <path fill="#c3f4ff" d="M0 -6L7 27L0 46L-7 27ZM0 149L-9 180H0Z"/>
    <circle cy="14" r="47" fill="url(#sky-halo)" opacity=".48"/>
  </g>`;
}

const skylines: Record<ArenaMapId, string> = {
  temple: `<g fill="#0a2536" stroke="#396770" stroke-width="3">
    <path d="M490 730L530 310L586 294L548 730ZM642 692V432L688 407V691ZM1360 699L1287 265L1363 289L1440 706ZM1194 694L1213 490L1260 480L1240 700Z"/>
    <path d="M475 760L558 588L746 634L1034 711L1167 618L1270 644L1440 543V835Z"/></g>
    ${Array.from({length:14},(_,i)=>`<circle class="sea-bubble" cx="${520+i*67}" cy="${600-i%4*83}" r="${3+i%6}" fill="none" stroke="#98fff3" stroke-width="2" style="animation-delay:-${i*1.39}s"/>`).join('')}`,
  sanctum: `${conductor(710,323,.74)}${conductor(1310,239,1.1)}${conductor(1168,432,.52)}
    <path fill="#121128" d="M0 485L185 536L346 705H0ZM408 702L583 561L685 598L811 574L921 723ZM1090 700L1166 599L1218 620L1440 487V725Z"/>
    <path fill="#625695" d="M583 561L685 598L811 574L718 609L627 589L641 608ZM1218 620L1440 487L1365 559L1377 540Z"/>`,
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

// Keep each particle in its own local coordinates so CSS never replaces its placement.
function embers(): string {
  return Array.from({ length: 16 }, (_, i) => {
    const x = [1338, 1228, 739, 1320][i % 4] + (i * 17 % 41) - 20;
    const y = [250, 394, 450, 615][i % 4];
    return `<g transform="translate(${x} ${y})"><g class="sky-light" style="animation-duration:${2.6 + i % 5 * .63}s;animation-delay:-${i * 1.37}s">
      <circle r="${6 + i % 5}" fill="url(#sky-halo)"/>
      <ellipse rx="${1 + i % 3 * .55}" ry="4" fill="#ffda80"/>
    </g></g>`;
  }).join('');
}

function strike(x: number, y: number, side: number, delay: number) {
  const bolt = 'M0 0L54 -76L30 -69L85 -147L56 -139L124 -236M68 -142L115 -159L135 -198M43 -62L27 -95L-5 -108';
  return `<g transform="translate(${x} ${y}) scale(${side} 1)">
    <g class="sky-strike" style="animation-delay:-${delay}s">
      <ellipse cy="-131" rx="158" ry="180" fill="url(#sky-halo)" opacity=".42"/>
      <path d="${bolt}" stroke="#8763ff" opacity=".46" stroke-width="10" fill="none"/>
      <path d="${bolt}" stroke="#ddf4ff" stroke-width="2.6" fill="none"/>
    </g>
  </g>`;
}

const atmosphere: Record<ArenaMapId, string> = {
  temple: `<path fill="#93fbea" opacity=".09" d="M700 0H800L600 730H300ZM870 0H910L834 694H633ZM1120 0H1320L1440 690H1000Z"/>
    <g transform="translate(1090 360) rotate(-18) scale(1 .76)" fill="none">
      <g class="sea-ring">
        <circle r="285" stroke="#082737" stroke-width="42" stroke-dasharray="242 22 320 74 468 45 341 90"/>
        <circle r="299" stroke="#77c6b7" stroke-width="3" stroke-dasharray="200 84 338 130" opacity=".48"/>
        <circle r="281" stroke="#9ce8ce" stroke-width="12" stroke-dasharray="3 57" opacity=".27"/>
      </g>
    </g>
    <g class="sea-shoal" fill="#83dbce" opacity=".5">
      ${Array.from({length:12},(_,i)=>`<path transform="translate(${i*29} ${i*41%89}) scale(${.6+i%3*.22})" d="M-13 0Q-2 -10 9 -1L16 -6V6L9 1Q-2 10 -13 0Z"/>`).join('')}
    </g>
    <g class="sea-whale"><path fill="#071e30" d="M0 234Q35 158 194 193Q390 250 480 202Q516 157 584 170L538 211Q575 218 606 266Q531 263 484 231Q357 294 236 297L320 369Q240 360 175 301Q27 296 0 234Z"/><path fill="#377083" d="M17 246Q108 297 200 276Q94 314 17 246Z"/><circle cx="60" cy="240" r="3" fill="#a0ebdf"/></g>`,
  sanctum: `<g class="sky-mist" fill="#8375ca">
      <path d="M-150 0H1600V75L1350 107L1409 82L1165 115L1004 60L845 95L666 75L453 162L508 129L-150 190Z"/>
      <path d="M396 196L637 108L713 112L902 63L736 137L581 154ZM1014 131L1120 101L1213 140L1542 78L1242 169Z"/>
    </g>
    ${strike(710,323,1,0)}${strike(1310,239,-1,4.1)}`,
  foundry: [[1338,248,1],[1229,392,.7],[738,444,.52]].map(([x,y,size], i) =>
    `<g transform="translate(${x} ${y}) scale(${size})">
      <g class="sky-flame" style="animation-delay:-${i * .49}s">
        <ellipse cy="-36" rx="100" ry="134" fill="url(#sky-halo)"/>
        <path fill="#f76e29" d="M-28 0Q-44-33-16-78Q-15-49-7-48Q17-84 4-146Q44-100 20-57L34-68Q20-34 32 0Z"/>
        <path fill="#ffcd62" d="M-16 0Q-24-26-6-47L-6-28Q14-48 9-84Q27-59 14 0Z"/>
      </g>
    </g>`).join(''),
  observatory: `<g transform="translate(1030 320)" fill="none" stroke="#a2d8ff">
      <g class="sky-orbit">
        <circle r="250" opacity=".22" stroke-dasharray="94 12 2 12"/>
        <circle r="237" opacity=".32" stroke-dasharray="1 14" stroke-width="5"/>
        <circle cx="250" r="19" fill="url(#sky-halo)" stroke="none"/>
        <circle cx="250" r="4" fill="#efffff"/>
        <path d="M-250-10L-245 0L-250 10L-255 0Z" fill="#9fdfff"/>
      </g>
    </g>
    ${[1340,945].map((x,i) => `<g transform="translate(${x} ${65 + i * 72}) rotate(149)">
      <g class="sky-meteor" style="animation-delay:-${i * 4.3}s">
        <path fill="url(#sky-tail)" d="M-180 0L0-1.8V1.8Z"/>
        <circle r="13" fill="url(#sky-halo)"/><circle r="2.4" fill="#fff"/>
      </g>
    </g>`).join('')}`,
};

export function launchLandscape(map: ArenaMapId): string {
  const { accentHex, bgHex } = ARENA_MAP_SPECS[map];
  return `<svg viewBox="0 0 1440 900" preserveAspectRatio="none" data-landscape="${map}" aria-hidden="true">
    <defs>
      <radialGradient id="sky-halo"><stop stop-color="${accentHex}" stop-opacity=".85"/><stop offset="1" stop-color="${accentHex}" stop-opacity="0"/></radialGradient>
      <linearGradient id="sky-tail"><stop stop-color="#87cfff" stop-opacity="0"/><stop offset="1" stop-color="#edffff"/></linearGradient>
    </defs>
    <g class="sky-stars" fill="${accentHex}" opacity=".48">${flecks}</g>
    ${atmosphere[map]}
    <path fill="${bgHex}" opacity=".48" d="M0 345L97 425L252 329L482 498L594 411L625 460L710 380L835 514L928 443L1086 552L1179 469L1286 347L1440 469V900H0Z"/>
    <path fill="${bgHex}" opacity=".65" d="M0 536L173 427L293 570L528 468L683 556L799 508L940 627L1128 524L1224 565L1440 462V900H0Z"/>
    ${skylines[map]}
    ${map === 'foundry' ? embers() : ''}
    <path fill="${bgHex}" d="M0 609L116 674L185 654L301 716L430 693L635 630L778 671L989 696L1190 659L1314 683L1440 596V900H0Z"/>
    <path fill="#030909" opacity=".48" d="M0 626L76 685L102 684L135 726L234 742L314 811L560 897L755 871L886 894L1070 836L1230 798L1281 731L1342 716L1376 662L1440 615V900H0Z"/>
    <path fill="none" stroke="${accentHex}" stroke-width="1.4" opacity=".13"
      d="M0 750H1440M0 803H1440M0 884H1440M94 750L0 803M282 750L62 900M474 750L338 900M648 750L606 900M824 750L876 900M996 750L1140 900M1177 750L1410 900M1356 750L1440 797"/>
  </svg>`;
}
