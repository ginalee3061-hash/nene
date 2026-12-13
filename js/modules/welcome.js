import { state, saveState, getValidTodayActivities } from '../store.js';
import { playMechTick } from '../audio.js';

export function shouldShowWelcome() {
  const today = new Date().toISOString().slice(0, 10);
  const vocabUp = state.vocabItems.length > (state.lastSeenVocabCount || 0);
  const sessionsUp = state.checkinStats.totalSessions > (state.lastSeenSessions || 0);
  return state.lastWelcomeDate !== today || vocabUp || sessionsUp;
}

function buildContextMessage() {
  const dialogueCount = state.scenarios.reduce((sum, c) => sum + (c.dialogues?.length || 0), 0);
  const vocabCount = state.vocabItems.length;
  const sessions = state.checkinStats.totalSessions;
  const todayActs = getValidTodayActivities().length;
  const vocabDelta = vocabCount - (state.lastSeenVocabCount || vocabCount);
  const sessionsDelta = sessions - (state.lastSeenSessions || sessions);

  if (sessionsDelta > 0) {
    return {
      titleText: `${state.nickname}，连续打卡新成就！`,
      bodyText: `累计打卡已推进到 ${sessions} 天\n柜中已珍藏 ${vocabCount} 件标本，情景库 ${dialogueCount} 条对话\n继续保持今天的节奏吧`
    };
  }
  if (vocabDelta > 0) {
    return {
      titleText: `新增 ${vocabDelta} 件语言标本`,
      bodyText: `你的收藏柜已拥有 ${vocabCount} 个卡片\n累计完成 ${sessions} 天打卡，待复习内容已备好\n去看看下一个随机任务吧`
    };
  }
  if (todayActs > 0) {
    return {
      titleText: `${state.nickname}，今天状态很稳`,
      bodyText: `今日已完成 ${todayActs} 项真实练习\n共 ${vocabCount} 个收藏卡片 · 累计打卡 ${sessions} 天\n要不要再顺手复习一张？`
    };
  }
  return {
    titleText: `${state.nickname}，欢迎回到 Nene`,
    bodyText: `第一步已经点亮啦\n情景库 ${dialogueCount} 条对话 · 收藏柜 ${vocabCount} 个标本\n累计打卡 ${sessions} 天，看看今天的小任务吧`
  };
}

