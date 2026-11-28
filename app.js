const STORAGE = {
  stories: "our-anniversary-stories-v2",
  letter: "our-anniversary-letter-v3",
  hearts: "our-anniversary-hearts-v1",
  openedMemories: "our-anniversary-opened-blindboxes-v1"
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    showToast("浏览器暂时不能保存内容，请换用 Edge 或 Chrome 打开。");
    return false;
  }
}

let toastTimer = 0;
function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3100);
}

/* Scene navigation */
const scenes = $$(".scene");
const dots = $$(".chapter-dot");
const sceneOrder = scenes.map((scene) => scene.id);

function goToScene(sceneId, options = {}) {
  const target = document.getElementById(sceneId);
  if (!target) return;

  scenes.forEach((scene) => {
    const active = scene === target;
    scene.classList.toggle("is-active", active);
    scene.setAttribute("aria-hidden", String(!active));
    scene.inert = !active;
  });

  const index = sceneOrder.indexOf(sceneId);
  dots.forEach((dot, dotIndex) => {
    dot.classList.toggle("is-current", dotIndex === index);
    dot.setAttribute("aria-current", dotIndex === index ? "step" : "false");
  });

  if (!options.preserveScroll) {
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (sceneId === "memoryScene") {
    startHeartAnimation();
  }
  if (sceneId === "treeScene") {
    renderHearts();
  }
  if (sceneId === "cakeScene" && cakeStage.dataset.step !== "ready") {
    resetCake();
  }
  if (sceneId === "finaleScene") {
    startFinaleShow();
  } else {
    stopFinaleShow();
  }

  if (options.updateHash !== false) {
    history.replaceState(null, "", `#${sceneId}`);
  }
}

dots.forEach((dot) => {
  dot.addEventListener("click", () => goToScene(dot.dataset.goScene));
});

async function tryPlayMusic({ quiet = false } = {}) {
  return false;
}

/* Opening scene */
const openingStage = $("#openingStage");
const catButton = $("#catButton");
const cakeStage = $("#cakeStage");
const wishButton = $("#wishButton");
const wishLabel = $(".wish-label", wishButton);
const wishHint = $("small", wishButton);
const cakeWishCopy = $("#cakeWishCopy");
let openingTimers = [];

function clearOpeningTimers() {
  openingTimers.forEach((timer) => window.clearTimeout(timer));
  openingTimers = [];
}

function resetOpening() {
  clearOpeningTimers();
  openingStage.dataset.step = "closed";
  catButton.disabled = false;
  catButton.setAttribute("aria-disabled", "false");
}

catButton.addEventListener("click", () => {
  if (openingStage.dataset.step !== "closed") return;
  spawnPetHeart(catButton.getBoundingClientRect().left + catButton.offsetWidth / 2, catButton.getBoundingClientRect().top + 40);
  tryPlayMusic({ quiet: true });
  openingStage.dataset.step = "open";
  catButton.setAttribute("aria-disabled", "true");
  openingTimers.push(
    window.setTimeout(() => goToScene("cakeScene"), 1450)
  );
});

let lastPetAt = 0;
function spawnPetHeart(clientX, clientY) {
  const pet = document.createElement("span");
  pet.className = "pet-heart";
  pet.textContent = Math.random() > 0.5 ? "♡" : "✦";
  pet.style.left = `${clientX + (Math.random() - 0.5) * 74}px`;
  pet.style.top = `${clientY - 18 + (Math.random() - 0.5) * 38}px`;
  document.body.append(pet);
  window.setTimeout(() => pet.remove(), 1100);
}

catButton.addEventListener("pointermove", (event) => {
  if (openingStage.dataset.step !== "closed") return;
  const now = performance.now();
  if (now - lastPetAt < 180) return;
  lastPetAt = now;
  spawnPetHeart(event.clientX, event.clientY);
});

let wishHoldStart = 0;
let wishReady = false;
let wishTimer = 0;
let cakeTimers = [];

function resetCake() {
  cakeTimers.forEach((timer) => window.clearTimeout(timer));
  cakeTimers = [];
  window.clearTimeout(wishTimer);
  wishReady = false;
  wishHoldStart = 0;
  cakeStage.dataset.step = "ready";
  wishButton.hidden = false;
  wishButton.disabled = false;
  wishLabel.textContent = "按住许愿";
  wishHint.textContent = "长按，再慢慢松开";
  cakeWishCopy.textContent = "按住许愿，等小猫爬上去帮你吹灭蜡烛";
}

function beginWish(event) {
  if (cakeStage.dataset.step !== "ready") return;
  if (event?.pointerId !== undefined) {
    try {
      wishButton.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is a convenience, not a requirement.
    }
  }
  wishReady = false;
  wishHoldStart = performance.now();
  cakeStage.dataset.step = "holding";
  wishLabel.textContent = "愿望正在发光";
  wishHint.textContent = "先别松开呀";
  cakeWishCopy.textContent = "愿望正在发光，再抱紧一小会儿";
  window.clearTimeout(wishTimer);
  wishTimer = window.setTimeout(() => {
    wishReady = true;
    wishLabel.textContent = "松开，吹灭它";
    wishHint.textContent = "准备好啦";
  }, 850);
}

function finishWish() {
  if (cakeStage.dataset.step !== "holding") return;
  window.clearTimeout(wishTimer);
  if (!wishReady && performance.now() - wishHoldStart < 650) {
    cakeStage.dataset.step = "ready";
    wishLabel.textContent = "再抱紧一点";
    wishHint.textContent = "按住久一点再松开";
    cakeWishCopy.textContent = "再按住久一点，等烛光完全亮起来";
    showToast("愿望要多抱一小会儿才会亮起来。");
    return;
  }

  cakeStage.dataset.step = "cat-climbing";
  wishLabel.textContent = "小猫来啦";
  wishHint.textContent = "等它爬到蛋糕上";
  cakeWishCopy.textContent = "小猫来啦，等它爬到蛋糕上";
  wishButton.disabled = true;
  cakeTimers.push(
    window.setTimeout(() => {
      cakeStage.dataset.step = "blowing";
      cakeWishCopy.textContent = "呼——蜡烛灭啦";
    }, 1450)
  );
  cakeTimers.push(
    window.setTimeout(() => {
      cakeStage.dataset.step = "complete";
      goToScene("polaroidScene");
    }, 2850)
  );
}

wishButton.addEventListener("pointerdown", beginWish);
wishButton.addEventListener("pointerup", finishWish);
wishButton.addEventListener("pointercancel", finishWish);
wishButton.addEventListener("keydown", (event) => {
  if ([" ", "Enter", "ArrowDown"].includes(event.key) && !event.repeat) {
    event.preventDefault();
    beginWish();
  }
});
wishButton.addEventListener("keyup", (event) => {
  if ([" ", "Enter", "ArrowDown"].includes(event.key)) {
    event.preventDefault();
    finishWish();
  }
});

/* Polaroid scene */
const polaroidStage = $("#polaroidStage");
const cameraButton = $("#cameraButton");
const polaroidNext = $("#polaroidNext");
const polaroidCopy = $("#polaroidCopy");
let polaroidTimers = [];

function resetPolaroid() {
  polaroidTimers.forEach((timer) => window.clearTimeout(timer));
  polaroidTimers = [];
  polaroidStage.dataset.step = "ready";
  cameraButton.disabled = false;
  polaroidNext.hidden = true;
  polaroidCopy.setAttribute("aria-hidden", "true");
}

cameraButton.addEventListener("click", () => {
  if (polaroidStage.dataset.step !== "ready") return;
  cameraButton.disabled = true;
  polaroidStage.dataset.step = "flash";

  polaroidTimers.push(
    window.setTimeout(() => {
      polaroidStage.dataset.step = "developing";
    }, 240)
  );
  polaroidTimers.push(
    window.setTimeout(() => {
      polaroidStage.dataset.step = "revealed";
      polaroidNext.hidden = false;
      polaroidCopy.setAttribute("aria-hidden", "false");
    }, 1850)
  );
});

polaroidNext.addEventListener("click", () => goToScene("memoryScene"));

/* Memory heart */
const memoryData = [
  { title: "从艺术节开始", date: "MEMORY 01 · THE DAY WE MET", image: "assets/memories/memory01.webp", story: "我们的第一张合照！感谢艺术节让我们遇见❤我们的开始。" },
  { title: "排练后的一顿夜宵", date: "MEMORY 02 · AFTER REHEARSAL", image: "assets/memories/memory02.webp", story: "排练排到很晚，一起去饭堂打包拍的图片，当时拍下这张图片没有人想过我们第二天就会谈上。" },
  { title: "第一次一起放学", date: "MEMORY 03 · WALKING HOME", image: "assets/memories/memory03.webp", story: "第一次一起放学（啊啊啊那时候我总觉得我一和你拍照就变得好丑呀）。" },
  { title: "清晨的害羞", date: "MEMORY 04 · A SHORT MORNING", image: "assets/memories/memory04.webp", story: "第一次一起上学，短暂而又珍惜的时光，两个人都很害羞嘻嘻。" },
  { title: "包子和“锦鲤”", date: "MEMORY 05 · LITTLE DELIVERY", image: "assets/memories/memory05.webp", story: "这是你给我送你爸爸包的包子拍的图片，还有小丑鱼，但你说是锦鲤好吧。（为了保护你的形象已打码）" },
  { title: "睡眼惺忪的约会", date: "MEMORY 06 · OUR FIRST TRIP", image: "assets/memories/memory06.webp", story: "这是我们第一次出去玩拍得图片呀，嘻嘻！两个人都没睡醒。" },
  { title: "认认真真的我们", date: "MEMORY 07 · THE FIRST PORTRAIT", image: "assets/memories/memory07.webp", story: "我们正儿八经拍得第一张合照。" },
  { title: "酷酷的小女孩和小男孩", date: "MEMORY 08 · TOO COOL", image: "assets/memories/memory08.webp", story: "酷酷的小女孩和小男孩。" },
  { title: "偷偷按下快门", date: "MEMORY 09 · A HIDDEN PHOTO", image: "assets/memories/memory09.webp", story: "艺术节彩排偷偷咔一张呀。" },
  { title: "一起回家的夜晚", date: "MEMORY 10 · THE WAY HOME", image: "assets/memories/memory10.webp", story: "艺术节表演后一起回家！我们为数不多一起回家的机会。" },
  { title: "牵住你的手", date: "MEMORY 11 · HOLDING HANDS", image: "assets/memories/memory11.webp", story: "牵手照一张。" },
  { title: "有一点失败的拍立得", date: "MEMORY 12 · OUR FIRST POLAROID", image: "assets/memories/memory12.webp", story: "这好像是我们拍的第一张拍立得（虽然有点失败）。" },
  { title: "镜头里的我们", date: "MEMORY 13 · THROUGH MY DRONE", image: "assets/memories/memory13.webp", story: "用我的大疆也拍一张呀。" },
  { title: "一百个情人节的开始", date: "MEMORY 14 · VALENTINE'S DAY", image: "assets/memories/memory14.webp", story: "情人节拍的，我们还要一起过100个情人节！" },
  { title: "一起长大", date: "MEMORY 15 · COMING OF AGE", image: "assets/memories/memory15.webp", story: "成人礼的合照！熟男熟女一枚。" },
  { title: "别人镜头里的我们", date: "MEMORY 16 · TAKEN BY SOMEONE ELSE", image: "assets/memories/memory16.webp", story: "为数不多的他拍。" },
  { title: "最后一次晚修", date: "MEMORY 17 · THE LAST LATE STUDY", image: "assets/memories/memory17.webp", story: "最后一次的晚修，最后一次下晚修后一起回宿舍。" },
  { title: "生物考完，我来接你", date: "MEMORY 18 · AFTER THE EXAM", image: "assets/memories/memory18.webp", story: "高考完了呀！你考完最后一科生物，我来接你拍的嘻嘻。" },
  { title: "隔着屏幕也想你", date: "MEMORY 19 · VIDEO CALL DAYS", image: "assets/memories/memory19.webp", story: "不能见面的时光，每天就打视频！" },
  { title: "毕业典礼的小秘密", date: "MEMORY 20 · GRADUATION", image: "assets/memories/memory20.webp", story: "毕业典礼拍的嘻嘻🤫。" },
  { title: "离我家最近的一次", date: "MEMORY 21 · A MEAL NEAR HOME", image: "assets/memories/memory21.webp", story: "你参加完华工的自主招生，来我家附近陪我吃饭拍的（离我家最近的一次）。" },
  { title: "终于等到放假", date: "MEMORY 22 · HOLIDAY AT LAST", image: "assets/memories/memory22.webp", story: "放假后第一次出来玩！" },
  { title: "和朋友们的第一局", date: "MEMORY 23 · FIRST MURDER MYSTERY", image: "assets/memories/memory23.webp", story: "和好朋友们第一次出来玩剧本杀呀！" },
  { title: "两个小可爱", date: "MEMORY 24 · TOO CUTE", image: "assets/memories/memory24.webp", story: "萌萌的两个人。" },
  { title: "嘟嘴与耳钉", date: "MEMORY 25 · POUTING PHOTOS", image: "assets/memories/memory25.webp", story: "最爱嘟嘴拍照之人（有点怀念我的耳钉）。" },
  { title: "又一页出门记录", date: "MEMORY 26 · OUT AGAIN", image: "assets/memories/memory26.webp", story: "又出来玩呀~" },
  { title: "我闹你笑", date: "MEMORY 27 · FUNNY FACES", image: "assets/memories/memory27.webp", story: "喜欢做怪表情的我和冷漠的你。" },
  { title: "你陪我过的生日", date: "MEMORY 28 · MY FIRST BIRTHDAY WITH YOU", image: "assets/memories/memory28.webp", story: "你陪我过的第一个生日！" },
  { title: "欧巴？才不是", date: "MEMORY 29 · A FUNNY CAPTION", image: "assets/memories/memory29.webp", story: "和韩国欧巴的合照？！（bushi）" },
  { title: "靠在一起", date: "MEMORY 30 · CLOSE TO YOU", image: "assets/memories/memory30.webp", story: "贴贴照。" },
  { title: "陪我追星的你", date: "MEMORY 31 · MY FAVORITE COMPANION", image: "assets/memories/memory31.webp", story: "陪我追星的你。" },
  { title: "在出站口等你", date: "MEMORY 32 · PICKING YOU UP", image: "assets/memories/memory32.webp", story: "去高铁站接你呀！" },
  { title: "终于见面了", date: "MEMORY 33 · NATIONAL DAY", image: "assets/memories/memory33.webp", story: "开学后就没有再见面了……不容易，终于在国庆见上了。" },
  { title: "异地三个月，还是很想你", date: "MEMORY 34 · THREE MONTHS APART", image: "assets/memories/memory34.webp", story: "长达三个月的异地恋，哼！想你。" }
];

const palette = [
  ["#e4b7ad", "#a8635d"],
  ["#e6d596", "#b89a58"],
  ["#bbc9cf", "#718791"],
  ["#c1d6c8", "#789583"],
  ["#dfc8be", "#ad7e73"],
  ["#c8c4d8", "#7d7899"],
  ["#ebdfaf", "#b49c65"],
  ["#c3d6df", "#708c9c"],
  ["#d8c9a8", "#9a7b58"]
];

const tileSymbols = ["✦", "♡", "☾", "❀", "◌", "∞", "✧", "⌁", "☁"];
const heartRows = [".##.##.", "#######", "#######", "#######", ".#####.", "..###..", "...#..."];
const heartSlots = [];
heartRows.forEach((row, rowIndex) => {
  [...row].forEach((cell, colIndex) => {
    if (cell === "#") heartSlots.push({ row: rowIndex + 1, col: colIndex + 1 });
  });
});

const heartGrid = $("#heartGrid");
const heartUniverse = $("#heartUniverse");
const memoryDialog = $("#memoryDialog");
const memoryImage = $("#memoryImage");
const memoryArtLarge = $("#memoryArtLarge");
const memoryArtIcon = $("#memoryArtIcon");
const memoryDialogTitle = $("#memoryDialogTitle");
const memoryDialogDate = $("#memoryDialogDate");
const memoryStory = $("#memoryStory");
const memorySaveState = $("#memorySaveState");
let currentMemoryId = null;
let heartAnimationTimer = 0;
let heartScatterTimer = 0;
let heartReturnTimer = 0;
let openedMemoryIds = new Set(readStorage(STORAGE.openedMemories, []));

const stories = readStorage(STORAGE.stories, {});

function seededOffset(index, salt) {
  const value = Math.sin(index * 91.7 + salt * 17.3) * 10000;
  return value - Math.floor(value);
}

function createMemoryTiles() {
  if (heartGrid.children.length) return;

  memoryData.slice(0, heartSlots.length).forEach((memory, index) => {
    const slot = heartSlots[index];
    const colors = palette[index % palette.length];
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "memory-tile";
    tile.style.gridRow = slot.row;
    tile.style.gridColumn = slot.col;
    tile.style.setProperty("--c1", colors[0]);
    tile.style.setProperty("--c2", colors[1]);
    tile.style.setProperty("--dx", `${(seededOffset(index, 1) - 0.5) * 520}px`);
    tile.style.setProperty("--dy", `${(seededOffset(index, 2) - 0.5) * 360}px`);
    tile.style.setProperty("--dr", `${(seededOffset(index, 3) - 0.5) * 50}deg`);
    tile.style.setProperty("--dx2", `${(seededOffset(index, 4) - 0.5) * 80}px`);
    tile.style.setProperty("--dy2", `${(seededOffset(index, 5) - 0.5) * 105}px`);
    tile.style.setProperty("--dr2", `${(seededOffset(index, 6) - 0.5) * 18}deg`);
    tile.style.setProperty("--delay", String(index * 38));
    tile.dataset.symbol = tileSymbols[index % tileSymbols.length];
    tile.dataset.memoryId = String(index);
    tile.setAttribute("aria-label", `打开记忆方块：${memory.title}`);
    if (openedMemoryIds.has(String(index))) tile.classList.add("is-opened");

    const lid = document.createElement("span");
    lid.className = "blindbox-lid";
    const number = document.createElement("span");
    number.className = "blindbox-number";
    number.textContent = `MEMORY ${String(index + 1).padStart(2, "0")}`;
    const heart = document.createElement("span");
    heart.className = "blindbox-heart";
    heart.textContent = tileSymbols[index % tileSymbols.length];
    const hint = document.createElement("small");
    hint.textContent = "点开看看";
    lid.append(number, heart, hint);
    tile.append(lid);

    if (memory.image) {
      const image = document.createElement("img");
      image.src = memory.image;
      image.alt = memory.title;
      image.loading = "lazy";
      tile.classList.add("has-photo");
      tile.append(image);
    }

    tile.addEventListener("click", () => openMemory(index));
    heartGrid.append(tile);
  });
}

function startHeartAnimation() {
  createMemoryTiles();
  window.clearTimeout(heartAnimationTimer);
  window.clearTimeout(heartScatterTimer);
  window.clearTimeout(heartReturnTimer);
  heartUniverse.classList.remove("is-assembling", "is-scattered", "is-waiting");
  $("#memoryTip").textContent = "爱心正在排队……";
  void heartUniverse.offsetWidth;

  heartAnimationTimer = window.setTimeout(() => {
    heartUniverse.classList.add("is-assembling");
  }, 180);

  heartScatterTimer = window.setTimeout(() => {
    heartUniverse.classList.add("is-scattered");
    heartUniverse.classList.remove("is-waiting");
    $("#memoryTip").textContent = "星星散开啦";
  }, 2350);

  heartReturnTimer = window.setTimeout(() => {
    heartUniverse.classList.remove("is-scattered");
    heartUniverse.classList.add("is-waiting");
    updateBlindboxProgress();
    if (openedMemoryIds.size < memoryData.length) {
      $("#memoryTip").textContent = "爱心重新排好了，选一个盲盒拆开吧";
    }
  }, 3450);
}

function updateBlindboxProgress() {
  const completed = openedMemoryIds.size === memoryData.length;
  heartUniverse.classList.toggle("is-complete", completed);
  if (completed) {
    $("#memoryTip").textContent = "34 个盲盒都拆开啦，这一年已经被我们完整收藏";
  }
}

function openMemory(index) {
  const memory = memoryData[index];
  const colors = palette[index % palette.length];
  currentMemoryId = String(index);

  memoryDialogTitle.textContent = memory.title;
  memoryDialogDate.textContent = memory.date;
  memoryStory.value = stories[currentMemoryId] ?? memory.story ?? "";
  memorySaveState.textContent = stories[currentMemoryId] ? "已经收好啦" : "写下来，会自动保存";
  memoryArtLarge.style.setProperty("--c1", colors[0]);
  memoryArtLarge.style.setProperty("--c2", colors[1]);
  memoryArtIcon.textContent = tileSymbols[index % tileSymbols.length];

  if (memory.image) {
    memoryImage.hidden = false;
    memoryImage.src = memory.image;
    memoryImage.alt = memory.title;
    memoryArtLarge.hidden = true;
  } else {
    memoryImage.hidden = true;
    memoryImage.removeAttribute("src");
    memoryArtLarge.hidden = false;
  }

  openedMemoryIds.add(String(index));
  writeStorage(STORAGE.openedMemories, [...openedMemoryIds]);
  $(`.memory-tile[data-memory-id="${index}"]`).classList.add("is-opened");
  updateBlindboxProgress();
  memoryDialog.showModal();
  window.setTimeout(() => memoryStory.focus({ preventScroll: true }), 260);
}

function saveCurrentStory(quiet = false) {
  if (currentMemoryId === null) return;
  const text = memoryStory.value.trim();
  if (text) {
    stories[currentMemoryId] = text;
  } else {
    delete stories[currentMemoryId];
  }
  writeStorage(STORAGE.stories, stories);
  memorySaveState.textContent = text ? "已经收好啦" : "这里还留着空格";
  if (!quiet) showToast(text ? "这段故事已经收好啦 ♡" : "故事先留白，也很好。");
}

$("#saveMemoryStory").addEventListener("click", () => saveCurrentStory());
memoryStory.addEventListener("input", () => {
  memorySaveState.textContent = "正在写……";
  window.clearTimeout(memoryStory._saveTimer);
  memoryStory._saveTimer = window.setTimeout(() => saveCurrentStory(true), 700);
});

$("#shuffleHeart").addEventListener("click", () => {
  startHeartAnimation();
  showToast("星星散开以后，爱心会自己按顺序回来。");
});

$("#randomMemory").addEventListener("click", () => {
  const index = Math.floor(Math.random() * memoryData.length);
  openMemory(index);
});

$("#toTree").addEventListener("click", () => goToScene("treeScene"));

/* Dialogue helpers */
$$("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => {
    const dialog = document.getElementById(button.dataset.closeDialog);
    if (dialog?.open) dialog.close();
  });
});

