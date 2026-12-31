// Six cuts from docs/HISTORY.md, section 3. Each caption is verbatim.
// All coordinates belong to a 1280 by 720 sheet. The black is the key plate.
import type { Opening } from '../src/startup';

const red = '#cc3020';
const ink = '#171f23';
const paper = '#efe1bb';
const gold = '#e6a43e';
const blue = '#487778';

function repeat(count: number, draw: (i: number) => string): string {
  return Array.from({ length: count }, (_, i) => draw(i)).join('');
}

const scenes = [
  {
    date: 'May 2027', title: ['Mumbai'],
    caption: ['The cooks vote to strike.', 'The cooks offer to cook all 1,200', 'plates and give the rest to the people', 'outside and their families.'],
    art: `<path fill="${red}" d="M425 720L868 0H1280V720Z"/>
    <circle cx="971" cy="292" r="256" fill="${gold}"/>
    <path fill="url(#tone)" d="M420 720L956 0H1016L550 720Z"/>
    <g transform="rotate(-13 980 540)">
      ${repeat(9, i => `<g transform="translate(0 ${(8-i)*31})">
        <path fill="${ink}" d="M626 465H1370L1270 540H754Z"/>
        <ellipse cx="998" cy="465" rx="372" ry="68" fill="${paper}"/>
        <ellipse cx="998" cy="465" rx="290" ry="47" fill="${ink}"/>
      </g>`)}
      <ellipse cx="998" cy="465" rx="266" ry="38" fill="${red}"/>
      <ellipse cx="998" cy="460" rx="204" ry="22" fill="url(#tone)"/>
    </g>
    <g transform="rotate(22 918 264)">
      <path fill="${ink}" d="M898 274L862 -130H946L932 278Z"/>
      <path fill="${paper}" d="M899 197L875 -120H891L909 197Z"/>
      <path fill="${ink}" d="M716 244Q727 414 895 410Q1070 409 1079 244Z"/>
      <ellipse cx="898" cy="244" rx="182" ry="46" fill="${paper}"/>
      <ellipse cx="898" cy="248" rx="146" ry="29" fill="${red}"/>
      <path fill="${paper}" d="M829 375Q760 330 754 285L778 295Z"/>
    </g>
    ${repeat(21, i => `<ellipse cx="${1014+Math.sin(i*3)*30+i*4}" cy="${301+i*6}" rx="4" ry="9" fill="${paper}" transform="rotate(${i*53} ${1014+Math.sin(i*3)*30+i*4} ${301+i*6})"/>`)}`,
  },
  {
    date: 'Winter 2027', title: ['Chattogram'],
    caption: ['Rice is waiting at the port', 'for a letter of credit that will', 'not come, and the dockers', 'unload it anyway.'],
    art: `<path fill="${blue}" d="M510 720L963 0H1280V720Z"/>
    <circle cx="1074" cy="302" r="253" fill="${paper}"/>
    <path fill="url(#tone)" d="M564 720L977 0H1052L668 720Z"/>
    <path fill="${ink}" d="M560 720L739 338H779L703 720ZM740 339L774 334L936 720H810ZM617 593L665 527H821L842 593Z"/>
    <g transform="translate(36 0) rotate(-28 703 303)">
      <path fill="${red}" d="M488 213H1320V279H488Z"/>
      ${repeat(14,i=>`<path fill="${ink}" d="M${490+i*59} 218h54l-27 49z"/>`)}
      <path fill="${ink}" d="M482 278H1328V294H482ZM492 205H654V365H492Z"/>
      <path fill="${paper}" d="M542 218H642V262H542Z"/>
    </g>
    <path stroke="${ink}" stroke-width="5" fill="none" d="M1096 93V285L957 412M1110 82V285L1258 412"/>
    <path fill="${red}" d="M1076 240H1130V293L1103 319L1076 293Z"/>
    <g transform="rotate(6 1103 417)">
      ${repeat(4,i=>`<g transform="translate(${i%2*15} ${i*32})">${repeat(3,j=>`<rect x="${963+j*93}" y="367" width="90" height="42" rx="16" fill="${gold}" stroke="${ink}" stroke-width="5"/>`)}</g>`)}
      <path fill="${ink}" d="M941 505H1274V534H941Z"/>
    </g>
    <path fill="${red}" d="M467 720L1320 529V720Z"/>
    ${repeat(7,i=>`<path stroke="${ink}" stroke-width="6" d="M674 ${703+i*24}l720 -156"/>`)}`,
  },
  {
    date: 'December 2028', title: ['Ningbo'],
    caption: ['The machinists ask why pumps', 'stand in the yard while ports run dry.', 'The shipyard branches vote to load', 'the pumps themselves.'],
    art: `<circle cx="966" cy="359" r="330" fill="${red}"/>
    <path fill="url(#tone)" d="M536 395L1295 -94V59Z"/>
    <g transform="rotate(-9 925 350)">
      <path fill="${ink}" d="M917 408V66H932V408ZM842 165H1006V175H842ZM880 193H981V203H880Z"/>
      <path fill="${paper}" stroke="${ink}" stroke-width="3" d="M927 69L1092 45L1060 83L1092 99L927 122Z"/>
      <path fill="${ink}" d="M719 375L786 231H1091L1110 295H1214V410Z"/>
      <path fill="${paper}" d="M801 246H1078L1083 305H774Z"/>
      ${repeat(8,i=>`<path fill="${ink}" d="M${807+i*34} 254h22v27h-22z"/>`)}
      <path fill="${ink}" d="M624 313L984 298L1364 432L1214 718L807 661Z"/>
      <path fill="${blue}" d="M637 331L980 311L868 652L814 646Z"/>
      <path fill="url(#tone)" d="M656 355L967 326L861 644H830Z"/>
      <path fill="${paper}" d="M637 330L983 307L1332 429L985 327L652 351Z"/>
      <circle fill="${ink}" cx="734" cy="399" r="35"/><circle fill="${gold}" cx="734" cy="399" r="17"/>
      <path fill="${red}" d="M995 356L1204 430L987 387Z"/>
    </g>
    ${repeat(6,i=>`<path fill="${i%2?ink:blue}" d="M${445+i*39} 720L737 ${541+i*38}l200 34 370 -99V720Z"/>`)}`,
  },
  {
    date: '2029', title: ['The switch'],
    caption: ['Power and water crews in Ohio,', 'Virginia and Ireland put a condition', 'on supply: a hall runs if its work is', 'listed in public.'],
    art: `<path fill="${ink}" d="M412 720L908 0H1280V720Z"/>
    <circle cx="955" cy="370" r="301" fill="${gold}"/>
    <circle cx="955" cy="370" r="301" fill="url(#tone)"/>
    <path fill="${paper}" d="M876 203L1145 -21H985L756 235H876L704 475L1025 203Z"/>
    ${repeat(3,i=>`<g transform="translate(${622+i*253} 723) scale(${0.28+i*0.42})" stroke="${i===2?red:ink}" fill="none">
      <path stroke-width="23" d="M-129 50L-23 -533H23L129 50M-173 -451H173M-146 -529H146M-192 -373H192"/>
      <path stroke-width="9" d="M-123 0L77 -185L-62 -328L44 -443L-23 -533M123 0L-77 -185L62 -328L-44 -443L23 -533M-192 -373L0 -450L192 -373M-173 -451L0 -527L173 -451"/>
      ${repeat(3,j=>`<path stroke-width="14" d="M${-137-21*j} ${-529+j*78}v41m${274+j*42} -41v41"/>`)}
    </g>`)}
    ${repeat(3,i=>`<path fill="none" stroke="${paper}" stroke-width="3" d="M${976-i*24} ${176+i*87}Q874 ${469+i*93} 728 ${402+i*61} M${976-i*24} ${176+i*87}L1330 ${-100+i*56}"/>`)}`,
  },
  {
    date: 'January 2030', title: ['Toledo'],
    caption: ['For nine days the army has to feed', 'the city, and its quartermasters call', 'the dispatchers back.', 'The last generals willing to fight', 'have to ask it for trains.'],
    art: `<path fill="${red}" d="M489 720L882 0H1280V720Z"/>
    <g transform="rotate(-13 912 330)">
      <circle cx="937" cy="262" r="228" fill="${ink}"/>
      <path fill="${ink}" d="M709 257H1165V548H709Z"/>
      <path fill="${blue}" d="M740 215L1122 196L1138 314H729Z"/>
      <path fill="${paper}" d="M750 224L909 216L740 295ZM960 214L1110 207L1003 249Z"/>
      <path stroke="${ink}" stroke-width="16" d="M935 205V312"/>
      <path fill="${gold}" d="M709 353H1165V380H709ZM709 399H1165V411H709Z"/>
      <circle cx="937" cy="129" r="59" fill="${paper}"/><circle cx="937" cy="129" r="47" fill="${gold}"/>
      ${repeat(2,i=>`<circle cx="${778+i*312}" cy="454" r="25" fill="${paper}"/>`)}
      <path stroke="${paper}" stroke-width="5" d="M769 519H1100"/>
      <path fill="${ink}" d="M717 523L314 840H478L777 523ZM1087 523L1182 858H1358L1150 523Z"/>
      ${repeat(6,i=>`<path stroke="${ink}" stroke-width="${8+i*4}" d="M${660-i*i*12} ${545+i*i*9}h${551+i*i*22}"/>`)}
    </g>`,
  },
  {
    date: 'March 2030', title: ['The first', 'Congress'],
    caption: ['The first Congress of the Peoples', 'meets in March.', 'Mumbai still expects ten loads', 'of grain, and eight can leave.'],
    art: `<path fill="${ink}" d="M482 720L763 0H1280V720Z"/>
    ${repeat(10,i=>`<path fill="${i%2?red:paper}" d="M1002 419L${680+i*75} -15H${740+i*75}Z"/>`)}
    <circle cx="1002" cy="310" r="167" fill="${gold}"/>
    <path fill="${red}" d="M1002 178L1032 267H1128L1051 324L1080 415L1002 359L925 415L954 324L877 267H972Z"/>
    ${repeat(5,i=>`<g transform="translate(1002 ${467+i*68}) scale(${.63+i*.15})">
      ${repeat(13,j=>`<g transform="translate(${(j-6)*61} ${-((j-6)**2)*2.3})">
        <circle cy="-31" r="16" fill="${ink}" stroke="${paper}" stroke-width="3"/>
        <path fill="${ink}" stroke="${paper}" stroke-width="3" d="M-26 25V3Q0 -25 26 3V25"/>
      </g>`)}
      <path fill="${i%2?red:blue}" stroke="${ink}" stroke-width="4" d="M-402 -85Q0 118 402 -85V-17Q0 186 -402 -17Z"/>
      <path fill="none" stroke="${paper}" stroke-width="6" d="M-402 -76Q0 127 402 -76"/>
    </g>`)}`,
  },
];

