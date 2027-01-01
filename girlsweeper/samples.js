(function () {
  function svgToDataUri(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.trim());
  }

  const sunsetSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900" width="600" height="900">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#131026"/>
      <stop offset="35%" stop-color="#4c1d57"/>
      <stop offset="68%" stop-color="#d9466a"/>
      <stop offset="88%" stop-color="#fb923c"/>
      <stop offset="100%" stop-color="#fde047"/>
    </linearGradient>
    <radialGradient id="sunGlow" cx="50%" cy="62%" r="36%">
      <stop offset="0%" stop-color="#fff7ed" stop-opacity="1"/>
      <stop offset="35%" stop-color="#fde047" stop-opacity="0.9"/>
      <stop offset="70%" stop-color="#fb7185" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="#fb7185" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="600" height="900" fill="url(#sky)"/>
  <circle cx="300" cy="540" r="240" fill="url(#sunGlow)"/>
  <circle cx="300" cy="540" r="105" fill="#fef08a"/>
  <g fill="#fff" opacity="0.85">
    <circle cx="96" cy="110" r="2.2"/><circle cx="195" cy="76" r="1.6"/>
    <circle cx="320" cy="64" r="2.4"/><circle cx="445" cy="118" r="1.8"/>
    <circle cx="520" cy="84" r="2.1"/><circle cx="135" cy="210" r="1.5"/>
    <circle cx="490" cy="200" r="1.6"/><circle cx="265" cy="155" r="1.9"/>
  </g>
  <path d="M0 645 Q110 570 215 620 T430 605 T600 640 L600 900 L0 900 Z" fill="#3b1544" opacity="0.82"/>
  <path d="M0 715 Q145 645 275 705 T510 680 L600 710 L600 900 L0 900 Z" fill="#230e30"/>
  <path d="M0 785 Q180 735 340 780 T600 770 L600 900 L0 900 Z" fill="#12081c"/>
  <g fill="#12081c">
    <path d="M88 785 L96 710 L104 785 Z"/>
    <path d="M112 785 L122 695 L132 785 Z"/>
    <path d="M480 775 L490 700 L500 775 Z"/>
    <path d="M506 775 L514 720 L522 775 Z"/>
  </g>
</svg>`;

  const neonSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540">
  <defs>
    <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#090d1f"/>
      <stop offset="55%" stop-color="#1b1544"/>
      <stop offset="100%" stop-color="#4a154b"/>
    </linearGradient>
    <linearGradient id="neonMoon" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fde047"/>
      <stop offset="55%" stop-color="#f43f5e"/>
      <stop offset="100%" stop-color="#a855f7"/>
    </linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1b113a"/>
      <stop offset="100%" stop-color="#070914"/>
    </linearGradient>
  </defs>
  <rect width="960" height="360" fill="url(#nightSky)"/>
  <rect y="360" width="960" height="180" fill="url(#water)"/>
  <circle cx="480" cy="235" r="108" fill="url(#neonMoon)"/>
  <g fill="#1b1544">
    <rect x="360" y="255" width="240" height="7"/>
    <rect x="360" y="272" width="240" height="9"/>
    <rect x="360" y="292" width="240" height="12"/>
    <rect x="360" y="316" width="240" height="16"/>
  </g>
  <g fill="#0c0f24">
    <rect x="35" y="190" width="58" height="170"/>
    <rect x="105" y="140" width="74" height="220"/>
    <rect x="195" y="210" width="60" height="150"/>
    <rect x="275" y="170" width="52" height="190"/>
    <rect x="635" y="165" width="64" height="195"/>
    <rect x="715" y="125" width="76" height="235"/>
    <rect x="810" y="185" width="60" height="175"/>
    <rect x="885" y="220" width="52" height="140"/>
  </g>
  <g fill="#38bdf8" opacity="0.85">
    <rect x="122" y="162" width="10" height="14"/><rect x="148" y="162" width="10" height="14"/>
    <rect x="122" y="190" width="10" height="14"/><rect x="148" y="190" width="10" height="14"/>
    <rect x="732" y="150" width="12" height="16"/><rect x="760" y="150" width="12" height="16"/>
    <rect x="732" y="182" width="12" height="16"/><rect x="760" y="182" width="12" height="16"/>
  </g>
  <g fill="#f43f5e" opacity="0.75">
    <rect x="52" y="212" width="8" height="12"/><rect x="70" y="212" width="8" height="12"/>
    <rect x="652" y="190" width="10" height="14"/><rect x="674" y="190" width="10" height="14"/>
  </g>
  <line x1="0" y1="360" x2="960" y2="360" stroke="#38bdf8" stroke-width="2.5" opacity="0.85"/>
  <g stroke="#f43f5e" stroke-linecap="round" opacity="0.45">
    <line x1="400" y1="382" x2="560" y2="382" stroke-width="4"/>
    <line x1="420" y1="404" x2="540" y2="404" stroke-width="3"/>
    <line x1="440" y1="426" x2="520" y2="426" stroke-width="2"/>
  </g>
  <g stroke="#38bdf8" stroke-linecap="round" opacity="0.35">
    <line x1="115" y1="390" x2="170" y2="390" stroke-width="3"/>
    <line x1="725" y1="392" x2="785" y2="392" stroke-width="3"/>
  </g>
</svg>`;

  const botanicalSvg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 720" width="720" height="720">
  <defs>
    <radialGradient id="indigoSky" cx="50%" cy="38%" r="68%">
      <stop offset="0%" stop-color="#2e2b6b"/>
      <stop offset="55%" stop-color="#171738"/>
      <stop offset="100%" stop-color="#0b0c1c"/>
    </radialGradient>
    <radialGradient id="moonHalo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fef3c7" stop-opacity="0.5"/>
      <stop offset="100%" stop-color="#fef3c7" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="720" height="720" fill="url(#indigoSky)"/>
  <circle cx="360" cy="240" r="190" fill="url(#moonHalo)"/>
  <path d="M380 155 A88 88 0 1 0 462 288 A72 72 0 1 1 380 155 Z" fill="#fef3c7"/>
  <g fill="#fde68a">
    <circle cx="150" cy="140" r="3"/><circle cx="220" cy="95" r="2.2"/>
    <circle cx="540" cy="130" r="2.8"/><circle cx="600" cy="215" r="2"/>
    <circle cx="115" cy="300" r="2.2"/><circle cx="575" cy="340" r="2.5"/>
    <circle cx="255" cy="260" r="1.8"/><circle cx="485" cy="210" r="2"/>
  </g>
  <path d="M0 590 Q180 540 360 585 T720 565 L720 720 L0 720 Z" fill="#10132a"/>
  <g fill="#080a17">
    <path d="M85 720 Q110 530 165 415 Q130 555 125 720 Z"/>
    <path d="M138 500 Q70 460 45 400 Q105 425 148 485 Z"/>
    <path d="M148 465 Q205 420 240 360 Q180 390 142 448 Z"/>
    <path d="M590 720 Q565 510 515 390 Q555 545 555 720 Z"/>
    <path d="M542 475 Q615 435 655 370 Q595 405 535 462 Z"/>
    <path d="M530 435 Q470 390 445 335 Q498 370 540 422 Z"/>
  </g>
  <g fill="#e44581" opacity="0.88">
    <circle cx="165" cy="410" r="10"/><circle cx="240" cy="358" r="8"/>
    <circle cx="515" cy="386" r="10"/><circle cx="445" cy="334" r="8"/>
  </g>
</svg>`;

  window.GIRLSWEEPER_SAMPLES = [
    {
      id: 'sample-sunset-2x3',
      name: 'Sunset Silhouette',
      url: svgToDataUri(sunsetSvg),
      width: 600,
      height: 900,
      isSample: true,
      cleared: false,
    },
    {
      id: 'sample-neon-16x9',
      name: 'Neon Horizon',
      url: svgToDataUri(neonSvg),
      width: 960,
      height: 540,
      isSample: true,
      cleared: false,
    },
    {
      id: 'sample-botanical-1x1',
      name: 'Midnight Botanical',
      url: svgToDataUri(botanicalSvg),
      width: 720,
      height: 720,
      isSample: true,
      cleared: false,
    },
  ];
})();