$$("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

/* Letter and wishes */
const treeLetter = $("#treeLetter");
const letterDialog = $("#letterDialog");
const letterText = $("#letterText");
const addHeartButton = $("#addHeartButton");
const addHeartDialog = $("#addHeartDialog");
const newHeartText = $("#newHeartText");
const heartCharCount = $("#heartCharCount");
const saveHeartButton = $("#saveHeartButton");
const readHeartDialog = $("#readHeartDialog");
const readHeartText = $("#readHeartText");
const readHeartDate = $("#readHeartDate");
const heartNotesLayer = $("#heartNotesLayer");
const heartCount = $("#heartCount");

const DEFAULT_LETTER = `一切的遇见都是美好的。

在这一年里，虽然我们经历过无数次的吵架，但我们也无数次地和好，学会包容对方。我们一起走过了好多路，陪伴着对方度过最艰难的时候。

我们还要一起携手度过100个一年呀！

爱你，小宝！`;

let hearts = readStorage(STORAGE.hearts, []);
try {
  localStorage.removeItem("our-anniversary-letter-v1");
  localStorage.removeItem("our-anniversary-letter-v2");
} catch {
  // Keep the page usable when local storage is blocked.
}
const storedLetter = readStorage(STORAGE.letter, "");
let letterValue =
  typeof storedLetter === "string" && storedLetter.trim()
    ? storedLetter
    : DEFAULT_LETTER;
letterText.value = letterValue;

treeLetter.addEventListener("click", () => {
  letterDialog.showModal();
  window.setTimeout(() => letterText.focus({ preventScroll: true }), 280);
});

letterText.addEventListener("input", () => {
  letterValue = letterText.value;
  window.clearTimeout(letterText._saveTimer);
  letterText._saveTimer = window.setTimeout(() => {
    writeStorage(STORAGE.letter, letterValue);
  }, 550);
});

addHeartButton.addEventListener("click", () => {
  newHeartText.value = "";
  heartCharCount.textContent = "0";
  addHeartDialog.showModal();
  window.setTimeout(() => newHeartText.focus({ preventScroll: true }), 220);
});

newHeartText.addEventListener("input", () => {
  heartCharCount.textContent = String(newHeartText.value.length);
});

function noteDate(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "写在我们的一周年";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(date);
}

function heartPosition(index, total) {
  const fixed = [
    [28, 30], [41, 24], [59, 23], [72, 30],
    [20, 39], [34, 40], [66, 39], [81, 42],
    [25, 49], [46, 46], [58, 49], [75, 50]
  ];
  if (index < fixed.length) {
    return { left: fixed[index][0], top: fixed[index][1] };
  }
  const angle = index * 2.399963229728653;
  const layer = 16 + (index % 8) * 2.1;
  return {
    left: 50 + Math.cos(angle) * layer,
    top: 38 + Math.sin(angle) * layer * 0.55
  };
}

function openHeartNote(note) {
  readHeartText.textContent = note.text;
  readHeartDate.textContent = noteDate(note.date);
  readHeartDialog.showModal();
}

function renderHearts({ newId = null } = {}) {
  heartNotesLayer.replaceChildren();
  hearts.forEach((note, index) => {
    const position = heartPosition(index, hearts.length);
    const heart = document.createElement("button");
    heart.type = "button";
    heart.className = "hanging-heart";
    heart.textContent = "♥";
    heart.style.left = `${position.left}%`;
    heart.style.top = `${position.top}%`;
    heart.style.animationDelay = `${-(index % 8) * 0.46}s`;
    heart.style.scale = hearts.length > 18 ? "0.82" : "1";
    heart.setAttribute("aria-label", `读一颗心：${note.text.slice(0, 24)}`);
    if (newId === note.id) heart.classList.add("is-new");
    heart.addEventListener("click", () => openHeartNote(note));
    heartNotesLayer.append(heart);
  });

  heartCount.textContent = hearts.length
    ? `树上已经有 ${hearts.length} 颗你的心`
    : "树上还在等你的第一颗心";
}

saveHeartButton.addEventListener("click", () => {
  const text = newHeartText.value.trim();
  if (!text) {
    showToast("先写一句话，再把它挂上去呀。");
    newHeartText.focus();
    return;
  }

  const note = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    text,
    date: new Date().toISOString()
  };
  hearts.push(note);
  writeStorage(STORAGE.hearts, hearts);
  addHeartDialog.close();
  renderHearts({ newId: note.id });
  showToast("挂好啦，这颗心会一直在这里 ♡");
});