function print(index: number): string {
  const scene = scenes[index]!;
  const captionY = scene.title.length === 1 ? 338 : 396;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" role="img"
      aria-label="${scene.date}. ${scene.title.join(' ')}. ${scene.caption.join(' ')}"
      style="display:block;width:100%;height:100%;font-family:'Golos Text',Arial,sans-serif">
    <defs>
      <pattern id="tone" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
        <circle cx="3.5" cy="3.5" r="1.6" fill="${ink}" opacity=".7"/>
      </pattern>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".65" numOctaves="3" stitchTiles="stitch"/></filter>
      <pattern id="paperGrain" width="128" height="128" patternUnits="userSpaceOnUse">
        <rect width="128" height="128" filter="url(#grain)"/>
      </pattern>
    </defs>
    <rect width="1280" height="720" fill="${paper}"/>
    ${scene.art}
    <g transform="translate(68 122) rotate(-7)">
      <path fill="${red}" d="M0 -39H249V13H0Z"/>
      <text x="14" fill="${paper}" font-size="29" font-weight="850">${scene.date}</text>
      ${scene.title.map((line,i)=>`<text x="-5" y="${109+i*90}" font-size="${line.length>9?87:106}" font-weight="900" letter-spacing="-1" fill="${ink}">${line}</text>`).join('')}
    </g>
    <g font-family="PT Sans Narrow, sans-serif" fill="${ink}" font-weight="700" font-size="34">
      ${scene.caption.map((line,i)=>`<text x="80" y="${captionY+i*41}">${line}</text>`).join('')}
    </g>
    <g transform="translate(80 634)" fill="${ink}">
      ${repeat(6,i=>`<path fill="${index===i?red:ink}" d="M${i*29} 0h19l-9 22h-19z"/>`)}
    </g>
    <rect width="1280" height="720" fill="url(#paperGrain)" opacity=".16" style="mix-blend-mode:multiply"/>
  </svg>`;
}

export function history(root: HTMLElement, short: boolean): Opening {
  const sheet = document.createElement('div');
  sheet.style.cssText = 'position:fixed;inset:0;background:#171f23';
  root.before(sheet);
  let previous = -1;
  let skipped = false;
  return {
    show(p) {
      if (skipped || p >= 1) {
        skipped = true;
        sheet.remove();
        return true;
      }
      const index = short ? scenes.length - 1 : Math.floor(Math.max(0,p) * scenes.length);
      if (index !== previous) {
        sheet.innerHTML = print(index);
        previous = index;
      }
      return false;
    },
    skip() { skipped = true; },
    dispose() { sheet.remove(); },
  };
}