export function showWelcomeOverlay({ onGoSecondTask, onClose }) {
  const overlay = document.getElementById('wl-overlay');
  if (!overlay) return;
  overlay.classList.remove('hidden');

  const today = new Date().toISOString().slice(0, 10);
  const { titleText, bodyText } = buildContextMessage();
  state.lastWelcomeDate = today;
  state.lastSeenVocabCount = state.vocabItems.length;
  state.lastSeenSessions = state.checkinStats.totalSessions;
  saveState();

  overlay.innerHTML = `
    <div class="wl-card-box" id="wl-card-box">
      <svg class="wl-card-svg" viewBox="0 0 499 358" fill="none" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
        <g filter="url(#filter0_d_317_1619)">
          <path d="M424.971 55.6445C436.016 55.6448 444.971 64.599 444.971 75.6445V250.796C444.971 280.067 421.242 303.796 391.971 303.796H75.6426C64.597 303.796 55.6426 294.841 55.6426 283.796V204.062C57.0769 204.263 58.5441 204.368 60.0371 204.368C76.5397 204.368 89.918 191.649 89.918 175.96C89.9177 160.271 76.5396 147.553 60.0371 147.553C58.5441 147.553 57.0768 147.657 55.6426 147.858V75.6445C55.6426 64.599 64.5971 55.6447 75.6426 55.6445H424.971Z" fill="#FFF9F0"/>
          <mask id="stroke1_317_1619" fill="white">
            <use xlink:href="#stroke0_317_1619" transform="translate(426.986 55.7359) scale(0.00840336) rotate(134.556)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(424.636 54.3888) scale(0.00840336) rotate(-8.21031)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(425.932 57.1801) scale(0.00840336) rotate(-91.605)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(430.593 55.6992) scale(0.00840336) rotate(124.188)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(430.446 58.1307) scale(0.00840336) rotate(-157.325)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(429.229 55.4997) scale(0.00840336) rotate(-16.5475)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(435.206 59.758) scale(0.00840336) rotate(-164.525)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(440.423 64.4108) scale(0.00840336) rotate(-150.364)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(444.522 65.5121) scale(0.00840336) rotate(104.692)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.403 72.0867) scale(0.00840336) rotate(92.6724)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.986 85.5881) scale(0.00840336) rotate(134.495)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.954 100.911) scale(0.00840336) rotate(121.447)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.81 113.804) scale(0.00840336) rotate(107.742)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.734 124.577) scale(0.00840336) rotate(102.922)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.917 134.738) scale(0.00840336) rotate(116.733)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.972 145.937) scale(0.00840336) rotate(124.7)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.984 160.633) scale(0.00840336) rotate(128.381)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.986 166.919) scale(0.00840336) rotate(134.537)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.694 179.132) scale(0.00840336) rotate(100.64)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.924 185.54) scale(0.00840336) rotate(146.426)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.964 201.721) scale(0.00840336) rotate(123.157)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.952 210.906) scale(0.00840336) rotate(142.787)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.973 222.422) scale(0.00840336) rotate(125.017)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.929 234.075) scale(0.00840336) rotate(145.849)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.85 240.393) scale(0.00840336) rotate(153.26)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(446.961 250.912) scale(0.00840336) rotate(141.287)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(445.599 261.632) scale(0.00840336) rotate(175.22)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(440.864 272.467) scale(0.00840336) rotate(80.3607)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(436.256 283.441) scale(0.00840336) rotate(165.303)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(428.199 288.623) scale(0.00840336) rotate(71.2597)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(417.335 298.497) scale(0.00840336) rotate(-107.214)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(405.712 304.055) scale(0.00840336) rotate(-161.629)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(390.903 303.489) scale(0.00840336) rotate(-39.5296)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(374.917 305.204) scale(0.00840336) rotate(176.233)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(358.239 303.068) scale(0.00840336) rotate(-26.8954)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(339.035 303.401) scale(0.00840336) rotate(120.658)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(319.579 304.335) scale(0.00840336) rotate(147.459)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(299.55 302.286) scale(0.00840336) rotate(83.4882)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(279.455 304.774) scale(0.00840336) rotate(-77.059)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(258.938 304.084) scale(0.00840336) rotate(140.168)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(238.384 301.973) scale(0.00840336) rotate(67.3177)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(217.907 302.057) scale(0.00840336) rotate(72.4199)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(199.166 301.839) scale(0.00840336) rotate(56.0324)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(178.819 304.111) scale(0.00840336) rotate(140.947)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(159.622 302.046) scale(0.00840336) rotate(71.7945)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(137.571 303.742) scale(0.00840336) rotate(130.441)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(115.85 305.793) scale(0.00840336) rotate(-129.984)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(96.0818 302.882) scale(0.00840336) rotate(105.019)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(76.2059 305.284) scale(0.00840336) rotate(-179.865)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(61.3655 295.795) scale(0.00840336) rotate(142.102)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.6871 287.281) scale(0.00840336) rotate(154.55)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.6553 277.882) scale(0.00840336) rotate(128.162)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.5022 267.524) scale(0.00840336) rotate(109.165)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.6586 252.594) scale(0.00840336) rotate(133.93)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.4234 243.762) scale(0.00840336) rotate(159.977)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.3346 234.433) scale(0.00840336) rotate(98.975)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.5351 228.946) scale(0.00840336) rotate(152.211)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.5158 221.713) scale(0.00840336) rotate(153.739)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.3855 211.055) scale(0.00840336) rotate(162.186)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(68.5867 203.341) scale(0.00840336) rotate(122.247)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(83.3457 195.244) scale(0.00840336) rotate(115.583)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(91.4391 181.005) scale(0.00840336) rotate(128.569)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(89.3661 164.081) scale(0.00840336) rotate(119.257)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(77.0642 152.1) scale(0.00840336) rotate(150.723)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(61.7157 148.671) scale(0.00840336) rotate(165.632)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.6587 140.193) scale(0.00840336) rotate(133.803)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.6266 127.14) scale(0.00840336) rotate(142.359)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(56.2212 114.142) scale(0.00840336) rotate(-154.707)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(56.1776 98.1257) scale(0.00840336) rotate(57.3406)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.6593 83.0321) scale(0.00840336) rotate(130.699)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(57.5428 68.0772) scale(0.00840336) rotate(72.8397)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(66.1186 59.9287) scale(0.00840336) rotate(152.594)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(81.8485 57.6567) scale(0.00840336) rotate(-142.075)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(102.313 57.2773) scale(0.00840336) rotate(-173.998)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(123.734 56.08) scale(0.00840336) rotate(144.427)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(146.41 56.8959) scale(0.00840336) rotate(170.302)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(171.094 55.3117) scale(0.00840336) rotate(122.465)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(194.109 56.1949) scale(0.00840336) rotate(147.794)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(214.769 56.0996) scale(0.00840336) rotate(144.999)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(238.371 54.0932) scale(0.00840336) rotate(81.6926)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(265.62 56.4849) scale(0.00840336) rotate(156.582)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(291.775 57.6605) scale(0.00840336) rotate(-140.034)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(317.719 56.672) scale(0.00840336) rotate(162.581)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(342.309 57.4807) scale(0.00840336) rotate(-162.5)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(367.644 54.9466) scale(0.00840336) rotate(111.718)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(391.944 56.2776) scale(0.00840336) rotate(150.252)"/>
            <use xlink:href="#stroke0_317_1619" transform="translate(418.943 57.3987) scale(0.00840336) rotate(-167.629)"/>
          </mask>
          <rect x="54.0003" y="53.999" width="392.595" height="251.444" fill="#817125" mask="url(#stroke1_317_1619)"/>
        </g>
        <mask id="stroke2_317_1619" fill="white">
          <path d="M419.484 59.8223C429.191 59.8223 437.061 67.3038 437.061 76.5328V255.335C437.061 279.792 416.207 299.618 390.482 299.618H78.4929C68.7854 299.618 60.916 292.137 60.916 282.908L61.1858 215.775C61.1971 212.962 63.6127 210.781 66.4259 210.822C67.033 210.831 67.6569 210.712 68.2182 210.48C87.8979 202.371 94.0305 191.032 94.0305 176.087C94.0303 160.926 85.0833 146.717 65.1609 144.333C62.9112 144.333 60.916 142.619 60.916 140.37V76.5328C60.916 67.3038 68.7854 59.8223 78.4929 59.8223H419.484Z"/>
        </mask>
        <path d="M419.484 59.8223C429.191 59.8223 437.061 67.3038 437.061 76.5328V255.335C437.061 279.792 416.207 299.618 390.482 299.618H78.4929C68.7854 299.618 60.916 292.137 60.916 282.908L61.1858 215.775C61.1971 212.962 63.6127 210.781 66.4259 210.822C67.033 210.831 67.6569 210.712 68.2182 210.48C87.8979 202.371 94.0305 191.032 94.0305 176.087C94.0303 160.926 85.0833 146.717 65.1609 144.333C62.9112 144.333 60.916 142.619 60.916 140.37V76.5328C60.916 67.3038 68.7854 59.8223 78.4929 59.8223H419.484Z" stroke-width="2" stroke="#DEC653" mask="url(#stroke2_317_1619)"/>
        <defs>
          <filter id="filter0_d_317_1619" x="0" y="0" width="498.971" height="357.797" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
            <feFlood flood-opacity="0" result="BackgroundImageFix"/>
            <feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>
            <feOffset/>
            <feGaussianBlur stdDeviation="27"/>
            <feComposite in2="hardAlpha" operator="out"/>
            <feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.25 0"/>
            <feBlend mode="normal" in2="BackgroundImageFix" result="effect1_dropShadow_317_1619"/>
            <feBlend mode="normal" in="SourceGraphic" in2="effect1_dropShadow_317_1619" result="shape"/>
          </filter>
          <g id="stroke0_317_1619">
            <path d="M188.25 354.718C188.938 354.472 189.845 354.465 190.266 354.704C191.408 355.351 190.097 357 188.441 357C186.672 357 186.532 355.334 188.25 354.718ZM192.556 323.91C193.303 322.701 194.158 322.804 196.184 324.344C198.692 326.25 199.443 330.387 197.564 331.947C196.704 332.661 195.985 333.752 195.967 334.372C195.913 336.191 192.315 339.999 190.649 340C189.807 340 188.84 340.45 188.5 341C187.403 342.774 185.846 342.062 186.476 340.074C186.84 338.93 186.523 337.814 185.696 337.324C184.753 336.766 184.452 335.289 184.761 332.75C185.217 329.016 186.638 328.038 188.664 330.064C190.074 331.474 193.33 328.306 192.554 326.281C192.246 325.477 192.247 324.41 192.556 323.91ZM181.25 54.0996C182.409 53.9447 182.136 57.8089 180.842 59.8809C179.354 62.2639 180.473 65.2031 182.743 64.8721C187.301 64.2092 191.219 67.826 188.931 70.583C187.274 72.5789 188.66 73.9218 193.112 74.6338C196.1 75.1117 196.965 75.6489 196.537 76.7627C196.223 77.5827 196.478 78.871 197.105 79.627C198.411 81.1988 205 81.5099 205 80C205 79.45 204.1 79 203 79C201.851 79 201 78.3326 201 77.4326C201 76.3339 201.583 76.0504 202.949 76.4844C204.184 76.8762 205.6 76.4014 206.812 75.1885C211.126 70.8755 220 72.1095 220 77.0225C220 77.8904 220.501 79.101 221.113 79.7129C222.464 81.0639 221.445 83 219.382 83C218.557 83.0001 218.16 83.45 218.5 84C218.84 84.5499 219.991 84.9999 221.059 85C222.127 85 223 85.5089 223 86.1309C223 86.8568 224.21 87.0649 226.382 86.7129C228.343 86.3949 230.251 86.6512 230.924 87.3242C231.803 88.203 232.289 88.1499 232.936 87.1045C233.63 85.9815 234.196 86.1055 235.985 87.7715C238.782 90.3783 238.28 93.4102 234.99 93.7803C228.924 94.4622 228.336 94.851 228.257 98.2266C228.067 106.332 229.343 107.741 236.507 107.341C242.613 107 242.989 107.108 243.558 109.376C244.006 111.16 244.664 111.639 246.139 111.253C247.563 110.881 248.275 111.334 248.676 112.868C248.982 114.041 249.631 115 250.117 115C252.29 115 250.673 116.716 247.377 117.908C243.811 119.198 242.071 118.497 242.015 115.75C242.007 115.338 241.498 115 240.883 115C240.251 115 239.999 115.886 240.301 117.043C240.652 118.385 240.177 119.497 238.918 120.284C236.304 121.916 236.509 123 239.433 123C240.919 123 242.093 123.718 242.452 124.848C244.056 129.902 253 129.835 253 124.769C253 122.203 253.223 121.94 254.5 123C256.174 124.39 256.559 129 255 129C254.45 129 254 130.125 254 131.5C254 134.507 256.534 134.889 257.291 131.996C257.638 130.667 258.347 130.196 259.394 130.598C261.388 131.363 263.127 127.154 262.905 122.101C262.818 120.121 263.077 117.713 263.48 116.75C264.458 114.417 262.844 114.533 260 117C257.026 119.58 256.347 119.519 255.617 116.611C255.25 115.148 254.027 113.973 252.466 113.581C251.063 113.229 249.626 112.166 249.273 111.22C248.92 110.274 247.815 108.912 246.816 108.193C244.702 106.672 244.347 103.812 246.369 104.588C247.19 104.903 248.04 104.191 248.496 102.807C249.254 100.5 249.254 100.5 249.697 102.75C250.213 105.374 251.267 105.59 253.357 103.5C255.023 101.834 258 101.476 258 102.941C258 103.459 257.578 104.142 257.063 104.461C256.246 104.966 253 110.712 253 111.654C253.001 111.844 253.874 112 254.941 112C256.009 112 257.16 112.45 257.5 113C258.581 114.749 259.721 114.088 261.016 110.961C262.117 108.304 262.05 107.757 260.486 106.613C259.241 105.703 259.047 105.089 259.849 104.594C262.6 102.893 261.141 99.7223 257.905 100.369C255.36 100.878 254.716 100.632 254.285 98.9834C253.997 97.8804 252.693 96.7098 251.388 96.3828C249.472 95.9018 249.131 95.3254 249.616 93.3936C249.979 91.9471 249.778 91.0004 249.108 91C248.499 91 248 91.5791 248 92.2871C248 92.995 247.114 93.6406 246.032 93.7227C244.499 93.8377 244.252 93.4976 244.915 92.1846C245.383 91.2574 246.325 89.2998 247.007 87.834C248.425 84.787 251.842 83.4251 252.668 85.5781C253.389 87.457 255 87.403 255 85.5C255 84.7264 254.604 84.0848 254.102 84.0078L253.898 83.9922C253.396 83.9152 253 83.2736 253 82.5C253 81.496 254.004 81 256.035 81C257.705 81 260.106 80.3212 261.373 79.4922C263.951 77.8022 267.979 80.6079 266.473 83.0439C265.966 83.8638 266.387 84.012 267.88 83.5381C270.315 82.7651 271.868 85.2127 270.243 87.2627C269.057 88.7567 268.018 97.4732 268.883 98.6572C269.859 99.9912 273.826 102 275.486 102C277.386 102 277.378 102.751 275.438 106.472C274.063 109.111 274.057 109.568 275.388 110.542C276.694 111.496 276.636 111.821 274.944 113.04C272.496 114.805 272.166 122.466 274.5 123.362C275.325 123.678 276 123.501 276 122.969C276 121.549 279.328 121.788 281.48 123.362C283.612 124.921 287 124.386 287 122.49C287 120.85 289.988 119.66 290.036 121.281C290.056 121.952 291.179 121.15 292.531 119.5C294.259 117.392 294.992 116.987 294.995 118.139C294.998 119.218 296.194 120.001 298.5 120.434C301.134 120.928 302 121.593 302 123.119C302 124.52 302.54 125.036 303.75 124.787C306.384 124.246 307.997 126.912 306.725 129.704C306.15 130.967 305.325 132 304.892 132C303.291 132.001 304.356 139.999 305.962 140.032C308.323 140.081 310.998 142.505 311.015 144.61C311.034 146.928 312.089 148.467 313.75 148.6L319 150.5L315 152.391L309.363 158.963L295.25 166.433L295 177.406L284.25 185.19L299 196.642L303.5 210.638L302 228L319 240L293 245.108L289.623 254.842L265.75 257.515L257.622 276.845L237.905 294.991L219 298L199 299L176.5 299L157 294L135.099 301.469L119.5 263L94.6387 259.501L67.5 239.365L44.5 219.155L50.2832 183.975L42.584 146.739L31.7305 126.886L38.0439 105.181L58.4531 94.0273L70.8447 128.992L94.7617 98.6631L103 74.9414L133.708 89.9854L154.844 69.0146L176.5 55.1221Z"/>
          </g>
        </defs>
      </svg>

      <div class="wl-badge">1</div>
      <div class="wl-quest-line" aria-hidden="true">
        <div class="wl-quest-rail"></div>
        <div class="wl-quest-node n2">2</div>
        <div class="wl-quest-rail"></div>
        <div class="wl-quest-node n3">3</div>
        <div class="wl-quest-rail"></div>
        <div class="wl-quest-node n4">4</div>
      </div>

      <svg class="wl-star1" viewBox="0 0 42 41" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10.1531 2.02418C10.0634 0.272218 12.1944 -0.660625 13.5362 0.543281L24.0048 9.93623C24.4151 10.3044 24.9581 10.4981 25.5084 10.4726L39.6929 9.81574C41.5373 9.73033 42.5849 11.8933 41.3174 13.1701L31.5702 22.9891C31.192 23.3701 30.9938 23.8881 31.0212 24.4239L31.7215 38.0928C31.8113 39.8448 29.6802 40.7776 28.3384 39.5737L17.8698 30.1808C17.4595 29.8126 16.9166 29.6189 16.3662 29.6444L2.18171 30.3013C0.337327 30.3867 -0.710219 28.2237 0.557197 26.9469L10.3045 17.1279C10.6827 16.7469 10.8809 16.2289 10.8534 15.6931L10.1531 2.02418Z" fill="url(#paint0_linear_317_1573)"/>
        <defs>
          <linearGradient id="paint0_linear_317_1573" x1="9.9106" y1="-2.7098" x2="30.1846" y2="43.6057" gradientUnits="userSpaceOnUse">
            <stop stop-color="#ECFF7E"/><stop offset="1" stop-color="white"/>
          </linearGradient>
        </defs>
      </svg>

      <svg class="wl-star2" viewBox="0 0 12 13" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M2.91286 1.94574C2.93518 -0.261341 6.01303 -0.754526 6.79505 1.32367L7.09478 2.12016C7.39163 2.90903 8.1498 3.43689 8.9924 3.44134L9.23334 3.44261C11.4995 3.45457 12.059 6.61044 9.92214 7.32794L9.69495 7.40423C8.90044 7.671 8.36614 8.40596 8.35767 9.24375L8.34911 10.0896C8.32679 12.2967 5.24895 12.7899 4.46692 10.7117L4.16719 9.91523C3.87034 9.12636 3.11217 8.59849 2.26957 8.59405L2.02863 8.59278C-0.237578 8.58082 -0.797059 5.42495 1.33983 4.70745L1.56702 4.63116C2.36153 4.36439 2.89583 3.62943 2.9043 2.79163L2.91286 1.94574Z" fill="url(#paint0_linear_317_1574)"/>
        <defs>
          <linearGradient id="paint0_linear_317_1574" x1="3.0206" y1="-8.70671" x2="7.75197" y2="20.8205" gradientUnits="userSpaceOnUse">
            <stop stop-color="#ECFF7E"/><stop offset="1" stop-color="white"/>
          </linearGradient>
        </defs>
      </svg>

      <button class="wl-close-btn" id="wl-close-btn" aria-label="关闭">✕</button>
      <div id="wl-title-box" class="wl-title-text"></div>
      <div id="wl-body-box" class="wl-body-text"></div>
      <div id="wl-tap-hint" class="wl-tap-hint">轻点卡片继续...</div>

      <div class="wl-cta-row" id="wl-cta-row">
        <button class="wl-task-btn" id="wl-task-btn">→ 去做第二个任务</button>
      </div>
    </div>
  `;

  const card = document.getElementById('wl-card-box');
  const titleBox = document.getElementById('wl-title-box');
  const bodyBox = document.getElementById('wl-body-box');
  const tapHint = document.getElementById('wl-tap-hint');
  const ctaRow = document.getElementById('wl-cta-row');
  let stopped = false;

  document.getElementById('wl-close-btn').addEventListener('click', e => {
    e.stopPropagation();
    stopped = true;
    overlay.classList.add('hidden');
    onClose?.();
  });

  document.getElementById('wl-task-btn').addEventListener('click', e => {
    e.stopPropagation();
    stopped = true;
    overlay.classList.add('hidden');
    onGoSecondTask?.();
  });

  function typeWriter(text, targetBox, onFinish) {
    targetBox.textContent = '';
    let i = 0;
    function step() {
      if (stopped || overlay.classList.contains('hidden')) return;
      if (i < text.length) {
        targetBox.textContent += text[i];
        if (i % 3 === 0) playMechTick(980, 0.015, 0.02);
        i++;
        setTimeout(step, 40);
      } else if (onFinish) {
        onFinish();
      }
    }
    step();
  }

  // 1. 卡片落地（仅触发一次） -> 开始打标题
  card.addEventListener('animationend', e => {
    if (e.target !== card) return;
    typeWriter(titleText, titleBox, waitForClick);
  }, { once: true });

  // 2. 标题打完 -> 等待用户点击卡片（仅触发一次）
  function waitForClick() {
    tapHint.classList.add('visible');
    card.addEventListener('click', startBody, { once: true });
  }

  // 3. 用户点击 -> 开始打正文，打完显示「去做第二个任务」
  function emphasizeNumbers(el) {
    const escaped = el.textContent
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    el.innerHTML = escaped.replace(/(\d+)/g, '<span class="wl-num-pop">$1</span>');
  }

  function startBody() {
    tapHint.classList.remove('visible');
    playMechTick(760, 0.02, 0.04);
    typeWriter(bodyText, bodyBox, () => {
      emphasizeNumbers(titleBox);
      emphasizeNumbers(bodyBox);
      ctaRow.classList.add('visible');
    });
  }
}