/* Tree final scene */
const treeStage = $("#treeStage");
const petalLayer = $("#petalLayer");

function scatterPetals(count = 14) {
  for (let index = 0; index < count; index += 1) {
    const petal = document.createElement("span");
    petal.className = "falling-petal";
    petal.style.left = `${12 + Math.random() * 76}%`;
    petal.style.top = `${18 + Math.random() * 26}%`;
    petal.style.setProperty("--petal-x", `${(Math.random() - 0.5) * 150}px`);
    petal.style.animationDelay = `${Math.random() * 0.35}s`;
    petal.style.animationDuration = `${2.1 + Math.random() * 1.4}s`;
    petalLayer.append(petal);
    window.setTimeout(() => petal.remove(), 3800);
  }
}

treeStage.addEventListener("click", (event) => {
  if (event.target.closest("button")) return;
  scatterPetals();
});

$("#shakeTreeButton").addEventListener("click", () => {
  treeStage.classList.remove("is-shaking");
  void treeStage.offsetWidth;
  treeStage.classList.add("is-shaking");
  scatterPetals(22);
  window.setTimeout(() => treeStage.classList.remove("is-shaking"), 1400);
});

$("#toFinale").addEventListener("click", () => goToScene("finaleScene"));

/* Final scene: fireworks launch from the bottom and burst in sequence. */
const finaleSky = $("#finaleSky");
const fireworkLayer = $("#fireworkLayer");
const fireworkColors = ["#f2c786", "#e2a39c", "#bfd0d8", "#bad2c7", "#e9dba8"];
let finaleLaunchTimer = 0;
let fireworkCount = 0;
let finaleLeadTimers = [];

function createFireworkBurst(x, y) {
  const firework = document.createElement("span");
  firework.className = "firework";
  firework.style.left = `${x}px`;
  firework.style.top = `${y}px`;
  firework.style.setProperty("--firework-color", fireworkColors[fireworkCount % fireworkColors.length]);
  firework.style.setProperty("--firework-distance", `${54 + Math.random() * 58}px`);
  for (let index = 0; index < 18; index += 1) {
    const particle = document.createElement("i");
    particle.style.setProperty("--angle", `${(360 / 18) * index}deg`);
    particle.style.animationDelay = `${Math.random() * 0.08}s`;
    firework.append(particle);
  }
  fireworkLayer.append(firework);
  fireworkCount += 1;
  window.setTimeout(() => firework.remove(), 1750);
}

function launchFirework(targetX, targetY) {
  const rect = finaleSky.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = Number.isFinite(targetX)
    ? Math.max(60, Math.min(rect.width - 60, targetX - rect.left))
    : rect.width * (0.17 + Math.random() * 0.66);
  const y = Number.isFinite(targetY)
    ? Math.max(45, Math.min(rect.height * 0.48, targetY - rect.top))
    : rect.height * (0.13 + Math.random() * 0.28);
  const startY = rect.height * 0.79;
  const rise = Math.max(80, startY - y);

  const rocket = document.createElement("span");
  rocket.className = "firework-rocket";
  rocket.style.left = `${x}px`;
  rocket.style.top = `${startY}px`;
  rocket.style.setProperty("--rise", `${rise}px`);
  rocket.style.setProperty("--rocket-color", fireworkColors[fireworkCount % fireworkColors.length]);
  fireworkLayer.append(rocket);

  window.setTimeout(() => {
    rocket.remove();
    createFireworkBurst(x, y);
  }, 820);
}

function startFinaleShow() {
  stopFinaleShow();
  finaleLeadTimers.push(window.setTimeout(() => launchFirework(), 120));
  finaleLeadTimers.push(window.setTimeout(() => launchFirework(), 760));
  finaleLaunchTimer = window.setInterval(() => launchFirework(), 1350);
}

function stopFinaleShow() {
  window.clearInterval(finaleLaunchTimer);
  finaleLeadTimers.forEach((timer) => window.clearTimeout(timer));
  finaleLeadTimers = [];
  finaleLaunchTimer = 0;
  if (fireworkLayer) fireworkLayer.replaceChildren();
}

finaleSky.addEventListener("click", (event) => {
  launchFirework(event.clientX, event.clientY);
});

finaleSky.addEventListener("keydown", (event) => {
  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    launchFirework();
  }
});

/* Start */
createMemoryTiles();
renderHearts();
updateBlindboxProgress();

const initialScene = window.location.hash.slice(1);
if (sceneOrder.includes(initialScene)) {
  goToScene(initialScene, { preserveScroll: true, updateHash: false });
} else {
  goToScene("openingScene", { preserveScroll: true, updateHash: false });
}

tryPlayMusic({ quiet: true });

