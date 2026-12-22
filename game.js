'use strict';

const canvas = document.querySelector('#game-canvas');
const context = canvas.getContext('2d');

const waveValue = document.querySelector('#wave-value');
const creditsValue = document.querySelector('#credits-value');
const killsValue = document.querySelector('#kills-value');
const gunLevelText = document.querySelector('#gun-level');
const xpText = document.querySelector('#xp-text');
const xpFill = document.querySelector('#xp-fill');
const healthText = document.querySelector('#health-text');
const healthFill = document.querySelector('#health-fill');
const healthTrack = document.querySelector('#health-track');
const pauseButton = document.querySelector('#pause-button');
const menuOverlay = document.querySelector('#menu-overlay');
const pauseOverlay = document.querySelector('#pause-overlay');
const upgradeOverlay = document.querySelector('#upgrade-overlay');
const gameoverOverlay = document.querySelector('#gameover-overlay');
const upgradeCredits = document.querySelector('#upgrade-credits');
const upgradeEyebrow = document.querySelector('#upgrade-eyebrow');
const upgradeMessage = document.querySelector('#upgrade-message');
const nextWaveButton = document.querySelector('#next-wave-button');
const pauseArmoryButton = document.querySelector('#pause-armory-button');
const repairCostText = document.querySelector('#repair-cost');
const repairButton = document.querySelector('#repair-button');
const skillLayout = document.querySelector('#skill-layout');
const projectileBranches = document.querySelector('#projectile-branches');
const laserBranches = document.querySelector('#laser-branches');
const weaponGrid = document.querySelector('#weapon-grid');
const currentWeaponText = document.querySelector('#current-weapon');
const footerWeaponText = document.querySelector('#footer-weapon');
const fpsReadout = document.querySelector('#fps-readout');
const weaponsPanel = document.querySelector('#weapons-panel');
const elementsPanel = document.querySelector('#elements-panel');
const skillsPanel = document.querySelector('#skills-panel');
const elementGrid = document.querySelector('#element-grid');
const currentElementText = document.querySelector('#current-element');
const footerElementText = document.querySelector('#footer-element');
const armoryTabs = [...document.querySelectorAll('[data-armory-tab]')];
const statsElements = {
  weapon: document.querySelector('#stats-weapon'),
  damage: document.querySelector('#stats-damage'),
  fireRate: document.querySelector('#stats-fire-rate'),
  critChance: document.querySelector('#stats-crit-chance'),
  critAmount: document.querySelector('#stats-crit-amount'),
  element: document.querySelector('#stats-element'),
  splitShot: document.querySelector('#stats-split-shot'),
  bounce: document.querySelector('#stats-bounce'),
  bounceRange: document.querySelector('#stats-bounce-range'),
  explosive: document.querySelector('#stats-explosive'),
  distance: document.querySelector('#stats-distance'),
  gunBonus: document.querySelector('#stats-gun-bonus'),
  maxHealth: document.querySelector('#stats-max-health'),
  shield: document.querySelector('#stats-shield'),
  resistance: document.querySelector('#stats-resistance'),
  waveRepair: document.querySelector('#stats-wave-repair')
};

const BASE_HEALTH = 100;
const MAX_GUN_LEVEL = 100;
const PIXELS_PER_METER = 100;
const GOLD_REWARD_MULTIPLIER = 0.75;
const BASE_BOUNCE_RANGE = 140;
const BOUNCE_RANGE_PER_RANK = 30;
const BOUNCE_DAMAGE_MULTIPLIER = 0.6;
const CRIT_CHANCE_PER_RANK = 0.03;
const BASE_CRIT_DAMAGE_MULTIPLIER = 1.5;
const CRIT_DAMAGE_PER_RANK = 0.25;
const EXPLOSIVE_ROUNDS_RADIUS = 50;
const EXPLOSIVE_DAMAGE_PER_RANK = 0.1;
const ELEMENT_UNLOCK_COST = 10000;
const SKILL_RANKS_PER_BRANCH = 10;
const SHIELD_CAPACITY_PER_RANK = 25;
const SHIELD_REGEN_PER_RANK = 3;
const SHIELD_REGEN_DELAY = 3; // seconds without a base hit before the shield reboots
const SHIELD_DEFLECT_PER_RANK = 0.04;
const SHIELD_RX = 158; // stop boundary of the shield bubble (x half-axis)
const SHIELD_RY = 85;  // stop boundary of the shield bubble (y half-axis)
const SHIELD_CONTACT_MARGIN = 4;
const THORNS_DAMAGE_PER_RANK = 12;
const BULWARK_REDUCTION_PER_RANK = 0.05;
const SIDE_TURRET_RANGE = 420;
const SIDE_TURRET_COOLDOWN = 1.1;
const SIDE_TOWER_COST = 5000;
const skillRankNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

// ---- Player options ----------------------------------------------------------
// Every option has an immediate effect, is saved per device, and works with
// the keyboard shortcuts (M still toggles sound at any time).

const SETTINGS_STORE_KEY = 'pgd-settings';
const settings = {
  sound: true,
  showBaseBar: true,
  enemyHealthBars: true,
  screenShake: true,
  aimGuide: false,
  showFps: false
};
try {
  Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_STORE_KEY) || '{}'));
} catch {
  // Corrupt or unavailable storage: fall back to the defaults.
}
function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_STORE_KEY, JSON.stringify(settings));
  } catch {
    // Private mode simply does not persist the choices.
  }
}

// ---- Sound effects ----------------------------------------------------------
// All effects are synthesized with the Web Audio API, so the game stays free
// of external audio assets: nothing extra to download, cache, or sandbox.

const gameAudio = (() => {
  let audioContext = null;
  let masterGain = null;
  let noiseBuffer = null;
  let muted = false;
  let lastLaserSound = 0;

  function ensure() {
    if (muted) return null;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioContext) {
      audioContext = new AudioContextClass();
      masterGain = audioContext.createGain();
      masterGain.gain.value = 0.3;
      masterGain.connect(audioContext.destination);
      const sampleCount = Math.ceil(audioContext.sampleRate * 0.5);
      noiseBuffer = audioContext.createBuffer(1, sampleCount, audioContext.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let index = 0; index < sampleCount; index += 1) samples[index] = Math.random() * 2 - 1;
    }
    if (audioContext.state === 'suspended') audioContext.resume();
    return audioContext;
  }

  function tone({ kind, from, to, duration, volume, delay = 0 }) {
    const audio = ensure();
    if (!audio) return;
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator();
    osc.type = kind;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
    const envelope = audio.createGain();
    envelope.gain.setValueAtTime(volume, start);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(envelope);
    envelope.connect(masterGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function noise({ duration, volume, filter, from, to, quality = 1, delay = 0 }) {
    const audio = ensure();
    if (!audio || !noiseBuffer) return;
    const start = audio.currentTime + delay;
    const source = audio.createBufferSource();
    source.buffer = noiseBuffer;
    const shaping = audio.createBiquadFilter();
    shaping.type = filter;
    shaping.frequency.setValueAtTime(from, start);
    if (to) shaping.frequency.exponentialRampToValueAtTime(to, start + duration);
    shaping.Q.value = quality;
    const envelope = audio.createGain();
    envelope.gain.setValueAtTime(volume, start);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(shaping);
    shaping.connect(envelope);
    envelope.connect(masterGain);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  const weaponSounds = {
    rifle() {
      noise({ duration: 0.12, volume: 0.5, filter: 'bandpass', from: 1800, to: 500, quality: 0.8 });
      tone({ kind: 'triangle', from: 150, to: 55, duration: 0.1, volume: 0.3 });
    },
    machinegun() {
      noise({ duration: 0.07, volume: 0.35, filter: 'bandpass', from: 2400, to: 900, quality: 0.7 });
      tone({ kind: 'square', from: 190, to: 95, duration: 0.05, volume: 0.16 });
    },
    cannon() {
      tone({ kind: 'sine', from: 110, to: 38, duration: 0.4, volume: 0.5 });
      noise({ duration: 0.3, volume: 0.4, filter: 'lowpass', from: 700, to: 150 });
    },
    sniper() {
      noise({ duration: 0.06, volume: 0.5, filter: 'highpass', from: 2500 });
      tone({ kind: 'triangle', from: 240, to: 70, duration: 0.16, volume: 0.3 });
    },
    laser() {
      tone({ kind: 'sawtooth', from: 950, to: 180, duration: 0.2, volume: 0.2 });
      tone({ kind: 'sine', from: 1500, to: 420, duration: 0.1, volume: 0.12, delay: 0.01 });
    }
  };

  return {
    playShot(weaponId) {
      ensure();
      weaponSounds[weaponId]?.();
    },
    playLaser() {
      // The laser fires continuously, so its zap is retried at a fixed rate
      // rather than once per frame.
      const now = performance.now();
      if (now - lastLaserSound < 220) return;
      lastLaserSound = now;
      ensure();
      weaponSounds.laser();
    },
    playDeath(enemy) {
      ensure();
      const boss = enemy.type === 'boss' || enemy.type === 'tank';
      const mini = enemy.type === 'mini';
      const volume = boss ? 0.55 : mini ? 0.16 : 0.32;
      const duration = boss ? 0.34 : 0.2;
      const basePitch = boss ? 150 : mini ? 480 : 320;
      noise({ duration, volume: volume * 0.9, filter: 'lowpass', from: 1200, to: 180 });
      tone({
        kind: 'triangle',
        from: basePitch * (0.9 + Math.random() * 0.25),
        to: 60,
        duration,
        volume
      });
    },
    toggleMute() {
      muted = !muted;
      if (muted && masterGain) {
        masterGain.gain.setValueAtTime(0, audioContext.currentTime);
      } else if (!muted && masterGain) {
        masterGain.gain.setValueAtTime(0.3, audioContext.currentTime);
      }
      return muted;
    },
    setMuted(value) {
      if (muted !== value) this.toggleMute();
    }
  };
})();

function defineSkillBranch(idPrefix, tree, branch, stat, name, description) {
  return Array.from({ length: SKILL_RANKS_PER_BRANCH }, (_, index) => {
    const rank = index + 1;
    return {
      id: `${idPrefix}-${rank}`,
      tree,
      branch,
      stat,
      rank,
      name: `${name} ${skillRankNumerals[index]}`,
      description,
      cost: rank === 1 ? 75 : rank * 200
    };
  });
}

const skillDefinitions = [
  // Gunnery: 5 branches with 10 ranks each
  ...defineSkillBranch('gun-damage', 'gun', 'Damage', 'damage', 'High-Caliber', '+1 bullet damage'),
  ...defineSkillBranch('gun-rate', 'gun', 'Fire rate', 'rate', 'Rapid Fire', '+0.6 base shots / second'),
  ...defineSkillBranch('gun-single', 'gun', 'Single shot', 'singleShot', 'Focused Shot', '+50% damage, -20% fire rate, no splitting'),
  ...defineSkillBranch('gun-crit-chance', 'gun', 'Crit chance', 'critChance', 'Crit Chance', '+3% critical chance'),
  ...defineSkillBranch('gun-crit-amount', 'gun', 'Crit amount', 'critAmount', 'Crit Amount', '+25% critical damage'),

  // Base: 2 branches with 10 ranks each
  ...defineSkillBranch('base-plating', 'base', 'Plating', 'plating', 'Reinforced', '+20 base max health'),
  ...defineSkillBranch('base-engineering', 'base', 'Engineering', 'engineering', 'Engineering', '+6 base wave repair, +8% resist'),

  // Shield tech: 3 branches with 10 ranks each
  ...defineSkillBranch('shield-capacity', 'shield', 'Shield capacity', 'shieldCap', 'Aegis Core', '+25 shield capacity'),
  ...defineSkillBranch('shield-recharge', 'shield', 'Recharge', 'shieldRecharge', 'Reboot Pulse', '+3 shield regen / second after a hit'),
  ...defineSkillBranch('shield-deflect', 'shield', 'Deflection', 'shieldDeflect', 'Deflector', '+4% damage resistance while the shield holds'),
  ...defineSkillBranch('shield-thorns', 'shield', 'Thorns', 'thorns', 'Spiked Plating', '+12 damage reflected to attackers'),
  ...defineSkillBranch('shield-bulwark', 'shield', 'Damage reduction', 'bulwark', 'Bulwark', '+5% damage resistance'),

  // Projectile tech: 5 branches with 10 ranks each
  ...defineSkillBranch('projectile-multi', 'projectile', 'Split shot', 'multishot', 'Split Shot', '+1 projectile per split'),
  ...defineSkillBranch('projectile-bounce', 'projectile', 'Bounce shot', 'bounce', 'Bounce Shot', '+1 enemy bounce; bounced hits deal 60% damage'),
  ...defineSkillBranch('projectile-bounce-range', 'projectile', 'Bounce range', 'bounceRange', 'Bounce Range', '+30 bounce range'),
  ...defineSkillBranch('projectile-explosive', 'projectile', 'Explosive rounds', 'explosiveRounds', 'Explosive Rounds', '50 px explosion; +10% splash damage'),
  ...defineSkillBranch('projectile-distance', 'projectile', 'Damage / meter', 'distance', 'Longshot', '+0.15% damage per meter'),

  // Laser tech: 2 branches with 10 ranks each
  ...defineSkillBranch('laser-penetration', 'laser', 'Penetration', 'laserPenetration', 'Phase Piercer', '+1 target per beam; 20% damage falloff'),
  ...defineSkillBranch('laser-multi', 'laser', 'Multi laser', 'multiLaser', 'Split Emitter', '+1 beam; secondary beams deal 45% damage')
];
const skillLevels = { damage: 0, rate: 0, singleShot: 0, critChance: 0, critAmount: 0, plating: 0, engineering: 0, shieldCap: 0, shieldRecharge: 0, shieldDeflect: 0, thorns: 0, bulwark: 0, multishot: 0, bounce: 0, bounceRange: 0, explosiveRounds: 0, distance: 0, laserPenetration: 0, multiLaser: 0 };
const weaponDefinitions = [
  { id: 'rifle', name: 'Rifle', icon: '●', cost: 0, requiredLevel: 1, description: 'Balanced single-shot rifle. Uses every projectile skill.', damageMultiplier: 1, rateMultiplier: 1, speed: 700, projectiles: 1, splash: 0, pierce: 1, radius: 4 },
  { id: 'cannon', name: 'Cannon', icon: '◉', cost: 100, requiredLevel: 5, description: 'Explosive splash damage and heavy shells, but slow firing.', damageMultiplier: 3.5, rateMultiplier: 0.38, speed: 520, projectiles: 1, splash: 70, pierce: 1, radius: 7 },
  { id: 'machinegun', name: 'Twin machine gun', icon: 'Ⅱ', cost: 200, requiredLevel: 15, description: 'Two barrels and rapid fire, with lower damage per bullet.', damageMultiplier: 0.55, rateMultiplier: 2.05, speed: 760, projectiles: 2, splash: 0, pierce: 1, radius: 3 },
  { id: 'sniper', name: 'Sniper', icon: '⌖', cost: 400, requiredLevel: 25, description: 'High damage and fast rounds that pierce up to three enemies.', damageMultiplier: 4.2, rateMultiplier: 0.3, speed: 1150, projectiles: 1, splash: 0, pierce: 3, radius: 3 },
  { id: 'laser', name: 'Laser', icon: '━', cost: 1000, requiredLevel: 50, description: 'Continuous instant beam. Gunnery skills boost it; projectile skills do not.', damagePerSecond: 5 }
];
const weaponMuzzleDistances = {
  rifle: 50,
  cannon: 59,
  machinegun: 57,
  sniper: 75,
  laser: 62
};
const elementDefinitions = [
  {
    id: 'fire',
    name: 'Fire',
    icon: '▲',
    color: '#ff7a45',
    rgb: '255, 122, 69',
    core: '#fff2cf',
    tag: 'Damage over time',
    stat: 'Burn',
    cost: ELEMENT_UNLOCK_COST,
    description: 'Ignites enemies for 3 seconds, burning for 20% of hit damage each second.'
  },
  {
    id: 'ice',
    name: 'Ice',
    icon: '❄',
    color: '#7de7ff',
    rgb: '125, 231, 255',
    core: '#efffff',
    tag: 'Control + damage',
    stat: 'Cryo slow',
    cost: ELEMENT_UNLOCK_COST,
    description: 'Deals +15% hit damage and slows enemy movement by 35% for 2.5 seconds.'
  },
  {
    id: 'lightning',
    name: 'Lightning',
    icon: 'ϟ',
    color: '#c39aff',
    rgb: '195, 154, 255',
    core: '#f3e9ff',
    tag: 'Chain damage',
    stat: 'Chain',
    cost: ELEMENT_UNLOCK_COST,
    description: 'Deals +10% hit damage and arcs 45% damage to two nearby enemies. Locks Bounce Shot while attuned.'
  }
];
const NO_ELEMENT = {
  id: 'none',
  name: 'None',
  icon: '○',
  color: '#7cff4f',
  rgb: '124, 255, 79',
  core: '#e8ffd0',
  tag: 'No infusion',
  stat: 'None',
  cost: 0,
  description: 'No elemental infusion equipped.'
};
const weaponNodes = new Map();
const elementNodes = new Map();
const unlockedWeapons = new Set(['rifle']);
const unlockedElements = new Set();

let currentWeapon = 'rifle';
let currentElement = 'none';
let lightningArcs = [];
let lightningArcCooldown = 0;
let nextEnemyId = 1;
let laserBeam = null;
let width = 900;
let height = 560;
let pixelRatio = 1;
let stars = [];
let galaxyLayer = null;
const spaceBackdrop = new Image();
let spaceBackdropReady = false;
spaceBackdrop.addEventListener('load', () => {
  spaceBackdropReady = true;
  galaxyLayer = null;
});
spaceBackdrop.src = 'space-background.jpg';
let state = 'menu';
let wave = 1;
let credits = 0;
let kills = 0;
let gunLevel = 1;
let gunXP = 0;
let levelUpTimer = 0;
let bossSpawned = false;
let baseHealth = BASE_HEALTH;
let baseShield = 0;
let shieldRegenDelayTimer = 0;
let leftTurret = { aimAngle: Math.PI, cooldown: 0 };
let rightTurret = { aimAngle: 0, cooldown: 0 };
let turretBullets = [];
let leftTowerOwned = false;
let rightTowerOwned = false;
let enemies = [];
let pendingSplits = [];
let bullets = [];
let enemyProjectiles = [];
let particles = [];
let spawnRemaining = 0;
let spawnTimer = 0;
let fireCooldown = 0;
let gunRecoil = 0;
let firing = false;
let spaceFiring = false;
let screenShake = 0;
let lastTime = performance.now();

const player = { x: width / 2, y: height - 62, angle: -Math.PI / 2 };
const aim = { x: width / 2, y: 100 };

function resizeCanvas() {
  const rectangle = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = rectangle.width;
  height = rectangle.height;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  player.x = width / 2;
  player.y = height - 62;
  aim.x = width / 2;
  aim.y = Math.min(aim.y, player.y - 30);
  buildStarfield();
  galaxyLayer = null;
}

function equippedWeapon() {
  return weaponDefinitions.find((weapon) => weapon.id === currentWeapon);
}

function elementDefinition(elementId) {
  return elementDefinitions.find((element) => element.id === elementId) || null;
}

function activeElement() {
  return elementDefinition(currentElement) || NO_ELEMENT;
}

function hasElement(elementId) {
  return unlockedElements.has(elementId);
}

function effectiveBounceRank() {
  return currentElement === 'lightning' ? 0 : skillLevels.bounce;
}

function hexToRgba(hex, alpha) {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgba(${value >> 16}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

function xpRequired(level = gunLevel) {
  return 60 + (level - 1) * 45;
}

function gunLevelDamageMultiplier() {
  return 1 + (gunLevel - 1) * 0.03;
}

function gunLevelFireRateMultiplier() {
  return 1 + (gunLevel - 1) * 0.01;
}

function enemyStrengthScale() {
  const fiveWaveBonus = Math.floor(wave / 5) * 0.09;
  return 1 + (wave - 1) * 0.22 + (gunLevel - 1) * 0.05 + fiveWaveBonus;
}

function enemyRewardScale() {
  return 1 + (wave - 1) * 0.11 + (gunLevel - 1) * 0.05;
}

function splitShotRank() {
  return currentWeapon === 'machinegun' ? 0 : skillLevels.multishot;
}

function criticalChance() {
  return skillLevels.critChance * CRIT_CHANCE_PER_RANK;
}

function criticalDamageMultiplier() {
  return BASE_CRIT_DAMAGE_MULTIPLIER + skillLevels.critAmount * CRIT_DAMAGE_PER_RANK;
}

function explosiveRoundsDamage() {
  return skillLevels.explosiveRounds * EXPLOSIVE_DAMAGE_PER_RANK;
}

function bulletDamage() {
  const splitShotDamageMultiplier = skillLevels.singleShot > 0 ? 1 : 0.8 ** splitShotRank();
  const singleShotDamageMultiplier = 1 + skillLevels.singleShot * 0.5;
  return (1 + skillLevels.damage) * gunLevelDamageMultiplier() * (equippedWeapon().damageMultiplier || 1) * splitShotDamageMultiplier * singleShotDamageMultiplier;
}

function fireRate() {
  const skillScaling = 1 + (gunLevel - 1) * 0.01;
  return (4 + skillLevels.rate * 0.6 * skillScaling) * (equippedWeapon().rateMultiplier || 1) * gunLevelFireRateMultiplier() * (0.8 ** skillLevels.singleShot);
}

function skillEffectScale() {
  return 1 + (gunLevel - 1) * 0.03;
}

function laserDamagePerSecond() {
  return equippedWeapon().damagePerSecond * (1 + skillLevels.damage * 0.5) * gunLevelDamageMultiplier() * (1 + skillLevels.rate * 0.15);
}

function maxBaseHealth() {
  return Math.round(BASE_HEALTH + skillLevels.plating * 20 * skillEffectScale());
}

function maxShield() {
  return Math.round(skillLevels.shieldCap * SHIELD_CAPACITY_PER_RANK * skillEffectScale());
}

function shieldRegenRate() {
  return skillLevels.shieldRecharge * SHIELD_REGEN_PER_RANK * skillEffectScale();
}

function baseDamageReduction() {
  const deflect = baseShield > 0 ? skillLevels.shieldDeflect * SHIELD_DEFLECT_PER_RANK : 0;
  return Math.min(1, skillLevels.engineering * 0.08 + skillLevels.bulwark * BULWARK_REDUCTION_PER_RANK + deflect);
}

function waveRepairAmount() {
  return Math.round(skillLevels.engineering * 6 * skillEffectScale());
}

function gainExperience(amount) {
  if (gunLevel >= MAX_GUN_LEVEL) {
    gunXP = 0;
    updateHUD();
    return;
  }

  gunXP += amount;

  while (gunLevel < MAX_GUN_LEVEL && gunXP >= xpRequired()) {
    gunXP -= xpRequired();
    gunLevel += 1;
    levelUpTimer = 2.5;
  }

  if (gunLevel >= MAX_GUN_LEVEL) gunXP = 0;
  updateHUD();
}

function formatStatValue(value) {
  return String(Number(value.toFixed(2)));
}

function updateStatsWindow() {
  const laserEquipped = currentWeapon === 'laser';
  const splitRank = splitShotRank();
  statsElements.weapon.textContent = equippedWeapon().name;
  statsElements.damage.textContent = laserEquipped ? `${formatStatValue(laserDamagePerSecond())}/s` : formatStatValue(bulletDamage());
  statsElements.element.textContent = `${activeElement().name} · ${activeElement().stat}`;
  statsElements.element.style.color = activeElement().color;
  statsElements.fireRate.textContent = laserEquipped ? 'Continuous' : `${formatStatValue(fireRate())}/s`;
  statsElements.critChance.textContent = `${formatStatValue(criticalChance() * 100)}%`;
  statsElements.critAmount.textContent = `${formatStatValue(criticalDamageMultiplier() * 100)}%`;
  statsElements.splitShot.textContent = currentWeapon === 'machinegun' ? `Locked · Rank ${skillLevels.multishot}` : `Rank ${splitRank} · ${1 + splitRank} shot${splitRank > 0 ? 's' : ''}`;
  statsElements.bounce.textContent = currentElement === 'lightning'
    ? `Locked · Rank ${skillLevels.bounce}`
    : `Rank ${effectiveBounceRank()} · 60% damage`;
  statsElements.bounceRange.textContent = `${BASE_BOUNCE_RANGE + skillLevels.bounceRange * BOUNCE_RANGE_PER_RANK} px`;
  statsElements.explosive.textContent = skillLevels.explosiveRounds > 0 ? `${EXPLOSIVE_ROUNDS_RADIUS} px · ${formatStatValue(explosiveRoundsDamage() * 100)}%` : 'Off';
  statsElements.distance.textContent = `${formatStatValue(skillLevels.distance * 0.15)}%/m`;
  statsElements.gunBonus.textContent = `+${formatStatValue((gunLevelDamageMultiplier() - 1) * 100)}%`;
  statsElements.maxHealth.textContent = maxBaseHealth();
  statsElements.shield.textContent = maxShield() > 0
    ? `${Math.ceil(baseShield)} / ${maxShield()} · +${formatStatValue(skillLevels.shieldDeflect * SHIELD_DEFLECT_PER_RANK * 100)}% deflect`
    : 'None installed';
  statsElements.resistance.textContent = `${formatStatValue(baseDamageReduction() * 100)}%`;
  statsElements.waveRepair.textContent = waveRepairAmount();
}

function updateHUD() {
  waveValue.textContent = wave;
  creditsValue.textContent = credits;
  killsValue.textContent = kills;
  gunLevelText.textContent = gunLevel;
  const damageBonus = Math.round((gunLevelDamageMultiplier() - 1) * 1000) / 10;
  const fireRateBonus = Math.round((gunLevelFireRateMultiplier() - 1) * 10000) / 100;
  gunLevelText.title = `Level bonuses: +${damageBonus}% damage, +${fireRateBonus}% firing speed`;
  xpText.textContent = gunLevel >= MAX_GUN_LEVEL ? 'MAX LEVEL' : `${Math.floor(gunXP)} / ${xpRequired()} XP`;
  xpFill.style.width = gunLevel >= MAX_GUN_LEVEL ? '100%' : `${Math.min(100, gunXP / xpRequired() * 100)}%`;
  footerWeaponText.textContent = `${equippedWeapon().name} · Lv. ${gunLevel}`;
  footerElementText.textContent = activeElement().name;
  footerElementText.style.color = activeElement().color;
  healthText.textContent = `${Math.ceil(baseHealth)} / ${maxBaseHealth()}`;
  healthFill.style.width = `${baseHealth / maxBaseHealth() * 100}%`;
  healthFill.style.background = baseHealth <= 30 ? '#ff6b6b' : '#58d68d';
  healthTrack.hidden = !settings.showBaseBar;
  updateStatsWindow();
}

function hideOverlays() {
  menuOverlay.hidden = true;
  pauseOverlay.hidden = true;
  upgradeOverlay.hidden = true;
  gameoverOverlay.hidden = true;
  nextWaveButton.hidden = true;
}

function startGame() {
  wave = 1;
  credits = 0;
  kills = 0;
  gunLevel = 1;
  gunXP = 0;
  levelUpTimer = 0;
  bossSpawned = false;
  baseHealth = BASE_HEALTH;
  baseShield = 0;
  leftTurret = { aimAngle: Math.PI, cooldown: 0 };
  rightTurret = { aimAngle: 0, cooldown: 0 };
  turretBullets = [];
  leftTowerOwned = false;
  rightTowerOwned = false;
  currentWeapon = 'rifle';
  currentElement = 'none';
  lightningArcs = [];
  lightningArcCooldown = 0;
  unlockedWeapons.clear();
  unlockedWeapons.add('rifle');
  unlockedElements.clear();
  nextEnemyId = 1;
  laserBeam = null;
  for (const stat of Object.keys(skillLevels)) skillLevels[stat] = 0;
  enemies = [];
  pendingSplits = [];
  bullets = [];
  enemyProjectiles = [];
  particles = [];
  fireCooldown = 0;
  gunRecoil = 0;
  firing = false;
  spaceFiring = false;
  screenShake = 0;
  updateElementUI();
  hideOverlays();
  startWave(1);
  canvas.focus({ preventScroll: true });
}

function startWave(number) {
  wave = number;
  baseShield = maxShield();
  shieldRegenDelayTimer = 0;
  spawnRemaining = 4 + wave * 2;
  bossSpawned = false;
  spawnTimer = 0.6;
  fireCooldown = 0;
  gunRecoil = 0;
  laserBeam = null;
  enemyProjectiles = [];
  lightningArcs = [];
  lightningArcCooldown = 0;
  state = 'playing';
  hideOverlays();
  pauseButton.disabled = false;
  pauseButton.innerHTML = 'Pause <kbd>P</kbd>';
  updateHUD();
}

function scaleEnemy(enemy) {
  const strength = enemyStrengthScale();
  const rewards = enemyRewardScale();
  const miniStrengthMultiplier = enemy.type === 'mini' ? 0.5 : 1;
  const firstBossHealthMultiplier = enemy.type === 'boss' && wave === 5 ? 0.74 : 1;
  enemy.health = Math.ceil(enemy.health * strength * miniStrengthMultiplier * firstBossHealthMultiplier);
  enemy.maxHealth = enemy.health;
  enemy.damage = Math.ceil(enemy.damage * (1 + (wave - 1) * 0.05 + (gunLevel - 1) * 0.015) * miniStrengthMultiplier);
  enemy.reward = Math.round(enemy.reward * rewards * GOLD_REWARD_MULTIPLIER);
  enemy.experience = Math.round(enemy.experience * rewards);
  return enemy;
}

function createEnemy(type, x = 28 + Math.random() * Math.max(1, width - 56), y = -28) {
  const enemy = {
    id: nextEnemyId,
    x,
    y,
    type,
    health: 3 + Math.floor((wave - 1) / 3),
    maxHealth: 3 + Math.floor((wave - 1) / 3),
    radius: 14,
    speed: 46 + wave * 2.5,
    damage: 8,
    reward: 10,
    experience: 10,
    color: '#ff6b6b',
    abilityCooldown: 1.2,
    attackRange: 230,
    healPulse: 0,
    healTargetId: null,
    burnTime: 0,
    burnDamage: 0,
    slowTime: 0,
    shockTime: 0
  };

  if (type === 'fast') {
    enemy.health = 2 + Math.floor((wave - 1) / 4);
    enemy.radius = 10;
    enemy.speed = (88 + wave * 3) * 1.35;
    enemy.damage = 6;
    enemy.reward = 12;
    enemy.experience = 9;
    enemy.color = '#ffb454';
  } else if (type === 'tank') {
    enemy.health = 9 + wave * 2;
    enemy.radius = 21;
    enemy.speed = 30 + wave * 1.3;
    enemy.damage = 22;
    enemy.reward = 28;
    enemy.experience = 28;
    enemy.color = '#d94b4b';
  } else if (type === 'splitter') {
    enemy.health = 4 + Math.floor(wave / 2);
    enemy.radius = 17;
    enemy.speed = 43 + wave * 2;
    enemy.damage = 10;
    enemy.reward = 20;
    enemy.experience = 22;
    enemy.color = '#ff8c69';
  } else if (type === 'boss') {
    enemy.name = wave === 5 ? 'Butters' : 'Boss';
    enemy.health = 70 + wave * 16;
    enemy.radius = 34;
    enemy.speed = 22 + wave;
    enemy.damage = 35;
    enemy.reward = 100 + wave * 5;
    enemy.experience = 150 + wave * 10;
    enemy.color = '#ff3b3b';
  } else if (type === 'healer') {
    enemy.health = 7 + wave;
    enemy.radius = 16;
    enemy.speed = 38 + wave * 1.4;
    enemy.damage = 6;
    enemy.reward = 26;
    enemy.experience = 26;
    enemy.color = '#57d6a2';
    enemy.abilityCooldown = 1.4;
  } else if (type === 'shield') {
    enemy.health = 14 + wave * 3;
    enemy.radius = 19;
    enemy.speed = 30 + wave * 1.1;
    enemy.damage = 12;
    enemy.reward = 34;
    enemy.experience = 32;
    enemy.color = '#5b9ff5';
    enemy.shieldRadius = 110;
  } else if (type === 'ranged') {
    enemy.health = 5 + wave;
    enemy.radius = 14;
    enemy.speed = 42 + wave * 1.6;
    enemy.damage = 7;
    enemy.reward = 24;
    enemy.experience = 22;
    enemy.color = '#ba8cff';
    enemy.abilityCooldown = 1.2;
    enemy.attackRange = 250;
  } else if (type === 'mini') {
    enemy.health = 1;
    enemy.radius = 6;
    enemy.speed = 100 + wave * 3;
    enemy.damage = 2;
    enemy.reward = 2;
    enemy.experience = 3;
    enemy.color = '#ffc0a3';
  }

  return scaleEnemy(enemy);
}

function addEnemy(type, x, y) {
  const enemy = createEnemy(type, x, y);
  nextEnemyId += 1;
  enemies.push(enemy);
  return enemy;
}

function spawnEnemy() {
  const roll = Math.random();
  let type = 'standard';

  if (wave % 5 === 0 && !bossSpawned) {
    type = 'boss';
    bossSpawned = true;
  } else if (wave >= 10 && roll < 0.1) {
    type = 'healer';
  } else if (wave >= 15 && roll < 0.22) {
    type = 'shield';
  } else if (wave >= 5 && roll < 0.38) {
    type = 'ranged';
  } else if (wave >= 3 && roll < 0.52) {
    type = 'splitter';
  } else if (wave >= 20 && roll < 0.67) {
    type = 'tank';
  } else if (roll < 0.82) {
    type = 'fast';
  }

  addEnemy(type);
}

function spawnMiniEnemies(splitter) {
  for (let index = 0; index < 5; index += 1) {
    const angle = index / 5 * Math.PI * 2;
    addEnemy('mini', splitter.x + Math.cos(angle) * 10, splitter.y + Math.sin(angle) * 10);
  }
}

function addParticles(x, y, color, count = 6, speed = 90) {
  for (let index = 0; index < count; index += 1) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = speed * (0.35 + Math.random() * 0.65);
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: 0.25 + Math.random() * 0.25,
      maxLife: 0.5,
      color
    });
  }
}

function shoot() {
  const weapon = equippedWeapon();
  const singleShotActive = skillLevels.singleShot > 0;
  const twinBarrelsActive = weapon.id === 'machinegun';
  const splitRank = splitShotRank();
  const projectileCount = twinBarrelsActive ? weapon.projectiles : singleShotActive || splitRank > 0 ? 1 : weapon.projectiles;
  const muzzleDistance = weaponMuzzleDistances[currentWeapon];
  const muzzleX = player.x + Math.cos(player.angle) * muzzleDistance;
  const muzzleY = player.y + Math.sin(player.angle) * muzzleDistance;

  for (let index = 0; index < projectileCount; index += 1) {
    const offset = index - (projectileCount - 1) / 2;
    const angle = twinBarrelsActive ? player.angle : player.angle + offset * 0.12;
    const perpendicularOffset = twinBarrelsActive ? (index === 0 ? -7.5 : 7.5) : 0;
    const perpendicularX = Math.cos(player.angle + Math.PI / 2) * perpendicularOffset;
    const perpendicularY = Math.sin(player.angle + Math.PI / 2) * perpendicularOffset;
    const x = muzzleX + perpendicularX;
    const y = muzzleY + perpendicularY;
    if (twinBarrelsActive) addParticles(x, y, '#ffd166', 4, 45);
    const critical = Math.random() < criticalChance();

    bullets.push({
      x,
      y,
      previousX: x,
      previousY: y,
      vx: Math.cos(angle) * weapon.speed,
      vy: Math.sin(angle) * weapon.speed,
      radius: weapon.radius,
      damage: bulletDamage() * (critical ? criticalDamageMultiplier() : 1),
      critical,
      distanceTraveled: 0,
      bouncesRemaining: effectiveBounceRank(),
      bounceRange: BASE_BOUNCE_RANGE + skillLevels.bounceRange * BOUNCE_RANGE_PER_RANK,
      bounceCount: 0,
      hitsRemaining: weapon.pierce,
      splash: Math.max(weapon.splash, skillLevels.explosiveRounds > 0 ? EXPLOSIVE_ROUNDS_RADIUS : 0),
      splashDamageMultiplier: (weapon.splash > 0 ? 0.65 : 0) + explosiveRoundsDamage(),
      hitEnemyIds: [],
      kind: weapon.id,
      element: currentElement,
      splitCount: singleShotActive ? 0 : splitRank,
      splitDistance: 120
    });
  }

  fireCooldown = 1 / fireRate();
  gunRecoil = 1;
  gameAudio.playShot(currentWeapon);
  const muzzleColor = activeElement().color;
  if (!twinBarrelsActive) addParticles(muzzleX, muzzleY, muzzleColor, Math.min(6, projectileCount + 2), 45);
}

function splitBulletIfReady(index) {
  const bullet = bullets[index];
  if (!bullet || !bullet.splitCount || bullet.distanceTraveled < bullet.splitDistance) return false;

  const fragmentCount = bullet.splitCount + 1;
  const currentAngle = Math.atan2(bullet.vy, bullet.vx);
  const speed = Math.hypot(bullet.vx, bullet.vy);
  const fragments = [];

  for (let fragmentIndex = 0; fragmentIndex < fragmentCount; fragmentIndex += 1) {
    const offset = fragmentIndex - (fragmentCount - 1) / 2;
    const fragmentAngle = currentAngle + offset * 0.12;
    fragments.push({
      ...bullet,
      previousX: bullet.x,
      previousY: bullet.y,
      vx: Math.cos(fragmentAngle) * speed,
      vy: Math.sin(fragmentAngle) * speed,
      hitEnemyIds: [...bullet.hitEnemyIds],
      splitCount: 0
    });
  }

  bullets.splice(index, 1, ...fragments);
  addParticles(bullet.x, bullet.y, '#9fd9ff', 7, 65);
  return true;
}

function autoAim() {
  if (enemies.length === 0) return;
  const target = enemies.reduce((closest, enemy) => enemy.y > closest.y ? enemy : closest);
  aim.x = target.x;
  aim.y = target.y;
}

function pointSegmentDistanceSquared(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return (px - x1) ** 2 + (py - y1) ** 2;
  const position = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lengthSquared));
  return (px - (x1 + position * dx)) ** 2 + (py - (y1 + position * dy)) ** 2;
}

function projectileDamage(bullet) {
  const meters = bullet.distanceTraveled / PIXELS_PER_METER;
  const distanceBonus = Math.min(2, meters * skillLevels.distance * 0.0015);
  return bullet.damage * (1 + distanceBonus);
}

function findBounceTarget(bullet, hitEnemy) {
  const speed = Math.hypot(bullet.vx, bullet.vy);
  if (speed === 0) return null;
  const directionX = bullet.vx / speed;
  const directionY = bullet.vy / speed;
  let nearestTarget = null;
  let nearestDistance = Infinity;

  for (const candidate of enemies) {
    if (bullet.hitEnemyIds.includes(candidate.id)) continue;
    const dx = candidate.x - hitEnemy.x;
    const dy = candidate.y - hitEnemy.y;
    const distance = Math.hypot(dx, dy);
    const forwardDistance = dx * directionX + dy * directionY;
    if (distance === 0 || distance > bullet.bounceRange || forwardDistance <= 0 || distance >= nearestDistance) continue;
    nearestTarget = candidate;
    nearestDistance = distance;
  }

  return nearestTarget;
}

function bounceBulletToNextEnemy(bullet, hitEnemy) {
  if (bullet.bouncesRemaining <= 0) return false;
  const target = findBounceTarget(bullet, hitEnemy);
  if (!target) return false;

  const speed = Math.hypot(bullet.vx, bullet.vy);
  const dx = target.x - hitEnemy.x;
  const dy = target.y - hitEnemy.y;
  const distance = Math.hypot(dx, dy);
  bullet.x = hitEnemy.x;
  bullet.y = hitEnemy.y;
  bullet.previousX = hitEnemy.x;
  bullet.previousY = hitEnemy.y;
  bullet.vx = dx / distance * speed;
  bullet.vy = dy / distance * speed;
  bullet.bouncesRemaining -= 1;
  bullet.bounceCount += 1;
  addParticles(hitEnemy.x, hitEnemy.y, '#9fd9ff', 6, 70);
  return true;
}

function shieldProviderFor(enemy) {
  return enemies.find((candidate) => candidate.type === 'shield'
    && candidate.health > 0
    && Math.hypot(candidate.x - enemy.x, candidate.y - enemy.y) <= candidate.shieldRadius);
}

function updateHealer(enemy, deltaTime) {
  enemy.abilityCooldown -= deltaTime;
  enemy.healPulse = Math.max(0, enemy.healPulse - deltaTime);
  if (enemy.healPulse === 0) enemy.healTargetId = null;
  if (enemy.abilityCooldown > 0) return;

  const target = enemies
    .filter((ally) => ally.id !== enemy.id && ally.health < ally.maxHealth
      && Math.hypot(ally.x - enemy.x, ally.y - enemy.y) <= 160)
    .sort((first, second) => first.health / first.maxHealth - second.health / second.maxHealth)[0];

  if (!target) {
    enemy.abilityCooldown = 0.2;
    return;
  }

  const healing = Math.max(1, Math.ceil(target.maxHealth * 0.12));
  target.health = Math.min(target.maxHealth, target.health + healing);
  enemy.abilityCooldown = 2.4;
  enemy.healPulse = 0.45;
  enemy.healTargetId = target.id;
  addParticles(target.x, target.y, '#83ffc6', 7, 55);
}

function fireEnemyProjectile(enemy) {
  const targetX = width / 2;
  const targetY = height - 42;
  const dx = targetX - enemy.x;
  const dy = targetY - enemy.y;
  const distance = Math.max(1, Math.hypot(dx, dy));
  const speed = 250;

  enemyProjectiles.push({
    x: enemy.x,
    y: enemy.y,
    previousX: enemy.x,
    previousY: enemy.y,
    vx: dx / distance * speed,
    vy: dy / distance * speed,
    damage: enemy.damage,
    life: 4
  });
  addParticles(enemy.x, enemy.y, '#d7b8ff', 4, 40);
}

function updateEnemyProjectiles(deltaTime) {
  for (let index = enemyProjectiles.length - 1; index >= 0; index -= 1) {
    const projectile = enemyProjectiles[index];
    projectile.previousX = projectile.x;
    projectile.previousY = projectile.y;
    projectile.x += projectile.vx * deltaTime;
    projectile.y += projectile.vy * deltaTime;
    projectile.life -= deltaTime;

    const hitCenterX = projectile.x - width / 2;
    const hitCenterY = projectile.y - (height - 36);
    const hitShield = maxShield() > 0 && baseShield > 0
      && (hitCenterX / SHIELD_RX) ** 2 + (hitCenterY / SHIELD_RY) ** 2 <= 1;
    const reachedBase = hitShield
      || (projectile.y >= height - 58 && Math.abs(projectile.x - width / 2) <= 130);
    if (reachedBase) {
      enemyProjectiles.splice(index, 1);
      damageBase({ damage: projectile.damage }, projectile.x, projectile.y);
      if (state !== 'playing') return;
    } else if (projectile.life <= 0 || projectile.x < -40 || projectile.x > width + 40 || projectile.y > height + 40) {
      enemyProjectiles.splice(index, 1);
    }
  }
}

// Side weapon mounts: compact auto-turrets on the deck pods, one per side.
// They chip away at enemies on their own half and scale lightly with gun level.
function sideTurretDamage() {
  return 2 + (gunLevel - 1) * 0.5;
}

function updateSideTurrets(deltaTime) {
  const turretY = height - 18;
  const configs = [
    { turret: leftTurret, side: -1, owned: leftTowerOwned },
    { turret: rightTurret, side: 1, owned: rightTowerOwned }
  ];
  for (const config of configs) {
    const turret = config.turret;
    const side = config.side;
    const turretX = width / 2 + side * 95;
    let target = null;
    let targetDistance = SIDE_TURRET_RANGE;
    for (const enemy of enemies) {
      if ((enemy.x - turretX) * side < -enemy.radius) continue;
      const separation = Math.hypot(enemy.x - turretX, enemy.y - turretY);
      if (separation < targetDistance) {
        targetDistance = separation;
        target = enemy;
      }
    }
    if (target && config.owned) {
      const desired = Math.atan2(target.y - turretY, target.x - turretX);
      turret.aimAngle = desired;
      turret.cooldown -= deltaTime;
      if (turret.cooldown <= 0) {
        turret.cooldown = SIDE_TURRET_COOLDOWN;
        const speed = 520;
        const spreadX = Math.cos(turret.aimAngle + Math.PI / 2) * 4;
        const spreadY = Math.sin(turret.aimAngle + Math.PI / 2) * 4;
        for (const spread of [-1, 1]) {
          const muzzleX = turretX + Math.cos(desired) * 22 + spreadX * spread;
          const muzzleY = turretY + Math.sin(desired) * 22 + spreadY * spread;
          turretBullets.push({
            x: muzzleX,
            y: muzzleY,
            previousX: muzzleX,
            previousY: muzzleY,
            vx: Math.cos(desired) * speed,
            vy: Math.sin(desired) * speed,
            damage: sideTurretDamage(),
            life: 3
          });
          addParticles(muzzleX, muzzleY, '#7cff4f', 2, 34);
        }
      }
    } else {
      turret.cooldown = Math.max(0, turret.cooldown - deltaTime);
      const rest = side < 0 ? Math.PI : 0;
      const turn = ((rest - turret.aimAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      turret.aimAngle += turn * Math.min(1, deltaTime * 3);
    }
  }
}

function updateTurretBullets(deltaTime) {
  for (let index = turretBullets.length - 1; index >= 0; index -= 1) {
    const shot = turretBullets[index];
    shot.previousX = shot.x;
    shot.previousY = shot.y;
    shot.x += shot.vx * deltaTime;
    shot.y += shot.vy * deltaTime;
    shot.life -= deltaTime;

    let consumed = false;
    for (let enemyIndex = enemies.length - 1; enemyIndex >= 0; enemyIndex -= 1) {
      const enemy = enemies[enemyIndex];
      const hitDistanceSquared = pointSegmentDistanceSquared(
        enemy.x,
        enemy.y,
        shot.previousX,
        shot.previousY,
        shot.x,
        shot.y
      );
      if (hitDistanceSquared <= (enemy.radius + 3) ** 2) {
        enemy.health -= shot.damage;
        addParticles(shot.x, shot.y, '#7cff4f', 4, 55);
        if (enemy.health <= 0) defeatEnemy(enemyIndex, enemy);
        consumed = true;
        break;
      }
    }
    if (consumed || shot.life <= 0 || shot.x < -40 || shot.x > width + 40 || shot.y < -40 || shot.y > height + 40) {
      turretBullets.splice(index, 1);
    }
  }
}

function defeatEnemy(index, enemy) {
  if (!enemy || !enemies[index] || enemies[index].id !== enemy.id) return;

  enemies.splice(index, 1);
  credits += enemy.reward;
  kills += 1;
  gainExperience(enemy.experience);
  addParticles(enemy.x, enemy.y, enemy.color, 10, 115);
  gameAudio.playDeath(enemy);
  if (enemy.type === 'splitter') pendingSplits.push(enemy);
}

function triggerLightningChains(sourceEnemy, hitDamage) {
  const targets = enemies
    .filter((candidate) => candidate.id !== sourceEnemy.id && candidate.health > 0)
    .map((candidate) => ({
      enemy: candidate,
      distance: Math.hypot(candidate.x - sourceEnemy.x, candidate.y - sourceEnemy.y)
    }))
    .filter((target) => target.distance <= 175)
    .sort((first, second) => first.distance - second.distance)
    .slice(0, 2);

  let fromX = sourceEnemy.x;
  let fromY = sourceEnemy.y;
  for (const target of targets) {
    const targetX = target.enemy.x;
    const targetY = target.enemy.y;
    lightningArcs.push({ x1: fromX, y1: fromY, x2: targetX, y2: targetY, life: 0.18, maxLife: 0.18 });
    const targetIndex = enemies.findIndex((candidate) => candidate.id === target.enemy.id);
    if (targetIndex >= 0) {
      damageEnemyAtIndex(targetIndex, hitDamage * 0.45, targetX, targetY, { element: null, source: 'chain' });
    }
    fromX = targetX;
    fromY = targetY;
  }
}

function applyElementalHit(enemy, hitDamage, hitX, hitY, elementId, source) {
  const element = elementDefinition(elementId);
  if (!element) return;

  if (elementId === 'fire') {
    const burnDamage = (source === 'laser' ? laserDamagePerSecond() : hitDamage) * 0.2;
    enemy.burnTime = Math.max(enemy.burnTime, 3);
    enemy.burnDamage = Math.max(enemy.burnDamage, burnDamage);
    if (source !== 'laser' || Math.random() < 0.2) {
      addParticles(hitX, hitY, Math.random() > 0.5 ? '#ff7a45' : '#ffd166', 3, 55);
    }
  } else if (elementId === 'ice') {
    enemy.slowTime = Math.max(enemy.slowTime, 2.5);
    addParticles(hitX, hitY, '#7de7ff', 3, 50);
  } else if (elementId === 'lightning') {
    enemy.shockTime = 0.2;
    if (source === 'laser') {
      if (lightningArcCooldown > 0) return;
      lightningArcCooldown = 0.32;
    }
    const chainBaseDamage = source === 'laser' ? laserDamagePerSecond() : hitDamage;
    triggerLightningChains(enemy, chainBaseDamage);
  }
}

function damageEnemyAtIndex(index, damage, hitX, hitY, options = {}) {
  const enemy = enemies[index];
  if (!enemy) return;

  const elementId = options.element === undefined ? currentElement : options.element;
  const source = options.source || 'projectile';
  if (elementId === 'ice') damage *= 1.15;
  if (elementId === 'lightning') damage *= 1.1;

  const shieldProvider = shieldProviderFor(enemy);
  const appliedDamage = shieldProvider ? damage * 0.45 : damage;
  enemy.health -= appliedDamage;
  const hitColor = shieldProvider ? '#8dc9ff' : elementDefinition(elementId)?.color || enemy.color;
  addParticles(hitX, hitY, hitColor, 4, 65);

  if (elementId) applyElementalHit(enemy, appliedDamage, hitX, hitY, elementId, source);

  if (enemy.health <= 0) {
    const currentIndex = enemies.findIndex((candidate) => candidate.id === enemy.id);
    defeatEnemy(currentIndex, enemy);
  }
}

function traceLaserBeam(angle, maxTargets) {
  const directionX = Math.cos(angle);
  const directionY = Math.sin(angle);
  const muzzleDistance = weaponMuzzleDistances.laser;
  const startX = player.x + directionX * muzzleDistance;
  const startY = player.y + directionY * muzzleDistance;
  let beamLength = Math.hypot(width, height);

  if (directionX > 0) beamLength = Math.min(beamLength, (width - startX) / directionX);
  if (directionX < 0) beamLength = Math.min(beamLength, -startX / directionX);
  if (directionY > 0) beamLength = Math.min(beamLength, (height - startY) / directionY);
  if (directionY < 0) beamLength = Math.min(beamLength, -startY / directionY);

  const hits = [];
  for (const enemy of enemies) {
    const relativeX = enemy.x - startX;
    const relativeY = enemy.y - startY;
    const projection = relativeX * directionX + relativeY * directionY;
    if (projection < 0) continue;

    const perpendicularSquared = relativeX ** 2 + relativeY ** 2 - projection ** 2;
    const radiusSquared = enemy.radius ** 2;
    if (perpendicularSquared > radiusSquared) continue;

    const hitDistance = projection - Math.sqrt(radiusSquared - perpendicularSquared);
    if (hitDistance >= 0 && hitDistance <= beamLength) {
      hits.push({ enemy, hitDistance });
    }
  }

  hits.sort((first, second) => first.hitDistance - second.hitDistance);
  const targets = hits.slice(0, maxTargets);
  if (targets.length === maxTargets && targets.length > 0) {
    beamLength = Math.min(beamLength, targets[targets.length - 1].hitDistance);
  }

  return {
    startX,
    startY,
    endX: startX + directionX * beamLength,
    endY: startY + directionY * beamLength,
    directionX,
    directionY,
    hits: targets
  };
}

function updateLaser(deltaTime) {
  const beamCount = 1 + skillLevels.multiLaser;
  const maxTargets = 1 + skillLevels.laserPenetration;
  const primaryIndex = Math.floor((beamCount - 1) / 2);
  const beams = [];
  gameAudio.playLaser();

  for (let index = 0; index < beamCount; index += 1) {
    const offset = index - (beamCount - 1) / 2;
    const beam = traceLaserBeam(player.angle + offset * 0.09, maxTargets);
    beam.isPrimary = index === primaryIndex;
    beams.push(beam);
  }

  const primaryBeam = beams[primaryIndex];
  laserBeam = {
    startX: primaryBeam.startX,
    startY: primaryBeam.startY,
    endX: primaryBeam.endX,
    endY: primaryBeam.endY,
    beams
  };

  for (const beam of beams) {
    const critical = Math.random() < criticalChance();
    const beamDamage = laserDamagePerSecond() * deltaTime * (beam.isPrimary ? 1 : 0.45) * (critical ? criticalDamageMultiplier() : 1);
    for (let hitIndex = 0; hitIndex < beam.hits.length; hitIndex += 1) {
      const hit = beam.hits[hitIndex];
      const targetIndex = enemies.findIndex((enemy) => enemy.id === hit.enemy.id);
      if (targetIndex < 0) continue;
      const hitX = beam.startX + beam.directionX * hit.hitDistance;
      const hitY = beam.startY + beam.directionY * hit.hitDistance;
      damageEnemyAtIndex(targetIndex, beamDamage * 0.8 ** hitIndex, hitX, hitY, { element: currentElement, source: 'laser' });
    }
  }
}

function damageBase(enemy, hitX = enemy.x, hitY = enemy.y) {
  const damageTaken = Math.max(1, Math.round(enemy.damage * (1 - baseDamageReduction())));
  let damageToHealth = damageTaken;
  if (baseShield > 0) {
    const absorbed = Math.min(baseShield, damageToHealth);
    baseShield = Math.max(0, Math.round((baseShield - absorbed) * 10) / 10);
    damageToHealth -= absorbed;
    shieldRegenDelayTimer = SHIELD_REGEN_DELAY;
  }
  baseHealth = Math.max(0, baseHealth - damageToHealth);
  addParticles(hitX, hitY, '#ff6b6b', 12, 130);
  screenShake = 8;
  applyThorns(enemy);
  updateHUD();
  if (baseHealth <= 0) endGame();
}

// Thorns: attackers that strike the base or shield take reflected damage.
function applyThorns(enemy) {
  if (skillLevels.thorns <= 0 || state !== 'playing') return;
  if (!enemy || typeof enemy.id !== 'number') return;
  const amount = Math.round(THORNS_DAMAGE_PER_RANK * skillLevels.thorns * skillEffectScale());
  const index = enemies.findIndex((candidate) => candidate.id === enemy.id);
  if (index < 0) return;
  enemies[index].health -= amount;
  addParticles(enemy.x, enemy.y, '#ffd166', 6, 70);
  if (enemies[index].health <= 0) defeatEnemy(index, enemies[index]);
}

function endGame() {
  state = 'gameover';
  firing = false;
  spaceFiring = false;
  pauseButton.disabled = true;
  document.querySelector('#final-wave').textContent = wave;
  document.querySelector('#final-kills').textContent = kills;
  gameoverOverlay.hidden = false;
  reportGameOverToLeaderboard(wave, kills);
}

function isArmoryOpen() {
  return state === 'upgrade' || state === 'paused-armory';
}

function showUpgrades() {
  state = 'upgrade';
  firing = false;
  spaceFiring = false;
  laserBeam = null;
  bullets = [];
  enemyProjectiles = [];
  pauseButton.disabled = true;
  upgradeEyebrow.textContent = 'Wave cleared';
  nextWaveButton.textContent = 'Start next wave';
  nextWaveButton.hidden = false;
  setArmoryTab('weapons');
  const waveBonus = Math.round((8 + wave * 2) * GOLD_REWARD_MULTIPLIER);
  const repaired = Math.min(waveRepairAmount(), maxBaseHealth() - baseHealth);
  credits += waveBonus;
  baseHealth += repaired;
  upgradeMessage.textContent = repaired > 0
    ? `Wave bonus: ${waveBonus} gold. Engineering restored ${repaired} health.`
    : `Wave bonus: ${waveBonus} gold. Choose a skill or save for later.`;
  updateHUD();
  updateUpgradeUI();
  upgradeOverlay.hidden = false;
}

function showPauseArmory() {
  if (state !== 'paused') return;
  state = 'paused-armory';
  pauseOverlay.hidden = true;
  upgradeEyebrow.textContent = 'Paused';
  nextWaveButton.textContent = 'Resume defense';
  nextWaveButton.hidden = false;
  upgradeMessage.textContent = 'Choose an upgrade, then resume the current wave.';
  setArmoryTab('weapons');
  updateUpgradeUI();
  upgradeOverlay.hidden = false;
}

function buildWeaponCards() {
  for (const weapon of weaponDefinitions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'weapon-card';
    button.dataset.weapon = weapon.id;
    button.innerHTML = `
      <span class="weapon-icon" aria-hidden="true">${weapon.icon}</span>
      <strong>${weapon.name}</strong>
      <span class="weapon-description">${weapon.description}</span>
      <span class="weapon-action">${weapon.cost} gold</span>
    `;
    button.addEventListener('click', () => selectWeapon(weapon.id));
    weaponNodes.set(weapon.id, button);
    weaponGrid.appendChild(button);
  }

  const towerCard = document.createElement('button');
  towerCard.type = 'button';
  towerCard.className = 'weapon-card';
  towerCard.dataset.weapon = 'side-towers';
  towerCard.innerHTML = `
    <span class="weapon-icon" aria-hidden="true">⛨</span>
    <strong>Side defense towers</strong>
    <span class="weapon-description">A big twin-barrel auto-turret on each side pod. They fight for you.</span>
    <span class="weapon-action">${SIDE_TOWER_COST.toLocaleString('en-US')} gold</span>
  `;
  towerCard.addEventListener('click', buySideTowers);
  weaponNodes.set('side-towers', towerCard);
  weaponGrid.appendChild(towerCard);
}

function buySideTowers() {
  if (!isArmoryOpen()) return;
  if (leftTowerOwned && rightTowerOwned) {
    upgradeMessage.textContent = 'Both side defense towers are online.';
    return;
  }
  if (credits < SIDE_TOWER_COST) {
    upgradeMessage.textContent = `Each tower costs ${SIDE_TOWER_COST.toLocaleString('en-US')} gold.`;
    return;
  }
  credits -= SIDE_TOWER_COST;
  let towerPosition;
  if (!leftTowerOwned) {
    leftTowerOwned = true;
    towerPosition = 'Left';
  } else {
    rightTowerOwned = true;
    towerPosition = 'Right';
  }
  const bothOnline = leftTowerOwned && rightTowerOwned;
  upgradeMessage.textContent = bothOnline
    ? 'Both defense towers online: the flanks are covered.'
    : `${towerPosition} tower online — 5,000 more gold for the ${towerPosition === 'Left' ? 'right' : 'left'} one.`;
  gameAudio.playShot('rifle');
  updateHUD();
  updateUpgradeUI();
}

function buildElementCards() {
  for (const element of elementDefinitions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'element-card';
    button.dataset.element = element.id;
    button.style.setProperty('--element-color', element.color);
    button.style.setProperty('--element-rgb', element.rgb);
    button.innerHTML = `
      <span class="element-icon" aria-hidden="true">${element.icon}</span>
      <strong>${element.name}</strong>
      <span class="element-tag">${element.tag}</span>
      <span class="element-description">${element.description}</span>
      <span class="element-action">Attune</span>
    `;
    button.addEventListener('click', () => unlockOrSelectElement(element.id));
    elementNodes.set(element.id, button);
    elementGrid.appendChild(button);
  }
}

function setArmoryTab(tab) {
  weaponsPanel.hidden = tab !== 'weapons';
  elementsPanel.hidden = tab !== 'elements';
  skillsPanel.hidden = tab !== 'skills';
  // The skill tree view holds 19 branches; trade the big headline for rows.
  upgradeEyebrow.classList.toggle('is-hidden-on-small', tab === 'skills');
  for (const button of armoryTabs) {
    const active = button.dataset.armoryTab === tab;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function updateWeaponUI() {
  currentWeaponText.textContent = equippedWeapon().name;

  for (const weapon of weaponDefinitions) {
    const button = weaponNodes.get(weapon.id);
    const unlocked = unlockedWeapons.has(weapon.id);
    const selected = currentWeapon === weapon.id;
    const levelLocked = !unlocked && gunLevel < weapon.requiredLevel;
    const unaffordable = !unlocked && !levelLocked && credits < weapon.cost;

    button.disabled = selected || levelLocked || unaffordable;
    button.classList.toggle('is-selected', selected);
    button.classList.toggle('is-unavailable', levelLocked || unaffordable);
    button.setAttribute('aria-pressed', String(selected));
    button.querySelector('.weapon-action').textContent = selected
      ? 'Equipped'
      : unlocked ? 'Equip' : levelLocked ? `Requires gun level ${weapon.requiredLevel}` : `Unlock · ${weapon.cost} gold`;
  }
}

function updateElementUI() {
  currentElementText.textContent = activeElement().name;

  for (const element of elementDefinitions) {
    const button = elementNodes.get(element.id);
    const unlocked = hasElement(element.id);
    const selected = currentElement === element.id;
    const unaffordable = !unlocked && credits < element.cost;
    const costLabel = `${element.cost.toLocaleString('en-US')} gold`;

    button.disabled = selected || unaffordable;
    button.classList.toggle('is-selected', selected);
    button.classList.toggle('is-unaffordable', unaffordable);
    button.setAttribute('aria-pressed', String(selected));
    button.setAttribute('aria-label', `${element.name}. ${selected ? 'Attuned' : unlocked ? 'Unlocked' : `Locked, costs ${costLabel}`}`);
    button.querySelector('.element-action').textContent = selected
      ? 'Attuned'
      : unlocked ? 'Attune' : unaffordable ? `Requires ${costLabel}` : `Unlock · ${costLabel}`;
  }
}

function selectElement(elementId, viaKeyboard = false) {
  if (!isArmoryOpen() && !viaKeyboard) return;
  const element = elementDefinition(elementId);
  if (!element || !hasElement(elementId)) return;

  currentElement = element.id;
  updateHUD();
  updateUpgradeUI();
  if (isArmoryOpen()) upgradeMessage.textContent = `${element.name} infusion equipped. ${element.description}`;
}

function unlockOrSelectElement(elementId) {
  if (!isArmoryOpen()) return;
  const element = elementDefinition(elementId);
  if (!element) return;

  let unlockedNow = false;
  if (!hasElement(elementId)) {
    if (credits < element.cost) return;
    credits -= element.cost;
    unlockedElements.add(elementId);
    unlockedNow = true;
  }

  selectElement(elementId);
  if (unlockedNow) {
    upgradeMessage.textContent = `${element.name} unlocked and attuned for ${element.cost.toLocaleString('en-US')} gold. ${element.description}`;
  }
}

function cycleElement() {
  const available = elementDefinitions.filter((element) => hasElement(element.id));
  if (available.length === 0) return;

  const currentIndex = available.findIndex((element) => element.id === currentElement);
  const nextIndex = (currentIndex + 1 + available.length) % available.length;
  selectElement(available[nextIndex].id, true);
}

function selectWeapon(weaponId) {
  if (!isArmoryOpen()) return;
  const weapon = weaponDefinitions.find((item) => item.id === weaponId);
  if (!weapon) return;

  if (!unlockedWeapons.has(weaponId)) {
    if (gunLevel < weapon.requiredLevel || credits < weapon.cost) return;
    credits -= weapon.cost;
    unlockedWeapons.add(weaponId);
    upgradeMessage.textContent = `${weapon.name} unlocked and equipped.`;
  } else {
    upgradeMessage.textContent = `${weapon.name} equipped.`;
  }

  currentWeapon = weaponId;
  updateHUD();
  updateUpgradeUI();
}

const TREE_GROUPS = [
  { tree: 'gun', label: 'Gunnery', hint: '10 ranks per branch · Shared weapon skills' },
  { tree: 'base', label: 'Base', hint: '10 ranks per branch · Defense systems' },
  { tree: 'shield', label: 'Shield tech', hint: '10 ranks per branch · Energy defenses' },
  { tree: 'projectile', label: 'Projectile tech', hint: '10 ranks per branch · Rifles, cannons, machine guns, snipers' },
  { tree: 'laser', label: 'Laser tech', hint: '10 ranks per branch · Penetration and multiple beams' }
];
let skillNodeCells = new Map();
let skillBranchStatus = new Map();

function buildSkillTrees() {
  skillLayout.textContent = '';
  skillNodeCells = new Map();
  skillBranchStatus = new Map();
  for (const group of TREE_GROUPS) {
    const branchNames = [];
    for (const skill of skillDefinitions) {
      if (skill.tree === group.tree && !branchNames.includes(skill.branch)) {
        branchNames.push(skill.branch);
      }
    }
    if (branchNames.length === 0) continue;

    const head = document.createElement('div');
    head.className = 'skill-group-head';
    const label = document.createElement('strong');
    label.textContent = group.label;
    const hint = document.createElement('span');
    hint.textContent = group.hint;
    head.append(label, hint);

    const rows = document.createElement('div');
    rows.className = 'skill-group-rows';
    for (const branchName of branchNames) {
      const branchSkills = skillDefinitions.filter((item) => item.tree === group.tree && item.branch === branchName);
      const row = document.createElement('div');
      row.className = 'skill-row';

      const nameCell = document.createElement('div');
      nameCell.className = 'skill-row-name';
      const nameText = document.createElement('strong');
      nameText.textContent = branchName;
      const rankText = document.createElement('span');
      rankText.className = 'skill-row-status';
      nameCell.append(nameText, rankText);
      skillBranchStatus.set(branchSkills[0].stat, rankText);

      const cells = document.createElement('div');
      cells.className = 'skill-cells';
      for (const skill of branchSkills) {
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'skill-cell';
        cell.dataset.skill = skill.id;
        cell.textContent = skillRankNumerals[skill.rank - 1];
        const weaponNote = skill.tree === 'laser' ? ' (needs the Laser equipped)' : '';
        cell.title = `${skill.name} — ${skill.description}${weaponNote} · ${skill.cost} gold`;
        cell.addEventListener('click', () => buySkill(skill.id));
        skillNodeCells.set(skill.id, cell);
        cells.append(cell);
      }

      row.append(nameCell, cells);
      rows.append(row);
    }

    skillLayout.append(head, rows);
  }
}

function skillPathLock(skill) {
  if (skill.stat === 'multishot' && currentWeapon === 'machinegun') return 'Twin machine gun';
  if (skill.stat === 'multishot' && skillLevels.singleShot > 0) return 'Focused Shot';
  if (skill.stat === 'singleShot' && skillLevels.multishot > 0) return 'Split Shot';
  if (skill.stat === 'bounce' && currentElement === 'lightning') return 'Lightning infusion';
  return null;
}

function updateUpgradeUI() {
  updateWeaponUI();
  updateElementUI();
  upgradeCredits.textContent = credits;
  repairCostText.textContent = baseHealth >= maxBaseHealth() ? 'Base at full health' : '20 gold';
  repairButton.disabled = baseHealth >= maxBaseHealth() || credits < 20;

  for (const skill of skillDefinitions) {
    const cell = skillNodeCells.get(skill.id);
    const currentLevel = skillLevels[skill.stat];
    const owned = currentLevel >= skill.rank;
    const locked = currentLevel < skill.rank - 1;
    const pathLock = skillPathLock(skill);
    const weaponLocked = !owned && skill.tree === 'laser' && currentWeapon !== 'laser';
    const unaffordable = !owned && !locked && !pathLock && !weaponLocked && credits < skill.cost;

    cell.disabled = owned || locked || Boolean(pathLock) || weaponLocked || unaffordable;
    cell.classList.toggle('is-owned', owned);
    cell.classList.toggle('is-locked', locked || Boolean(pathLock) || weaponLocked);
    cell.classList.toggle('is-next', !owned && !locked && !pathLock && !weaponLocked && currentLevel === skill.rank - 1);
    cell.classList.toggle('is-unaffordable', unaffordable);
    cell.setAttribute('aria-pressed', String(owned));
  }

  const towerCard = weaponNodes.get('side-towers');
  if (towerCard) {
    const bothOwned = leftTowerOwned && rightTowerOwned;
    towerCard.disabled = bothOwned;
    towerCard.classList.toggle('is-installed', bothOwned);
    towerCard.querySelector('.weapon-action').textContent = bothOwned
      ? 'Online'
      : leftTowerOwned ? `Second tower · ${SIDE_TOWER_COST.toLocaleString('en-US')} gold` : `${SIDE_TOWER_COST.toLocaleString('en-US')} gold`;
  }

  for (const [stat, statusElement] of skillBranchStatus) {
    const nextSkill = skillDefinitions.find((item) => item.stat === stat && item.rank === skillLevels[stat] + 1);
    if (!nextSkill) {
      statusElement.textContent = 'All ranks owned';
      continue;
    }
    const pathLock = skillPathLock(nextSkill);
    statusElement.textContent = pathLock
      ? `Locked by ${pathLock}`
      : nextSkill.tree === 'laser' && currentWeapon !== 'laser'
        ? 'Equip the Laser'
        : `Rank ${nextSkill.rank} · ${nextSkill.cost} gold`;
  }
}

function buySkill(skillId) {
  if (!isArmoryOpen()) return;
  const skill = skillDefinitions.find((item) => item.id === skillId);
  if (!skill || skillLevels[skill.stat] !== skill.rank - 1 || skillPathLock(skill) || (skill.tree === 'laser' && currentWeapon !== 'laser') || credits < skill.cost) return;

  credits -= skill.cost;
  skillLevels[skill.stat] += 1;

  if (skill.stat === 'plating') {
    baseHealth = Math.min(maxBaseHealth(), baseHealth + 20);
  }

  if (skill.stat === 'shieldCap') {
    baseShield = maxShield();
  }

  upgradeMessage.textContent = `${skill.name} unlocked: ${skill.description}.`;
  updateHUD();
  updateUpgradeUI();
}

function buyRepair() {
  if (!isArmoryOpen() || baseHealth >= maxBaseHealth() || credits < 20) return;
  credits -= 20;
  baseHealth = Math.min(maxBaseHealth(), baseHealth + 30);
  upgradeMessage.textContent = 'Field repairs restored 30 base health.';
  updateHUD();
  updateUpgradeUI();
}

function togglePause(forcePause = false) {
  if (state === 'playing') {
    state = 'paused';
    firing = false;
    spaceFiring = false;
    laserBeam = null;
    pauseOverlay.hidden = false;
    pauseButton.innerHTML = 'Resume <kbd>P</kbd>';
  } else if ((state === 'paused' || state === 'paused-armory') && !forcePause) {
    state = 'playing';
    pauseOverlay.hidden = true;
    upgradeOverlay.hidden = true;
    nextWaveButton.hidden = true;
    pauseButton.innerHTML = 'Pause <kbd>P</kbd>';
    canvas.focus({ preventScroll: true });
  }
}

function update(deltaTime) {
  if (state !== 'playing') return;

  if (spaceFiring) autoAim();

  player.angle = Math.atan2(
    Math.min(aim.y, player.y - 20) - player.y,
    aim.x - player.x
  );

  fireCooldown = Math.max(0, fireCooldown - deltaTime);
  lightningArcCooldown = Math.max(0, lightningArcCooldown - deltaTime);
  spawnTimer -= deltaTime;

  // Deflector shield: recharge only after a quiet moment, then top up live.
  if (maxShield() > 0) {
    shieldRegenDelayTimer = Math.max(0, shieldRegenDelayTimer - deltaTime);
    if (baseShield < maxShield() && shieldRegenDelayTimer <= 0 && shieldRegenRate() > 0) {
      const before = Math.ceil((baseShield / maxShield()) * 20);
      baseShield = Math.min(maxShield(), baseShield + shieldRegenRate() * deltaTime);
      if (Math.ceil((baseShield / maxShield()) * 20) !== before) updateHUD();
    }
  }

  if (spawnRemaining > 0 && spawnTimer <= 0) {
    spawnEnemy();
    spawnRemaining -= 1;
    spawnTimer = Math.max(0.3, 0.85 - wave * 0.025) * (0.8 + Math.random() * 0.4);
  }

  laserBeam = null;
  if (firing || spaceFiring) {
    if (currentWeapon === 'laser') {
      updateLaser(deltaTime);
    } else if (fireCooldown <= 0) {
      shoot();
    }
  }

  for (let index = bullets.length - 1; index >= 0; index -= 1) {
    const bullet = bullets[index];
    bullet.previousX = bullet.x;
    bullet.previousY = bullet.y;
    bullet.x += bullet.vx * deltaTime;
    bullet.y += bullet.vy * deltaTime;
    bullet.distanceTraveled += Math.hypot(bullet.vx, bullet.vy) * deltaTime;
    if (splitBulletIfReady(index)) continue;

    if (bullet.x < -20 || bullet.x > width + 20 || bullet.y < -20 || bullet.y > height + 20) {
      bullets.splice(index, 1);
    }
  }

  for (let index = enemies.length - 1; index >= 0; index -= 1) {
    const enemy = enemies[index];
    const targetX = width / 2;
    const targetY = height - 28;
    const distance = Math.hypot(targetX - enemy.x, targetY - enemy.y);
    const step = enemy.speed * (enemy.slowTime > 0 ? 0.65 : 1) * deltaTime;

    enemy.slowTime = Math.max(0, enemy.slowTime - deltaTime);
    enemy.shockTime = Math.max(0, enemy.shockTime - deltaTime);
    if (enemy.burnTime > 0) {
      enemy.burnTime = Math.max(0, enemy.burnTime - deltaTime);
      enemy.health -= enemy.burnDamage * deltaTime;
      if (Math.random() < deltaTime * 14) {
        addParticles(enemy.x + (Math.random() - 0.5) * enemy.radius, enemy.y, Math.random() > 0.5 ? '#ff7a45' : '#ffd166', 1, 35);
      }
      if (enemy.health <= 0) {
        defeatEnemy(index, enemy);
        continue;
      }
    } else {
      enemy.burnDamage = 0;
    }

    if (enemy.type === 'healer') updateHealer(enemy, deltaTime);

    const inRangedPosition = enemy.type === 'ranged' && distance <= enemy.attackRange;
    // While the deflector holds, ground enemies halt at its edge and batter
    // it instead of reaching the base.
    const shieldHolds = maxShield() > 0 && baseShield > 0;
    let atShieldEdge = false;
    if (shieldHolds) {
      const baseCX = width / 2;
      const baseCY = height - 36;
      const separationX = enemy.x - baseCX;
      const separationY = enemy.y - baseCY;
      const separation = Math.max(1, Math.hypot(separationX, separationY));
      const dirX = separationX / separation;
      const dirY = separationY / separation;
      // Distance along the approach direction to the bubble's boundary.
      const edgeDistance = 1 / Math.hypot(dirX / SHIELD_RX, dirY / SHIELD_RY);
      atShieldEdge = separation - enemy.radius <= edgeDistance + SHIELD_CONTACT_MARGIN;
    }
    if (inRangedPosition) {
      enemy.abilityCooldown -= deltaTime;
      if (enemy.abilityCooldown <= 0) {
        fireEnemyProjectile(enemy);
        enemy.abilityCooldown = 2.2;
      }
    } else if (atShieldEdge) {
      enemy.abilityCooldown -= deltaTime;
      if (enemy.abilityCooldown <= 0) {
        enemy.abilityCooldown = 1.4;
        damageBase(enemy, enemy.x, enemy.y);
        if (state !== 'playing') return;
      }
    } else if (distance <= 42 + enemy.radius || distance <= step) {
      enemies.splice(index, 1);
      damageBase(enemy);
      if (state !== 'playing') return;
    } else {
      enemy.x += (targetX - enemy.x) / distance * step;
      enemy.y += (targetY - enemy.y) / distance * step;
    }
  }

  updateEnemyProjectiles(deltaTime);
  updateSideTurrets(deltaTime);
  updateTurretBullets(deltaTime);
  if (state !== 'playing') return;

  for (let bulletIndex = bullets.length - 1; bulletIndex >= 0; bulletIndex -= 1) {
    const bullet = bullets[bulletIndex];

    for (let enemyIndex = enemies.length - 1; enemyIndex >= 0; enemyIndex -= 1) {
      const enemy = enemies[enemyIndex];
      if (bullet.hitEnemyIds.includes(enemy.id)) continue;

      const distanceSquared = pointSegmentDistanceSquared(
        enemy.x,
        enemy.y,
        bullet.previousX,
        bullet.previousY,
        bullet.x,
        bullet.y
      );

      if (distanceSquared <= (bullet.radius + enemy.radius) ** 2) {
        const damage = projectileDamage(bullet) * (bullet.bounceCount > 0 ? BOUNCE_DAMAGE_MULTIPLIER : 1);
        bullet.hitEnemyIds.push(enemy.id);
        damageEnemyAtIndex(enemyIndex, damage, bullet.x, bullet.y, { element: bullet.element, source: 'projectile' });

        if (bullet.splash > 0) {
          addParticles(bullet.x, bullet.y, '#ffb454', 18, 170);
          for (let splashIndex = enemies.length - 1; splashIndex >= 0; splashIndex -= 1) {
            const splashEnemy = enemies[splashIndex];
            const splashDistance = Math.hypot(splashEnemy.x - enemy.x, splashEnemy.y - enemy.y);
            if (splashEnemy.id !== enemy.id && splashDistance <= bullet.splash + splashEnemy.radius) {
              damageEnemyAtIndex(splashIndex, damage * bullet.splashDamageMultiplier, splashEnemy.x, splashEnemy.y, { element: null, source: 'splash' });
            }
          }
        }

        const bounced = bounceBulletToNextEnemy(bullet, enemy);
        if (!bounced) {
          bullet.hitsRemaining -= 1;
          if (bullet.hitsRemaining <= 0) bullets.splice(bulletIndex, 1);
        }
        break;
      }
    }
  }

  if (pendingSplits.length > 0) {
    for (const splitter of pendingSplits) spawnMiniEnemies(splitter);
    pendingSplits = [];
  }

  for (let index = particles.length - 1; index >= 0; index -= 1) {
    const particle = particles[index];
    particle.x += particle.vx * deltaTime;
    particle.y += particle.vy * deltaTime;
    particle.vx *= 0.96;
    particle.vy *= 0.96;
    particle.life -= deltaTime;
    if (particle.life <= 0) particles.splice(index, 1);
  }

  for (let index = lightningArcs.length - 1; index >= 0; index -= 1) {
    lightningArcs[index].life -= deltaTime;
    if (lightningArcs[index].life <= 0) lightningArcs.splice(index, 1);
  }

  gunRecoil = Math.max(0, gunRecoil - deltaTime * 10);
  screenShake = Math.max(0, screenShake - deltaTime * 30);
  levelUpTimer = Math.max(0, levelUpTimer - deltaTime);

  if (spawnRemaining === 0 && enemies.length === 0) showUpgrades();
}

// The galactic band geometry: a stripe of light slanting from the lower left
// up toward the upper right, shared by the star generator and the baked sky.
function galaxyBand() {
  const start = { x: width * 0.15, y: height * 0.78 };
  const span = { x: width * 0.7, y: -height * 0.66 };
  const length = Math.hypot(span.x, span.y);
  return {
    start,
    span,
    angle: Math.atan2(span.y, span.x),
    perp: { x: span.y / length, y: -span.x / length }
  };
}

function buildStarfield() {
  let seed = 73129;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const count = Math.max(40, Math.round(width * height / 15000));
  // A sparse top layer of pinpoint stars sits over the photographic backdrop.
  // Most light comes from the NASA image itself, not the old painted nebula.
  const band = galaxyBand();
  const inBand = () => {
    const along = random();
    const offset = (random() + random() + random()) / 3 - 0.5;
    const distance = offset * height * 0.3;
    return {
      x: band.start.x + band.span.x * along + band.perp.x * distance,
      y: band.start.y + band.span.y * along + band.perp.y * distance
    };
  };

  stars = Array.from({ length: count }, () => {
    const band = random() > 0.55;
    const spot = band ? inBand() : { x: random() * width, y: random() * Math.max(1, height - 58) };
    const palette = band
      ? ['#ffffff', '#ffffff', '#c5dcff', '#ffe0b0']
      : ['#ffffff', '#ffffff', '#d6e6ff', '#ffe6c7'];
    return {
      x: spot.x,
      y: spot.y,
      radius: band ? 0.25 + random() * 0.7 : 0.35 + random() * 0.85,
      phase: random() * Math.PI * 2,
      speed: 0.0005 + random() * 0.0012,
      color: palette[Math.floor(random() * palette.length)],
      flare: random() > 0.975
    };
  });
}

function buildGalaxyLayer() {
  galaxyLayer = document.createElement('canvas');
  galaxyLayer.width = Math.round(width * pixelRatio);
  galaxyLayer.height = Math.round(height * pixelRatio);
  const sky = galaxyLayer.getContext('2d');
  sky.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  let seed = 907211;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (spaceBackdropReady) {
    // NASA/ESA/CSA/STScI's Webb image of the Carina Nebula, cropped like a
    // camera frame and shaded so enemies and projectiles stay readable.
    const scale = Math.max(width / spaceBackdrop.naturalWidth, height / spaceBackdrop.naturalHeight);
    const drawWidth = spaceBackdrop.naturalWidth * scale;
    const drawHeight = spaceBackdrop.naturalHeight * scale;
    sky.drawImage(spaceBackdrop, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);

    const shade = sky.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, 'rgba(1, 3, 10, 0.26)');
    shade.addColorStop(0.55, 'rgba(1, 4, 12, 0.44)');
    shade.addColorStop(1, 'rgba(1, 3, 10, 0.78)');
    sky.fillStyle = shade;
    sky.fillRect(0, 0, width, height);

    const vignette = sky.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.16,
      width * 0.5,
      height * 0.45,
      Math.max(width, height) * 0.72
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.46)');
    sky.fillStyle = vignette;
    sky.fillRect(0, 0, width, height);
    return;
  }

  // Procedural deep-space fallback while the local image is loading.
  const deepSpace = sky.createLinearGradient(0, 0, 0, height);
  deepSpace.addColorStop(0, '#08152c');
  deepSpace.addColorStop(0.55, '#040b18');
  deepSpace.addColorStop(1, '#02050d');
  sky.fillStyle = deepSpace;
  sky.fillRect(0, 0, width, height);

  const nebulae = [
    { x: 0.15, y: 0.2, radius: 0.7, stops: [['rgba(32, 105, 196, 0.22)', 0], ['rgba(19, 64, 132, 0.09)', 0.5], ['rgba(0, 0, 0, 0)', 1]] },
    { x: 0.85, y: 0.35, radius: 0.55, stops: [['rgba(100, 66, 170, 0.16)', 0], ['rgba(0, 0, 0, 0)', 1]] },
    { x: 0.32, y: 0.14, radius: 0.4, stops: [['rgba(45, 212, 191, 0.12)', 0], ['rgba(0, 0, 0, 0)', 1]] },
    { x: 0.72, y: 0.1, radius: 0.35, stops: [['rgba(219, 66, 160, 0.11)', 0], ['rgba(0, 0, 0, 0)', 1]] },
    { x: 0.55, y: 0.55, radius: 0.5, stops: [['rgba(255, 174, 66, 0.07)', 0], ['rgba(0, 0, 0, 0)', 1]] },
    { x: 0.9, y: 0.75, radius: 0.4, stops: [['rgba(84, 120, 255, 0.1)', 0], ['rgba(0, 0, 0, 0)', 1]] }
  ];
  for (const nebula of nebulae) {
    const glow = sky.createRadialGradient(width * nebula.x, height * nebula.y, 0, width * nebula.x, height * nebula.y, Math.max(width, height) * nebula.radius);
    for (const [color, stop] of nebula.stops) glow.addColorStop(stop, color);
    sky.fillStyle = glow;
    sky.fillRect(0, 0, width, height);
  }

  // Galactic band: a milky-way stripe of fog and dust slanting up to the right,
  // with a bright core glow, soft outer fog, and dark dust lanes inside it.
  const band = galaxyBand();
  sky.save();
  sky.translate(width * 0.5, height * 0.45);
  sky.rotate(band.angle);
  const bandLength = Math.max(width, height) * 1.15;
  sky.scale(bandLength / 2, height * 0.34);
  const core = sky.createRadialGradient(0, 0, 0, 0, 0, 1);
  core.addColorStop(0, 'rgba(255, 226, 178, 0.16)');
  core.addColorStop(0.25, 'rgba(196, 160, 255, 0.12)');
  core.addColorStop(0.6, 'rgba(84, 110, 255, 0.06)');
  core.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sky.fillStyle = core;
  sky.beginPath();
  sky.arc(0, 0, 1, 0, Math.PI * 2);
  sky.fill();

  sky.scale(1.02, 0.55);
  const dust = sky.createRadialGradient(0.12, 0.05, 0, 0.12, 0.05, 0.9);
  dust.addColorStop(0, 'rgba(2, 6, 16, 0.32)');
  dust.addColorStop(0.7, 'rgba(2, 6, 16, 0.18)');
  dust.addColorStop(1, 'rgba(2, 6, 16, 0)');
  sky.fillStyle = dust;
  sky.beginPath();
  sky.arc(0, 0, 1, 0, Math.PI * 2);
  sky.fill();
  const dust2 = sky.createRadialGradient(-0.35, -0.08, 0, -0.35, -0.08, 0.6);
  dust2.addColorStop(0, 'rgba(2, 6, 16, 0.25)');
  dust2.addColorStop(1, 'rgba(2, 6, 16, 0)');
  sky.fillStyle = dust2;
  sky.beginPath();
  sky.arc(0, 0, 1, 0, Math.PI * 2);
  sky.fill();
  sky.restore();

  // Bright cluster knots of dense color inside the band.
  const clusters = [
    { x: 0.36, y: 0.5, r: 0.09, color: 'rgba(150, 190, 255, 0.12)' },
    { x: 0.62, y: 0.34, r: 0.07, color: 'rgba(255, 190, 120, 0.1)' },
    { x: 0.48, y: 0.58, r: 0.06, color: 'rgba(190, 130, 255, 0.11)' },
    { x: 0.78, y: 0.22, r: 0.05, color: 'rgba(120, 255, 220, 0.09)' }
  ];
  for (const cluster of clusters) {
    const glow = sky.createRadialGradient(width * cluster.x, height * cluster.y, 0, width * cluster.x, height * cluster.y, Math.max(width, height) * cluster.r);
    glow.addColorStop(0, cluster.color);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sky.fillStyle = glow;
    sky.fillRect(0, 0, width, height);
  }

  // Faint drifting dust motes scattered through the band.
  const motes = Math.round(Math.max(width, height) / 14);
  for (let index = 0; index < motes; index += 1) {
    const along = random();
    const offset = (random() + random()) / 2 - 0.5;
    const distance = offset * height * 0.26;
    const x = band.start.x + band.span.x * along + band.perp.x * distance;
    const y = band.start.y + band.span.y * along + band.perp.y * distance;
    const alpha = 0.05 + random() * 0.12;
    sky.fillStyle = random() > 0.5 ? `rgba(170, 200, 255, ${alpha})` : `rgba(255, 214, 170, ${alpha})`;
    sky.beginPath();
    sky.arc(x, y, 0.6 + random() * 1.6, 0, Math.PI * 2);
    sky.fill();
  }
}

function drawSpaceBackground() {
  const backdropWidth = Math.round(width * pixelRatio);
  const backdropHeight = Math.round(height * pixelRatio);
  if (!galaxyLayer || galaxyLayer.width !== backdropWidth || galaxyLayer.height !== backdropHeight) {
    buildGalaxyLayer();
  }
  context.drawImage(galaxyLayer, 0, 0, width, height);

  const time = performance.now();
  for (const star of stars) {
    const twinkle = (Math.sin(time * star.speed + star.phase) + 1) / 2;
    context.globalAlpha = 0.22 + twinkle * 0.58;
    context.fillStyle = star.color;
    context.beginPath();
    context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    context.fill();

    if (star.flare) {
      context.globalAlpha *= 0.5;
      context.strokeStyle = star.color;
      context.lineWidth = 0.7;
      context.beginPath();
      context.moveTo(star.x - star.radius * 3.5, star.y);
      context.lineTo(star.x + star.radius * 3.5, star.y);
      context.moveTo(star.x, star.y - star.radius * 3.5);
      context.lineTo(star.x, star.y + star.radius * 3.5);
      context.stroke();
    }
  }
  context.globalAlpha = 1;

  const horizonShade = context.createLinearGradient(0, height - 120, 0, height);
  horizonShade.addColorStop(0, 'rgba(1, 4, 10, 0)');
  horizonShade.addColorStop(1, 'rgba(1, 4, 10, 0.48)');
  context.fillStyle = horizonShade;
  context.fillRect(0, height - 120, width, 120);
}

function drawBase() {
  const baseX = width / 2;
  const baseY = height - 44;
  const pulse = (Math.sin(performance.now() * 0.004) + 1) / 2;
  const statusColor = baseHealth <= 30 ? '#ff6b6b' : '#31b5ff';

  context.fillStyle = 'rgba(255, 107, 107, 0.04)';
  context.fillRect(0, height - 58, width, 58);
  context.strokeStyle = 'rgba(255, 107, 107, 0.18)';
  context.setLineDash([8, 10]);
  context.beginPath();
  context.moveTo(0, height - 58);
  context.lineTo(width, height - 58);
  context.stroke();
  context.setLineDash([]);

  context.save();
  context.fillStyle = 'rgba(0, 0, 0, 0.45)';
  context.beginPath();
  context.ellipse(baseX, baseY + 35, 104, 8, 0, 0, Math.PI * 2);
  context.fill();

  // Planetary deflector shield: a vivid light-blue bubble around the base,
  // layered from a soft bloom to a crisp ring with drifting shimmer dashes.
  // It flashes briefly when something hits it.
  if (maxShield() > 0 && baseShield > 0) {
    const shieldFraction = Math.max(0, baseShield) / maxShield();
    const flash = Math.max(0, shieldRegenDelayTimer - SHIELD_REGEN_DELAY + 0.35) / 0.35;
    const glow = 0.65 + 0.35 * pulse;
    const shieldRX = 165;
    const shieldRY = 96;
    context.save();
    // Soft outer bloom.
    context.strokeStyle = `rgba(64, 200, 255, ${(0.10 + 0.16 * shieldFraction + 0.25 * flash) * glow})`;
    context.lineWidth = 18;
    context.beginPath();
    context.ellipse(baseX, baseY + 8, shieldRX, shieldRY, 0, 0, Math.PI * 2);
    context.stroke();
    // Mid halo.
    context.strokeStyle = `rgba(49, 181, 255, ${(0.28 + 0.4 * shieldFraction + 0.4 * flash) * glow})`;
    context.lineWidth = 6;
    context.beginPath();
    context.ellipse(baseX, baseY + 8, shieldRX - 6, shieldRY - 5, 0, 0, Math.PI * 2);
    context.stroke();
    // Crisp main arc.
    context.strokeStyle = `rgba(120, 225, 255, ${(0.6 + 0.3 * shieldFraction + 0.5 * flash) * glow})`;
    context.lineWidth = 2.5;
    context.beginPath();
    context.ellipse(baseX, baseY + 8, shieldRX - 10, shieldRY - 8, 0, 0, Math.PI * 2);
    context.stroke();
    // Animated shimmer: dashes drifting around the ring.
    context.strokeStyle = `rgba(190, 245, 255, ${(0.3 + 0.3 * shieldFraction) * glow})`;
    context.lineWidth = 4;
    context.setLineDash([16, 26]);
    context.lineDashOffset = -performance.now() * 0.05;
    context.beginPath();
    context.ellipse(baseX, baseY + 8, shieldRX - 10, shieldRY - 8, 0, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
    // Interior tint: everything inside sits behind the field.
    context.fillStyle = `rgba(49, 181, 255, ${0.045 + 0.05 * shieldFraction})`;
    context.beginPath();
    context.ellipse(baseX, baseY + 8, shieldRX, shieldRY, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  // Rear communications and radar equipment on black masts.
  context.strokeStyle = '#464f45';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(baseX - 67, baseY + 5);
  context.lineTo(baseX - 67, baseY - 17);
  context.moveTo(baseX + 70, baseY + 4);
  context.lineTo(baseX + 70, baseY - 24);
  context.stroke();
  context.lineWidth = 2;
  context.beginPath();
  context.arc(baseX - 67, baseY - 18, 10, Math.PI, 0);
  context.stroke();
  context.beginPath();
  context.moveTo(baseX - 77, baseY - 18);
  context.lineTo(baseX - 57, baseY - 18);
  context.stroke();
  context.fillStyle = '#7cff4f';
  context.beginPath();
  context.arc(baseX + 70, baseY - 25, 2.5 + pulse, 0, Math.PI * 2);
  context.fill();

  // Defensive spikes along the deck's upper edge, outside the towers:
  // dark blades with lime tips.
  for (let index = 0; index < 3; index += 1) {
    for (const side of [-1, 1]) {
      const spikeX = baseX + side * (93 + index * 17);
      fillPolygon([
        [spikeX, baseY - 4], [spikeX + side * 9, baseY - 4], [spikeX + side * 4.5, baseY - 17]
      ], '#0d1114');
      fillPolygon([
        [spikeX + side * 2.5, baseY - 11], [spikeX + side * 6, baseY - 11], [spikeX + side * 4.5, baseY - 17]
      ], '#7cff4f');
    }
  }

  // Angled armored chassis: obsidian plating with an acid-green edge.
  fillPolygon([
    [baseX - 145, baseY + 14], [baseX - 122, baseY + 2], [baseX - 51, baseY - 5],
    [baseX + 51, baseY - 5], [baseX + 122, baseY + 2], [baseX + 145, baseY + 14],
    [baseX + 136, baseY + 36], [baseX - 136, baseY + 36]
  ], '#07090b');
  context.strokeStyle = '#1f2a22';
  context.lineWidth = 1.5;
  context.stroke();
  context.save();
  context.strokeStyle = 'rgba(124, 255, 79, 0.6)';
  context.shadowColor = '#7cff4f';
  context.shadowBlur = 8;
  context.stroke();
  context.restore();
  // Aggressive corner blades.
  fillPolygon([
    [baseX - 145, baseY + 14], [baseX - 164, baseY + 27], [baseX - 136, baseY + 30]
  ], '#07090b');
  fillPolygon([
    [baseX + 145, baseY + 14], [baseX + 164, baseY + 27], [baseX + 136, baseY + 30]
  ], '#07090b');
  // Panel seams across the deck.
  context.strokeStyle = 'rgba(124, 255, 79, 0.14)';
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(baseX - 66, baseY + 6);
  context.lineTo(baseX - 56, baseY + 32);
  context.moveTo(baseX + 66, baseY + 6);
  context.lineTo(baseX + 56, baseY + 32);
  context.moveTo(baseX - 130, baseY + 20);
  context.lineTo(baseX + 130, baseY + 20);
  context.stroke();

  // Reinforced side pods with acid feed lines toward the turret.
  fillPolygon([
    [baseX - 132, baseY + 8], [baseX - 61, baseY + 2], [baseX - 49, baseY + 10],
    [baseX - 53, baseY + 33], [baseX - 122, baseY + 33]
  ], '#0d1114');
  fillPolygon([
    [baseX + 132, baseY + 8], [baseX + 61, baseY + 2], [baseX + 49, baseY + 10],
    [baseX + 53, baseY + 33], [baseX + 122, baseY + 33]
  ], '#0d1114');
  context.strokeStyle = '#1c2420';
  context.lineWidth = 1.2;
  context.stroke();
  context.save();
  context.strokeStyle = 'rgba(124, 255, 79, 0.8)';
  context.shadowColor = '#7cff4f';
  context.shadowBlur = 7;
  context.lineWidth = 3;
  context.setLineDash([9, 7]);
  context.lineDashOffset = (performance.now() * -0.045) % 16;
  context.beginPath();
  context.moveTo(baseX - 126, baseY + 17);
  context.lineTo(baseX - 46, baseY + 17);
  context.moveTo(baseX + 126, baseY + 17);
  context.lineTo(baseX + 46, baseY + 17);
  context.stroke();
  context.setLineDash([]);
  context.restore();

  // Central command armor with a glowing reactor conduit.
  fillPolygon([
    [baseX - 51, baseY - 6], [baseX + 51, baseY - 6], [baseX + 58, baseY + 7],
    [baseX + 48, baseY + 34], [baseX - 48, baseY + 34], [baseX - 58, baseY + 7]
  ], '#101418');
  context.strokeStyle = '#26302a';
  context.lineWidth = 1.3;
  context.stroke();
  context.fillStyle = '#04060a';
  context.fillRect(baseX - 43, baseY + 1, 86, 7);
  context.fillStyle = 'rgba(124, 255, 79, 0.9)';
  for (let index = 0; index < 6; index += 1) {
    context.fillRect(baseX - 38 + index * 15, baseY + 2, 8, 2);
  }
  context.save();
  context.shadowColor = '#7cff4f';
  context.shadowBlur = 6 + pulse * 5;
  context.fillStyle = 'rgba(160, 255, 100, 0.8)';
  context.fillRect(baseX - 43, baseY + 6.5, 86, 1.4);
  context.restore();

  // Military ventilation grilles.
  context.fillStyle = '#04060a';
  for (let index = 0; index < 4; index += 1) {
    context.fillRect(baseX - 100 + index * 7, baseY + 19, 4, 10);
    context.fillRect(baseX + 65 + index * 7, baseY + 19, 4, 10);
  }
  context.fillStyle = 'rgba(124, 255, 79, 0.5)';
  context.fillRect(baseX - 100, baseY + 23, 30, 1);
  context.fillRect(baseX + 65, baseY + 23, 30, 1);

  // Hazard chevrons in acid yellow-green on the armor shoulders.
  for (let index = 0; index < 3; index += 1) {
    const left = baseX - 118 + index * 9;
    const right = baseX + 100 + index * 9;
    fillPolygon([[left, baseY + 10], [left + 5, baseY + 9], [left + 9, baseY + 15], [left + 4, baseY + 16]], '#b6ff57');
    fillPolygon([[right, baseY + 9], [right + 5, baseY + 10], [right + 1, baseY + 16], [right - 4, baseY + 15]], '#b6ff57');
  }

  // Armored access hatch with warning rails.
  fillPolygon([
    [baseX - 28, baseY + 12], [baseX + 28, baseY + 12], [baseX + 24, baseY + 33],
    [baseX - 24, baseY + 33]
  ], '#04060a');
  context.strokeStyle = '#1f2a22';
  context.lineWidth = 1.3;
  context.stroke();
  context.fillStyle = '#111a12';
  context.fillRect(baseX - 18, baseY + 17, 36, 2);
  context.fillRect(baseX - 18, baseY + 28, 36, 2);

  context.save();
  context.shadowColor = '#7cff4f';
  context.shadowBlur = 8 + pulse * 7;
  context.fillStyle = '#7cff4f';
  context.fillRect(baseX - 38, baseY + 7, 76, 3);
  context.fillRect(baseX - 133, baseY + 12, 5, 3);
  context.fillRect(baseX + 128, baseY + 12, 5, 3);
  context.restore();

  // Side defense towers: one big twin-barrel mount per pod. Locked pads show
  // the price until the towers are bought in the Armory.
  for (const mount of [[-1, leftTurret, leftTowerOwned], [1, rightTurret, rightTowerOwned]]) {
    const side = mount[0];
    const towerTurret = mount[1];
    const towerOwned = mount[2];
    const towerX = baseX + side * 95;
    const towerY = baseY + 24;
    context.save();
    context.translate(towerX, towerY);
    fillPolygon([[-17, 12], [-13, -13], [13, -13], [17, 12]], '#0d1114');
    context.strokeStyle = '#26302a';
    context.lineWidth = 1.2;
    context.stroke();
    fillPolygon([[-10, 2], [-6, -12], [6, -12], [10, 2], [6, 9], [-6, 9]], '#10161a');
    context.strokeStyle = towerOwned ? '#7cff4f' : '#26302a';
    context.lineWidth = 1.2;
    context.stroke();
    if (towerOwned) {
      context.save();
      context.rotate(towerTurret.aimAngle);
      context.fillStyle = '#04060a';
      context.beginPath();
      context.arc(0, 0, 9, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#7cff4f';
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(4, -4);
      context.lineTo(24, -4);
      context.moveTo(4, 4);
      context.lineTo(24, 4);
      context.stroke();
      context.fillStyle = '#b6ff57';
      context.fillRect(22, -5.5, 3, 3);
      context.fillRect(22, 2.5, 3, 3);
      context.restore();
      context.save();
      context.shadowColor = '#7cff4f';
      context.shadowBlur = 6 + pulse * 4;
      context.fillStyle = 'rgba(160, 255, 100, 0.8)';
      context.beginPath();
      context.arc(0, 0, 4, 0, Math.PI * 2);
      context.fill();
      context.restore();
    } else {
      context.fillStyle = '#04060a';
      context.beginPath();
      context.arc(0, 0, 7, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#3d4a38';
      context.lineWidth = 1.5;
      context.stroke();
      context.fillStyle = 'rgba(124, 255, 79, 0.75)';
      context.font = '700 8px system-ui';
      context.textAlign = 'center';
      context.fillText('5K', 0, -17);
    }
    context.restore();
  }

  // Panel fasteners and identification markings.
  context.fillStyle = '#7cff4f';
  for (const xOffset of [-45, 45]) {
    context.beginPath();
    context.arc(baseX + xOffset, baseY + 12, 1.7, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = '#5d6657';
  context.font = '700 7px system-ui';
  context.textAlign = 'center';
  context.fillText('PGD-01', baseX - 92, baseY + 31);
  context.fillText('PGD-01', baseX + 92, baseY + 31);
  context.fillStyle = '#7cff4f';
  context.font = '800 8px system-ui';
  context.fillText('BASE', baseX, baseY + 26);

  context.restore();
}

function fillPolygon(points, color) {
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index][0], points[index][1]);
  }
  context.closePath();
  context.fill();
}

// ---- Shared weapon detail helpers -------------------------------------------
//
// These keep the gun art hardware-grounded the way real and fictional CIWS
// designs read: counterweight housings at the rear, armored shrouds with
// thermal vents, and small status lights instead of flat single-shape guns.

function drawVents(x, y, count, spacing, width, height, color) {
  context.fillStyle = color;
  for (let index = 0; index < count; index += 1) {
    context.fillRect(x + index * spacing, y, width, height);
  }
}

function drawRivets(points, color) {
  context.fillStyle = color;
  for (const point of points) {
    context.beginPath();
    context.arc(point[0], point[1], 1.1, 0, Math.PI * 2);
    context.fill();
  }
}

function drawStatusLED(x, y, color) {
  context.save();
  context.shadowColor = color;
  context.shadowBlur = 6;
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, 1.6, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawMuzzleBrake(muzzleX, halfWidth, prongLength, bodyWidth, bodyColor) {
  context.fillStyle = bodyColor;
  // Side prongs like a real compensator/muzzle brake.
  context.fillRect(muzzleX, -halfWidth - prongLength, 3, 5);
  context.fillRect(muzzleX, halfWidth + prongLength - 5, 3, 5);
  // Slotted brake face.
  context.fillStyle = '#17334d';
  context.fillRect(muzzleX + 3, -halfWidth, 2, halfWidth * 2);
}

function drawRifle() {
  // Rear counterweight housing.
  fillPolygon([[-17, -4.5], [-10, -6], [-7, -4], [-7, 4], [-10, 6], [-17, 3]], '#233026');
  context.fillStyle = '#0f1512';
  context.fillRect(-15, -3, 3, 6);
  // Armored receiver shroud with rivets and a panel seam.
  fillPolygon([[-13, -6], [0, -8], [7, -4], [7, 5], [-4, 7], [-13, 3]], '#141b17');
  drawRivets([[-8, -5.5], [3, -7], [3, 5.5]], '#39513f');
  // Barrel block and heat shroud.
  context.fillStyle = '#10161a';
  context.fillRect(1, -6, 27, 12);
  context.fillStyle = '#1a231e';
  context.fillRect(7, -9, 22, 3);
  context.fillRect(25, -3, 23, 6);
  // Thermal vents along the shroud.
  drawVents(11, -1.5, 4, 4, 2, 3, 'rgba(124, 255, 79, 0.4)');
  // Ejection port.
  context.fillStyle = '#04060a';
  context.fillRect(9, 2.5, 8, 2);
  // Front sight and muzzle.
  context.fillStyle = '#1a231e';
  context.fillRect(45, -4, 5, 8);
  context.fillStyle = '#04060a';
  context.fillRect(48, -2, 2, 4);
  // Forward grip and angled magazine.
  fillPolygon([[11, 5], [23, 5], [20, 15], [13, 14]], '#18211b');
  context.fillStyle = '#0f1512';
  context.fillRect(5, -3, 12, 3);
  // Charge status light.
  drawStatusLED(-2, -1, '#7cff4f');
}

function drawCannon() {
  // Counterweight block behind the breech.
  context.fillStyle = '#0f1512';
  context.fillRect(-17, -8, 8, 16);
  context.fillStyle = '#1c2620';
  context.fillRect(-15, -6, 4, 12);
  // Breech housing.
  context.fillStyle = '#121814';
  context.fillRect(-9, -12, 28, 24);
  // Barrel feeding drum on the rear deck.
  context.beginPath();
  context.arc(2, 0, 6, 0, Math.PI * 2);
  context.fillStyle = '#04060a';
  context.fill();
  context.strokeStyle = '#7cff4f';
  context.lineWidth = 1.2;
  context.stroke();
  drawRivets([[-4, -9], [-4, 9], [17, -11], [17, 11]], '#04060a');
  // Armored shroud.
  fillPolygon([[8, -13], [28, -10], [33, -6], [33, 6], [28, 10], [8, 13]], '#141b17');
  context.fillStyle = '#10161a';
  context.fillRect(25, -10, 27, 20);
  context.fillStyle = '#1c2620';
  context.fillRect(29, -12, 7, 24);
  context.fillRect(42, -11, 5, 22);
  context.fillStyle = '#1a231e';
  context.fillRect(49, -14, 9, 28);
  context.fillStyle = '#04060a';
  context.fillRect(56, -8, 3, 16);
  drawMuzzleBrake(53, 8, 3, 24, '#10161a');
  context.fillStyle = 'rgba(124, 255, 79, 0.55)';
  context.fillRect(34, -6, 13, 4);
  // Hydraulic recoil cylinder glint.
  drawStatusLED(37, -8, '#7cff4f');
}

function drawMachineGun() {
  // Rear counterweight housing.
  context.fillStyle = '#0f1512';
  context.fillRect(-15, -9, 8, 18);
  // Receiver housing.
  context.fillStyle = '#121814';
  context.fillRect(-7, -13, 28, 26);
  // Belt feed drum on the rear deck.
  context.beginPath();
  context.arc(-2, 0, 5.5, 0, Math.PI * 2);
  context.fillStyle = '#04060a';
  context.fill();
  context.strokeStyle = '#7cff4f';
  context.lineWidth = 1.2;
  context.stroke();
  // Twin barrel shrouds with cooling slots.
  context.fillStyle = '#141b17';
  context.fillRect(13, -11, 11, 22);
  context.fillStyle = '#10161a';
  context.fillRect(20, -10, 33, 5);
  context.fillRect(20, 5, 33, 5);
  drawVents(24, -8.5, 5, 5.5, 2, 1.4, 'rgba(124, 255, 79, 0.4)');
  drawVents(24, 7.1, 5, 5.5, 2, 1.4, 'rgba(124, 255, 79, 0.4)');
  // Flash hiders: pronged, like a real compensator.
  context.fillStyle = '#1a231e';
  context.fillRect(49, -11, 7, 7);
  context.fillRect(49, 4, 7, 7);
  context.fillStyle = '#04060a';
  context.fillRect(54, -9, 3, 3);
  context.fillRect(54, 6, 3, 3);
  drawMuzzleBrake(52.5, 7, 2, 14, '#10161a');
  // Ammunition box feeding the gun.
  fillPolygon([[-14, 12], [-2, 14], [-2, 20], [-14, 17]], '#10161a');
  context.fillStyle = '#1c2620';
  context.fillRect(-13, 13.5, 10, 2);
  // Belt of linked rounds leading into the receiver.
  fillPolygon([[-2, 14], [14, 12], [14, 15.5], [-2, 18]], '#18211b');
  drawVents(0, 14.5, 4, 3.5, 1.6, 2, 'rgba(124, 255, 79, 0.5)');
  // Spent-casing hopper above the feed.
  context.fillStyle = '#18211b';
  context.fillRect(5, 12, 17, 8);
  context.fillStyle = 'rgba(124, 255, 79, 0.35)';
  context.fillRect(23, -7, 20, 2);
  context.fillRect(23, 5, 20, 2);
  drawStatusLED(4, -10, '#b6ff57');
}

function drawSniper() {
  // Recoil counterweight at the rear.
  fillPolygon([[-22, -4], [-16, -5.5], [-13, -3.5], [-13, 3.5], [-16, 5], [-22.5, 2.5]], '#233026');
  context.fillStyle = '#0f1512';
  context.fillRect(-20, -2.5, 3, 5);
  // Receiver and heavy barrel shroud with rib lines.
  fillPolygon([[-16, -5], [-4, -8], [7, -5], [9, 4], [-7, 6], [-16, 2]], '#141b17');
  context.fillStyle = '#10161a';
  context.fillRect(1, -5, 29, 10);
  context.strokeStyle = 'rgba(124, 255, 79, 0.2)';
  context.lineWidth = 1;
  context.beginPath();
  for (const ribX of [30, 36, 42, 48, 54]) {
    context.moveTo(ribX, -2.5);
    context.lineTo(ribX, 2.5);
  }
  context.stroke();
  context.fillStyle = '#1a231e';
  context.fillRect(26, -2.5, 44, 5);
  context.fillStyle = '#1a231e';
  context.fillRect(66, -4, 8, 8);
  drawMuzzleBrake(69, 2.5, 2.5, 8, '#10161a');
  context.fillStyle = '#04060a';
  context.fillRect(72, -2, 3, 4);
  // Barrel rails.
  context.fillStyle = '#121814';
  context.fillRect(6, -9, 31, 3);
  context.fillRect(12, -10, 4, 6);
  context.fillRect(29, -10, 4, 6);
  // Large scope with twin lens glints.
  context.fillStyle = '#0f1512';
  context.fillRect(9, -16, 26, 6);
  context.fillStyle = '#7cff4f';
  context.fillRect(32, -15, 5, 4);
  context.fillStyle = '#e8ffd0';
  context.fillRect(9.5, -15, 2.5, 4);
  fillPolygon([[11, 4], [21, 4], [19, 11], [13, 11]], '#18211b');
  drawStatusLED(37, -7.5, '#7cff4f');
  // Bipod.
  context.strokeStyle = '#39513f';
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(44, 3);
  context.lineTo(38, 13);
  context.moveTo(48, 3);
  context.lineTo(53, 13);
  context.stroke();
}

function drawLaser() {
  const pulse = (Math.sin(performance.now() * 0.008) + 1) / 2;
  const element = activeElement();

  // Capacitor bank at the rear: three glowing charge cells.
  context.fillStyle = '#0f1512';
  context.fillRect(-18, -7, 8, 14);
  drawStatusLED(-14, -3.5, element.color);
  drawStatusLED(-14, 0, element.color);
  drawStatusLED(-14, 3.5, element.color);
  fillPolygon([[-12, -7], [4, -11], [15, -7], [15, 8], [1, 11], [-12, 5]], '#121814');
  // Power conduit from the capacitors into the core.
  context.strokeStyle = '#7cff4f';
  context.lineWidth = 1.3;
  context.beginPath();
  context.moveTo(-10, 0);
  context.lineTo(-2, 0);
  context.stroke();
  fillPolygon([[5, -11], [25, -12], [38, -7], [41, 0], [38, 8], [24, 12], [5, 10]], '#141b17');
  context.strokeStyle = 'rgba(124, 255, 79, 0.6)';
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(10, -8);
  context.lineTo(26, -9);
  context.lineTo(35, -5);
  context.stroke();
  context.fillStyle = '#04060a';
  context.fillRect(30, -4, 10, 8);
  context.fillStyle = '#2c4250';
  context.fillRect(31, -2, 7, 1.5);
  context.fillRect(31, 1, 7, 1.5);
  // Charging coils spaced along the upper rail.
  drawVents(9, -9.5, 3, 6, 3.4, 1.8, 'rgba(124, 255, 79, 0.5)');
  fillPolygon([[36, -7], [48, -6], [55, -3], [55, 3], [48, 6], [36, 7]], '#18211b');

  context.save();
  context.shadowColor = element.color;
  context.shadowBlur = 10 + pulse * 8 + (laserBeam ? 8 : 0);
  fillPolygon([[45, -7], [58, -11], [62, -7], [53, -1], [47, -1]], element.color);
  fillPolygon([[45, 7], [58, 11], [62, 7], [53, 1], [47, 1]], element.color);
  context.fillStyle = element.core;
  context.fillRect(51, -2, 11, 4);

  const coreGradient = context.createRadialGradient(23, 0, 1, 23, 0, 8);
  coreGradient.addColorStop(0, '#f4ffe9');
  coreGradient.addColorStop(0.35, element.core);
  coreGradient.addColorStop(0.7, element.color);
  coreGradient.addColorStop(1, '#12300f');
  context.fillStyle = coreGradient;
  context.beginPath();
  context.arc(23, 0, 7 + pulse * 0.6, 0, Math.PI * 2);
  context.fill();
  context.restore();

  context.strokeStyle = element.core;
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(23, 0, 9, -Math.PI * 0.75, Math.PI * 0.75);
  context.stroke();
  // Focusing rings around the emitter.
  context.strokeStyle = 'rgba(124, 255, 79, 0.55)';
  context.lineWidth = 1;
  context.beginPath();
  context.arc(49, 0, 8.5, -Math.PI * 0.55, Math.PI * 0.55);
  context.stroke();
}

function drawEquippedWeapon() {
  context.lineJoin = 'round';

  if (currentWeapon === 'cannon') {
    drawCannon();
  } else if (currentWeapon === 'machinegun') {
    drawMachineGun();
  } else if (currentWeapon === 'sniper') {
    drawSniper();
  } else if (currentWeapon === 'laser') {
    drawLaser();
  } else {
    drawRifle();
  }
}

function drawPlayer() {
  context.save();
  context.translate(player.x, player.y);

  // Fixed pedestal overlaps the command roof, integrating the gun with the base.
  context.fillStyle = 'rgba(0, 0, 0, 0.32)';
  context.beginPath();
  context.ellipse(0, 23, 29, 7, 0, 0, Math.PI * 2);
  context.fill();
  fillPolygon([[-26, 24], [-20, 5], [20, 5], [26, 24]], '#0d1114');
  context.strokeStyle = '#26302a';
  context.lineWidth = 1.5;
  context.stroke();
  context.fillStyle = '#04060a';
  context.fillRect(-18, 6, 36, 13);
  // Acid feed lines pumping toward the turret on top of the pedestal.
  context.save();
  context.strokeStyle = 'rgba(124, 255, 79, 0.85)';
  context.shadowColor = '#7cff4f';
  context.shadowBlur = 7;
  context.lineWidth = 2.5;
  context.setLineDash([6, 5]);
  context.lineDashOffset = (-performance.now() * 0.05) % 11;
  context.beginPath();
  context.moveTo(-19, 15);
  context.quadraticCurveTo(-8, 13, 0, 5);
  context.moveTo(19, 15);
  context.quadraticCurveTo(8, 13, 0, 5);
  context.stroke();
  context.setLineDash([]);
  context.restore();
  context.fillStyle = 'rgba(124, 255, 79, 0.55)';
  context.fillRect(-22, 20, 44, 4);
  context.fillStyle = '#111a12';
  context.fillRect(-12, 9, 24, 3);

  // Turret behavior: the barrel swings out toward the aim direction and keeps
  // its recoil slide, while the weapon stays viewed from the top — once the
  // barrel crosses vertical the frame mirrors so the detailed side keeps
  // facing up instead of rendering upside-down.
  context.save();
  context.rotate(player.angle);
  if (Math.cos(player.angle) < 0) context.scale(1, -1);
  context.translate(-gunRecoil * 5, 0);
  drawEquippedWeapon();
  context.restore();

  // Turret ring under the gun swing arc.
  context.strokeStyle = 'rgba(143, 182, 213, 0.5)';
  context.lineWidth = 1.6;
  context.beginPath();
  context.arc(0, 1, 10.5, 0, Math.PI * 2);
  context.stroke();

  context.restore();
}

function drawEnemy(enemy) {
  const radius = enemy.radius;
  context.save();
  context.translate(enemy.x, enemy.y);

  if (enemy.type === 'shield') {
    context.fillStyle = 'rgba(91, 159, 245, 0.045)';
    context.beginPath();
    context.arc(0, 0, enemy.shieldRadius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(113, 184, 255, 0.32)';
    context.lineWidth = 1.5;
    context.setLineDash([7, 9]);
    context.stroke();
    context.setLineDash([]);
  }

  if (enemy.type === 'healer' && enemy.healPulse > 0) {
    const target = enemies.find((ally) => ally.id === enemy.healTargetId);
    if (target) {
      context.strokeStyle = `rgba(131, 255, 198, ${Math.min(0.8, enemy.healPulse * 2)})`;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(target.x - enemy.x, target.y - enemy.y);
      context.stroke();
    }
    context.strokeStyle = '#83ffc6';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, radius + 8 + (0.45 - enemy.healPulse) * 25, 0, Math.PI * 2);
    context.stroke();
  }

  context.fillStyle = enemy.color;
  context.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  context.lineWidth = 2;

  if (enemy.type === 'fast') {
    context.beginPath();
    context.moveTo(0, radius + 3);
    context.lineTo(-radius, -radius);
    context.lineTo(radius, -radius);
    context.closePath();
    context.fill();
    context.stroke();
  } else if (enemy.type === 'tank') {
    context.fillRect(-radius, -radius * 0.72, radius * 2, radius * 1.44);
    context.strokeRect(-radius, -radius * 0.72, radius * 2, radius * 1.44);
    context.fillStyle = '#582727';
    context.fillRect(-radius - 4, -radius * 0.75, 6, radius * 1.5);
    context.fillRect(radius - 2, -radius * 0.75, 6, radius * 1.5);
    context.fillStyle = enemy.color;
    context.beginPath();
    context.arc(0, 0, radius * 0.48, 0, Math.PI * 2);
    context.fill();
    context.fillRect(-3, 0, 6, radius + 10);
  } else if (enemy.type === 'shield') {
    fillPolygon([[0, -radius], [radius * 0.86, -radius * 0.5], [radius * 0.86, radius * 0.5], [0, radius], [-radius * 0.86, radius * 0.5], [-radius * 0.86, -radius * 0.5]], enemy.color);
    context.stroke();
    context.strokeStyle = '#d9efff';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, radius * 0.58, -Math.PI * 0.75, Math.PI * 0.75);
    context.stroke();
    context.fillStyle = '#d9efff';
    context.fillRect(-3, -7, 6, 14);
  } else if (enemy.type === 'ranged') {
    fillPolygon([[0, -radius], [radius, 0], [0, radius], [-radius, 0]], enemy.color);
    context.stroke();
    context.fillStyle = '#38264f';
    context.fillRect(-7, -4, 14, 6);
    context.fillRect(-3, 0, 6, radius + 8);
    context.fillStyle = '#efdfff';
    context.beginPath();
    context.arc(0, -3, 3, 0, Math.PI * 2);
    context.fill();
  } else {
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    if (enemy.type === 'healer') {
      context.fillStyle = '#effff7';
      context.fillRect(-3, -10, 6, 20);
      context.fillRect(-10, -3, 20, 6);
    } else if (enemy.type === 'splitter') {
      context.fillStyle = '#6b2d25';
      for (let index = 0; index < 5; index += 1) {
        const angle = index / 5 * Math.PI * 2 - Math.PI / 2;
        context.beginPath();
        context.arc(Math.cos(angle) * 8, Math.sin(angle) * 8, 2.5, 0, Math.PI * 2);
        context.fill();
      }
    } else if (enemy.type !== 'mini') {
      context.fillStyle = '#351717';
      context.beginPath();
      context.arc(-radius * 0.3, 2, 2, 0, Math.PI * 2);
      context.arc(radius * 0.3, 2, 2, 0, Math.PI * 2);
      context.fill();
    }
  }

  if (enemy.type === 'boss') {
    if (enemy.name === 'Butters') {
      const lensCenters = [-radius * 0.3, radius * 0.3];
      context.fillStyle = 'rgba(185, 229, 255, 0.28)';
      context.strokeStyle = '#f4f9fc';
      context.lineWidth = 2.5;
      for (const centerX of lensCenters) {
        context.fillRect(centerX - 9, -6, 18, 14);
        context.strokeRect(centerX - 9, -6, 18, 14);
        context.fillStyle = '#ffffff';
        context.fillRect(centerX - 5, -3, 4, 2);
        context.fillStyle = 'rgba(185, 229, 255, 0.28)';
      }
      context.beginPath();
      context.moveTo(lensCenters[0] + 9, -1);
      context.lineTo(lensCenters[1] - 9, -1);
      context.moveTo(lensCenters[0] - 9, -1);
      context.lineTo(-radius + 5, -4);
      context.moveTo(lensCenters[1] + 9, -1);
      context.lineTo(radius - 5, -4);
      context.stroke();
    }

    context.strokeStyle = '#ffb454';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(0, 0, radius + 7, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#ffb454';
    context.font = enemy.name === 'Butters' ? '800 12px system-ui' : '800 10px system-ui';
    context.textAlign = 'center';
    context.fillText(enemy.name.toUpperCase(), 0, -radius - 15);
  }

  const effectTime = performance.now() * 0.006;
  if (enemy.burnTime > 0) {
    context.save();
    context.globalCompositeOperation = 'lighter';
    context.globalAlpha = 0.62;
    context.strokeStyle = '#ff7a45';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, radius + 4 + Math.sin(effectTime + enemy.id) * 1.5, 0, Math.PI * 2);
    context.stroke();
    for (let index = 0; index < 3; index += 1) {
      const angle = effectTime * (1.2 + index * 0.13) + index * Math.PI * 2 / 3;
      context.fillStyle = index === 1 ? '#ffd166' : '#ff7a45';
      context.beginPath();
      context.arc(Math.cos(angle) * radius * 0.72, Math.sin(angle) * radius * 0.72, 2.4 + index * 0.45, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  if (enemy.slowTime > 0) {
    context.save();
    context.fillStyle = 'rgba(125, 231, 255, 0.16)';
    context.beginPath();
    context.arc(0, 0, radius + 1, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(190, 247, 255, 0.82)';
    context.lineWidth = 1.5;
    for (let index = 0; index < 6; index += 1) {
      const angle = index * Math.PI / 3 + effectTime * 0.12;
      context.beginPath();
      context.moveTo(Math.cos(angle) * (radius + 2), Math.sin(angle) * (radius + 2));
      context.lineTo(Math.cos(angle) * (radius + 7), Math.sin(angle) * (radius + 7));
      context.stroke();
    }
    context.restore();
  }

  if (enemy.shockTime > 0) {
    context.save();
    context.globalCompositeOperation = 'lighter';
    context.globalAlpha = Math.min(1, enemy.shockTime * 6);
    context.strokeStyle = '#d8bdff';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, radius + 7, effectTime, effectTime + Math.PI * 1.25);
    context.stroke();
    context.restore();
  }

  // Optional health bar above damaged enemies.
  if (settings.enemyHealthBars && enemy.health < enemy.maxHealth) {
    const barWidth = radius * 2 + 10;
    const barY = -radius - 12;
    const healthFraction = Math.max(0, enemy.health) / Math.max(1, enemy.maxHealth);
    context.fillStyle = 'rgba(8, 13, 10, 0.78)';
    context.fillRect(-barWidth / 2 - 1, barY - 1, barWidth + 2, 6);
    context.fillStyle = healthFraction > 0.5 ? '#58d68d' : healthFraction > 0.25 ? '#ffd166' : '#ff6b6b';
    context.fillRect(-barWidth / 2, barY, barWidth * healthFraction, 4);
  }

  context.restore();
}

function drawLightningArcs() {
  if (lightningArcs.length === 0) return;

  context.save();
  context.globalCompositeOperation = 'lighter';
  context.lineJoin = 'round';
  for (const arc of lightningArcs) {
    const dx = arc.x2 - arc.x1;
    const dy = arc.y2 - arc.y1;
    const length = Math.max(1, Math.hypot(dx, dy));
    const normalX = -dy / length;
    const normalY = dx / length;
    const segments = 8;

    context.globalAlpha = Math.max(0, arc.life / arc.maxLife);
    context.shadowColor = '#c39aff';
    context.shadowBlur = 12;
    context.beginPath();
    for (let index = 0; index <= segments; index += 1) {
      const amount = index / segments;
      const jitter = index === 0 || index === segments ? 0 : (Math.random() - 0.5) * Math.min(24, length * 0.2);
      const x = arc.x1 + dx * amount + normalX * jitter;
      const y = arc.y1 + dy * amount + normalY * jitter;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.strokeStyle = '#c39aff';
    context.lineWidth = 4;
    context.stroke();
    context.strokeStyle = '#f3e9ff';
    context.lineWidth = 1.3;
    context.stroke();
  }
  context.restore();
}

function render() {
  context.clearRect(0, 0, width, height);
  drawSpaceBackground();

  context.save();
  if (screenShake > 0 && settings.screenShake) {
    context.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
  }

  // Optional aiming guide from the gun to the current aim point.
  if (settings.aimGuide && state === 'playing') {
    context.save();
    context.strokeStyle = 'rgba(88, 214, 141, 0.45)';
    context.lineWidth = 1;
    context.setLineDash([6, 8]);
    context.beginPath();
    context.moveTo(player.x, player.y);
    context.lineTo(aim.x, aim.y);
    context.stroke();
    context.setLineDash([]);
    context.restore();
  }

  drawBase();

  for (const particle of particles) {
    context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    context.fillStyle = particle.color;
    context.fillRect(particle.x - 2, particle.y - 2, 4, 4);
  }
  context.globalAlpha = 1;

  if (laserBeam) {
    const element = activeElement();
    context.save();
    context.shadowColor = element.color;
    context.shadowBlur = 14;
    for (const beam of laserBeam.beams) {
      context.strokeStyle = hexToRgba(element.color, 0.28);
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(beam.startX, beam.startY);
      context.lineTo(beam.endX, beam.endY);
      context.stroke();
      context.strokeStyle = element.color;
      context.lineWidth = 5;
      context.stroke();
      context.strokeStyle = element.core;
      context.lineWidth = 1.5;
      context.stroke();
      context.fillStyle = element.core;
      context.beginPath();
      context.arc(beam.endX, beam.endY, 5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  for (const bullet of bullets) {
    const element = elementDefinition(bullet.element);
    // Uninfused shots are lime plasma; elemental infusions keep their colors.
    const fallbackColor = bullet.kind === 'cannon' ? '#8fff3f' : bullet.kind === 'sniper' ? '#c6ff66' : '#7cff4f';
    context.save();
    if (element) {
      context.shadowColor = element.color;
      context.shadowBlur = 10;
    } else {
      context.shadowColor = '#54e01e';
      context.shadowBlur = 9;
    }
    context.strokeStyle = bullet.critical ? '#ff8ef2' : element ? element.color : fallbackColor;
    context.lineWidth = bullet.kind === 'cannon' ? 6 : bullet.kind === 'sniper' ? 2 : 3;
    context.beginPath();
    context.moveTo(bullet.x, bullet.y);
    context.lineTo(bullet.x - bullet.vx * 0.012, bullet.y - bullet.vy * 0.012);
    context.stroke();

    if (bullet.kind === 'cannon' || element || true) {
      context.fillStyle = element ? element.core : '#e8ffd0';
      context.beginPath();
      context.arc(bullet.x, bullet.y, bullet.kind === 'cannon' ? bullet.radius : Math.max(2, bullet.radius * 0.65), 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  for (const projectile of enemyProjectiles) {
    context.strokeStyle = 'rgba(186, 140, 255, 0.55)';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(projectile.previousX, projectile.previousY);
    context.lineTo(projectile.x, projectile.y);
    context.stroke();
    context.fillStyle = '#e6d2ff';
    context.beginPath();
    context.arc(projectile.x, projectile.y, 4, 0, Math.PI * 2);
    context.fill();
  }

  for (const shot of turretBullets) {
    context.save();
    context.shadowColor = '#54e01e';
    context.shadowBlur = 9;
    context.strokeStyle = '#7cff4f';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(shot.x, shot.y);
    context.lineTo(shot.x - shot.vx * 0.01, shot.y - shot.vy * 0.01);
    context.stroke();
    context.fillStyle = '#e8ffd0';
    context.beginPath();
    context.arc(shot.x, shot.y, 1.8, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  for (const enemy of enemies) {
    drawEnemy(enemy);
  }

  drawLightningArcs();
  drawPlayer();

  if (state === 'playing') {
    context.strokeStyle = 'rgba(142, 230, 174, 0.7)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(aim.x, Math.min(aim.y, player.y - 20), 8, 0, Math.PI * 2);
    context.moveTo(aim.x - 13, Math.min(aim.y, player.y - 20));
    context.lineTo(aim.x - 5, Math.min(aim.y, player.y - 20));
    context.moveTo(aim.x + 5, Math.min(aim.y, player.y - 20));
    context.lineTo(aim.x + 13, Math.min(aim.y, player.y - 20));
    context.stroke();
  }

  if (levelUpTimer > 0 && state === 'playing') {
    context.globalAlpha = Math.min(1, levelUpTimer);
    context.fillStyle = '#8ee6ae';
    context.font = '800 25px system-ui';
    context.textAlign = 'center';
    context.fillText(`GUN LEVEL ${gunLevel}`, width / 2, 65);
    if (weaponDefinitions.some((weapon) => weapon.requiredLevel === gunLevel)) {
      context.fillStyle = '#ffd166';
      context.font = '700 12px system-ui';
      context.fillText('NEW WEAPON AVAILABLE IN THE ARMORY', width / 2, 86);
    }
    context.globalAlpha = 1;
  }

  context.restore();
}

function pointerPosition(event) {
  const rectangle = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rectangle.left) * width / rectangle.width,
    y: (event.clientY - rectangle.top) * height / rectangle.height
  };
}

canvas.addEventListener('pointerdown', (event) => {
  if (state !== 'playing') return;
  const position = pointerPosition(event);
  aim.x = position.x;
  aim.y = position.y;
  firing = true;
  canvas.setPointerCapture(event.pointerId);
  canvas.focus({ preventScroll: true });
});

canvas.addEventListener('pointermove', (event) => {
  const position = pointerPosition(event);
  aim.x = position.x;
  aim.y = position.y;
});

canvas.addEventListener('pointerup', () => {
  firing = false;
});

canvas.addEventListener('pointercancel', () => {
  firing = false;
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());

document.querySelector('#start-button').addEventListener('click', startGame);
document.querySelector('#retry-button').addEventListener('click', startGame);
document.querySelector('#resume-button').addEventListener('click', () => togglePause());
nextWaveButton.addEventListener('click', () => {
  if (state === 'paused-armory') togglePause();
  else startWave(wave + 1);
});
pauseArmoryButton.addEventListener('click', showPauseArmory);
pauseButton.addEventListener('click', () => togglePause());

repairButton.addEventListener('click', buyRepair);
for (const button of armoryTabs) {
  button.addEventListener('click', () => setArmoryTab(button.dataset.armoryTab));
}

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' && state === 'playing') {
    event.preventDefault();
    spaceFiring = true;
  }

  if ((event.code === 'KeyP' || event.code === 'Escape') && !event.repeat) {
    if (state === 'playing' || state === 'paused' || state === 'paused-armory') {
      event.preventDefault();
      togglePause();
    }
  }

  if (event.code === 'KeyM' && !event.repeat) {
    settings.sound = !gameAudio.toggleMute();
    saveSettings();
    optionControls.sound.checked = settings.sound;
  }

  if (event.code === 'KeyE' && !event.repeat) {
    cycleElement();
  }
});

window.addEventListener('keyup', (event) => {
  if (event.code === 'Space') spaceFiring = false;
});

window.addEventListener('blur', () => {
  firing = false;
  spaceFiring = false;
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') togglePause(true);
});

let fpsSmoothed = 0;
let fpsUpdateTimer = 0;

function gameLoop(timestamp) {
  const rawDelta = (timestamp - lastTime) / 1000;
  const deltaTime = Math.min(rawDelta, 0.033);
  lastTime = timestamp;
  if (rawDelta > 0) {
    fpsSmoothed = fpsSmoothed * 0.9 + (1 / Math.max(rawDelta, 0.0005)) * 0.1;
  }
  fpsUpdateTimer -= deltaTime;
  if (settings.showFps) {
    if (fpsUpdateTimer <= 0) {
      fpsUpdateTimer = 0.4;
      fpsReadout.textContent = `FPS ${Math.round(fpsSmoothed)}`;
    }
    fpsReadout.hidden = false;
  } else {
    fpsReadout.hidden = true;
  }
  update(deltaTime);
  render();
  requestAnimationFrame(gameLoop);
}

buildWeaponCards();
buildElementCards();
buildSkillTrees();
setArmoryTab('weapons');
updateWeaponUI();
updateElementUI();
new ResizeObserver(resizeCanvas).observe(canvas);
resizeCanvas();
updateHUD();
requestAnimationFrame(gameLoop);

// ---- Installable app (PWA) wiring ------------------------------------------

// Register the service worker for the hosted browser version only. The Electron
// desktop build loads these same files over file://, where service workers
// cannot install, so registration is skipped there.
if ('serviceWorker' in navigator) {
  const isSecureHost =
    location.protocol === 'https:' ||
    location.hostname === 'localhost' ||
    location.hostname === '127.0.0.1';

  if (isSecureHost) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
}

// Show the install button when the browser offers one-tap installation
// (Android browsers and desktop Chrome; iOS installs via Share > Add to Home Screen).
const installButton = document.querySelector('#install-button');

if (installButton) {
  let installPromptEvent = null;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPromptEvent = event;
    installButton.hidden = false;
  });

  installButton.addEventListener('click', async () => {
    if (!installPromptEvent) return;
    installButton.hidden = true;
    const choice = await installPromptEvent.prompt();
    if (!choice || choice.outcome !== 'accepted') {
      installButton.hidden = false;
    }
    installPromptEvent = null;
  });

  window.addEventListener('appinstalled', () => {
    installButton.hidden = true;
  });
}

// ---- Cloud: sign-in, account, leaderboard -----------------------------------
//
// Accounts and scores live in a Supabase project (see supabase-config.js and
// supabase-schema.sql). Everything here degrades gracefully: unconfigured or
// offline, the game stays fully playable and just hides the cloud features.

const optionsOverlay = document.querySelector('#options-overlay');
const optionsCloseButton = document.querySelector('#options-close-button');
const optionsButton = document.querySelector('#options-button');
const pauseOptionsButton = document.querySelector('#pause-options-button');
const optionControls = {
  sound: document.querySelector('#opt-sound'),
  showBaseBar: document.querySelector('#opt-base-bar'),
  enemyHealthBars: document.querySelector('#opt-health-bars'),
  screenShake: document.querySelector('#opt-screen-shake'),
  aimGuide: document.querySelector('#opt-aim-guide'),
  showFps: document.querySelector('#opt-fps')
};

function syncOptionsControls() {
  optionControls.sound.checked = settings.sound;
  optionControls.showBaseBar.checked = settings.showBaseBar;
  optionControls.enemyHealthBars.checked = settings.enemyHealthBars;
  optionControls.screenShake.checked = settings.screenShake;
  optionControls.aimGuide.checked = settings.aimGuide;
  optionControls.showFps.checked = settings.showFps;
}

function openOptionsOverlay() {
  closeCloudOverlay(leaderboardOverlay);
  closeCloudOverlay(accountOverlay);
  syncOptionsControls();
  openCloudOverlay(optionsOverlay);
}

for (const [key, input] of Object.entries(optionControls)) {
  input.addEventListener('change', () => {
    settings[key] = input.checked;
    saveSettings();
    if (key === 'sound') gameAudio.setMuted(!input.checked);
  });
}
optionsButton.addEventListener('click', openOptionsOverlay);
pauseOptionsButton.addEventListener('click', openOptionsOverlay);
optionsCloseButton.addEventListener('click', () => closeCloudOverlay(optionsOverlay));

// Apply the saved sound preference at startup.
gameAudio.setMuted(!settings.sound);

const accountOverlay = document.querySelector('#account-overlay');
const accountSignedInView = document.querySelector('#account-signed-in-view');
const accountSignedOutView = document.querySelector('#account-signed-out-view');
const accountEmailText = document.querySelector('#account-email');
const accountNameText = document.querySelector('#account-name');
const accountNameInput = document.querySelector('#account-name-input');
const accountMessage = document.querySelector('#account-message');
const accountSaveButton = document.querySelector('#account-save-button');
const accountSignoutButton = document.querySelector('#account-signout-button');
const accountCloseButton = document.querySelector('#account-close-button');
const authFormTitle = document.querySelector('#auth-form-title');
const signupNameField = document.querySelector('#signup-name-field');
const authNameInput = document.querySelector('#auth-name-input');
const authEmailInput = document.querySelector('#auth-email-input');
const authPasswordInput = document.querySelector('#auth-password-input');
const authMessage = document.querySelector('#auth-message');
const authSubmitButton = document.querySelector('#auth-submit-button');
const authModeButton = document.querySelector('#auth-mode-button');
const leaderboardOverlay = document.querySelector('#leaderboard-overlay');
const leaderboardStatus = document.querySelector('#leaderboard-status');
const leaderboardList = document.querySelector('#leaderboard-list');
const leaderboardPersonal = document.querySelector('#leaderboard-personal');
const leaderboardRefreshButton = document.querySelector('#leaderboard-refresh-button');
const leaderboardCloseButton = document.querySelector('#leaderboard-close-button');
const leaderboardHeaderButton = document.querySelector('#leaderboard-header-button');
const menuLeaderboardButton = document.querySelector('#menu-leaderboard-button');
const menuSigninButton = document.querySelector('#menu-signin-button');
const gameoverLeaderboardButton = document.querySelector('#gameover-leaderboard-button');
const gameoverSigninButton = document.querySelector('#gameover-signin-button');
const gameoverScoreStatus = document.querySelector('#gameover-score-status');

let authMode = 'signin';
let resumeAfterCloudOverlay = false;
let pendingScore = null;
let leaderboardLoadToken = 0;

function cloudOverlayIsOpen() {
  return !accountOverlay.hidden || !leaderboardOverlay.hidden || !optionsOverlay.hidden;
}

function openCloudOverlay(overlay) {
  if (state === 'playing') {
    // Reading the board while a wave is live would leave the base undefended.
    togglePause();
    resumeAfterCloudOverlay = true;
  }
  overlay.hidden = false;
}

function closeCloudOverlay(overlay) {
  overlay.hidden = true;
  if (!cloudOverlayIsOpen() && resumeAfterCloudOverlay) {
    resumeAfterCloudOverlay = false;
    if (state === 'paused') togglePause();
  }
}

// While an account or leaderboard panel is open, swallow game keys (Space,
// P, M, E) so nothing happens behind the dialog, and close on Escape.
window.addEventListener('keydown', (event) => {
  if (!cloudOverlayIsOpen()) return;
  const target = event.target;
  const isField = target instanceof HTMLElement
    && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
  if (event.code === 'Escape') {
    event.preventDefault();
    if (!accountOverlay.hidden) closeCloudOverlay(accountOverlay);
    if (!leaderboardOverlay.hidden) closeCloudOverlay(leaderboardOverlay);
    if (!optionsOverlay.hidden) closeCloudOverlay(optionsOverlay);
    return;
  }
  if (isField) return;
  event.stopImmediatePropagation();
}, true);

function onCloudSessionChanged() {
  syncMenuSigninButton();
  if (accountPanelIsOpen()) syncAccountView();
  if (pendingScore && Cloud.isSignedIn()) {
    const { finalWave, finalKills } = pendingScore;
    pendingScore = null;
    gameoverSigninButton.hidden = true;
    if (!gameoverOverlay.hidden) reportGameOverToLeaderboard(finalWave, finalKills);
  }
}

function syncMenuSigninButton() {
  const user = Cloud.getUser();
  menuSigninButton.textContent = user
    ? Cloud.getDisplayName() || user.email || 'Account'
    : 'Sign in';
}

// ---- Game over posting --------------------------------------------------------

async function reportGameOverToLeaderboard(finalWave, finalKills) {
  gameoverSigninButton.hidden = true;
  if (!Cloud.isConfigured()) {
    gameoverScoreStatus.textContent = 'Leaderboard is not configured on this copy yet.';
    return;
  }
  if (!Cloud.isSignedIn()) {
    pendingScore = { finalWave, finalKills };
    gameoverScoreStatus.textContent = 'That was a run worth keeping. Sign in and it will post to the leaderboard.';
    gameoverSigninButton.hidden = false;
    return;
  }
  gameoverScoreStatus.textContent = 'Posting your best run…';
  const result = await Cloud.reportGameOver(finalWave, finalKills);
  if (result.submitted) {
    const bestText = result.best
      ? `Personal best: wave ${result.best.wave} · ${result.best.kills} kills`
      : 'Score saved';
    const rankText = result.rank > 0 ? ` Global rank #${result.rank}.` : '';
    gameoverScoreStatus.textContent = `${bestText}.${rankText}`;
  } else if (result.reason === 'signed-out') {
    pendingScore = { finalWave, finalKills };
    gameoverSigninButton.hidden = false;
    gameoverScoreStatus.textContent = 'Your session ended. Sign in to keep your best run on the leaderboard.';
  } else {
    gameoverScoreStatus.textContent = `Could not post your score: ${result.reason}`;
  }
}

// ---- Account / auth modal -----------------------------------------------------

function accountPanelIsOpen() {
  return !accountOverlay.hidden;
}

function openAccountOverlay() {
  closeCloudOverlay(leaderboardOverlay);
  syncAccountView();
  openCloudOverlay(accountOverlay);
}

function syncAccountView() {
  const user = Cloud.getUser();
  if (user) {
    accountSignedInView.hidden = false;
    accountSignedOutView.hidden = true;
    accountEmailText.textContent = user.email || '(no email)';
    accountNameText.textContent = Cloud.getDisplayName() || '(not set)';
    accountNameInput.value = Cloud.getDisplayName() || '';
    accountMessage.textContent = '';
  } else {
    accountSignedInView.hidden = true;
    accountSignedOutView.hidden = false;
    if (authMode !== 'signin' && authMode !== 'signup') authMode = 'signin';
    syncAuthFormMode();
  }
}

function setAuthMode(nextMode) {
  authMode = nextMode;
  syncAuthFormMode();
}

function syncAuthFormMode() {
  const isSignup = authMode === 'signup';
  authFormTitle.textContent = isSignup ? 'Create account' : 'Sign in';
  signupNameField.hidden = !isSignup;
  authPasswordInput.autocomplete = isSignup ? 'new-password' : 'current-password';
  authSubmitButton.textContent = isSignup ? 'Create account' : 'Sign in';
  authModeButton.textContent = isSignup ? 'Have an account? Sign in instead' : 'New commander? Create an account';
  authMessage.textContent = '';
}

function authBusy(isBusy) {
  authSubmitButton.disabled = isBusy;
  authModeButton.disabled = isBusy;
}

function getCloudErrorText(error) {
  if (error instanceof Cloud.CloudError) {
    if (error.code === 'unconfigured') {
      return 'Leaderboard is not configured on this copy of the game.';
    }
    if (error.code === 'network') {
      return 'Could not reach the leaderboard service. Check your connection and try again.';
    }
    if (error.status === 400 || error.status === 401 || error.status === 403) {
      return 'Email or password was not accepted.';
    }
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}

async function submitAuth() {
  if (authSubmitButton.disabled) return;
  const email = authEmailInput.value.trim();
  const password = authPasswordInput.value;
  if (!email || !email.includes('@')) {
    authMessage.textContent = 'Enter a valid email address.';
    return;
  }
  if (password.length < 6) {
    authMessage.textContent = 'Password must be at least 6 characters.';
    return;
  }
  authBusy(true);
  authMessage.textContent = 'Contacting the defence network…';
  try {
    if (authMode === 'signup') {
      const result = await Cloud.signUp(email, password, authNameInput.value);
      if (result.confirmationRequired) {
        setAuthMode('signin');
        authMessage.textContent = 'Account created. Confirm the email, then sign in.';
        return;
      }
    } else {
      await Cloud.signIn(email, password);
    }
    authEmailInput.value = '';
    authPasswordInput.value = '';
    onCloudSessionChanged();
    closeCloudOverlay(accountOverlay);
  } catch (error) {
    authMessage.textContent = getCloudErrorText(error);
  } finally {
    authBusy(false);
  }
}

async function saveAccountName() {
  accountMessage.textContent = 'Saving…';
  try {
    await Cloud.updateDisplayName(accountNameInput.value);
    onCloudSessionChanged();
    accountMessage.textContent = 'Commander name saved.';
  } catch (error) {
    accountMessage.textContent = getCloudErrorText(error);
  }
}

async function signOutAccount() {
  accountMessage.textContent = 'Signing out…';
  try {
    await Cloud.signOut();
    onCloudSessionChanged();
    closeCloudOverlay(accountOverlay);
  } catch (error) {
    accountMessage.textContent = getCloudErrorText(error);
  }
}

// ---- Leaderboard modal --------------------------------------------------------

function openLeaderboardOverlay() {
  closeCloudOverlay(accountOverlay);
  openCloudOverlay(leaderboardOverlay);
  refreshLeaderboard();
}

async function refreshLeaderboard() {
  const loadToken = ++leaderboardLoadToken;
  if (!Cloud.isConfigured()) {
    leaderboardList.hidden = true;
    leaderboardPersonal.hidden = true;
    leaderboardStatus.textContent = 'Leaderboard is not configured on this copy yet. '
      + 'Add your project URL and public anon key to supabase-config.js to bring it online.';
    return;
  }
  leaderboardStatus.textContent = 'Loading…';
  let signedInUserId = null;
  const currentUser = Cloud.getUser();
  if (currentUser) signedInUserId = currentUser.id;

  try {
    const entries = await Cloud.fetchLeaderboard(10);
    if (loadToken !== leaderboardLoadToken || leaderboardOverlay.hidden) return;

    leaderboardList.textContent = '';
    if (entries.length === 0) {
      leaderboardStatus.textContent = 'No scores on the board yet. Be the first to hold the line.';
      leaderboardList.hidden = true;
    } else {
      leaderboardStatus.textContent = '';
      leaderboardList.hidden = false;
      entries.forEach((entry, index) => {
        const row = document.createElement('li');
        row.className = 'leaderboard-row';
        if (entry.userId && signedInUserId && entry.userId === signedInUserId) {
          row.classList.add('leaderboard-row--self');
        }
        const rank = document.createElement('span');
        rank.className = 'leaderboard-rank';
        rank.textContent = String(index + 1);

        const name = document.createElement('span');
        name.className = 'leaderboard-name';
        name.textContent = entry.name;

        const score = document.createElement('span');
        score.className = 'leaderboard-score';
        score.textContent = `Wave ${entry.wave} · ${entry.kills}`;

        row.append(rank, name, score);
        leaderboardList.append(row);
      });
    }

    if (Cloud.isSignedIn()) {
      const best = await Cloud.fetchMyBest().catch(() => null);
      if (loadToken !== leaderboardLoadToken || leaderboardOverlay.hidden) return;
      if (best) {
        leaderboardPersonal.textContent = `Your best: wave ${best.wave} · ${best.kills} kills`;
        leaderboardPersonal.hidden = false;
      } else {
        leaderboardPersonal.textContent = 'You have not posted a score yet.';
        leaderboardPersonal.hidden = false;
      }
    } else {
      leaderboardPersonal.hidden = true;
    }
  } catch (error) {
    if (loadToken !== leaderboardLoadToken) return;
    leaderboardList.hidden = true;
    leaderboardPersonal.hidden = true;
    leaderboardStatus.textContent = getCloudErrorText(error);
  }
}

// ---- Wiring -------------------------------------------------------------------

menuLeaderboardButton.addEventListener('click', openLeaderboardOverlay);
gameoverLeaderboardButton.addEventListener('click', openLeaderboardOverlay);
leaderboardHeaderButton.addEventListener('click', openLeaderboardOverlay);
leaderboardRefreshButton.addEventListener('click', refreshLeaderboard);
leaderboardCloseButton.addEventListener('click', () => closeCloudOverlay(leaderboardOverlay));
menuSigninButton.addEventListener('click', openAccountOverlay);
gameoverSigninButton.addEventListener('click', () => {
  setAuthMode('signup');
  openAccountOverlay();
});
accountCloseButton.addEventListener('click', () => closeCloudOverlay(accountOverlay));
authModeButton.addEventListener('click', () => setAuthMode(authMode === 'signup' ? 'signin' : 'signup'));
authSubmitButton.addEventListener('click', submitAuth);
accountSignoutButton.addEventListener('click', signOutAccount);
accountSaveButton.addEventListener('click', saveAccountName);

function wireCloudFields() {
  const enterSubmit = (input, handler) => {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        handler();
      }
    });
  };
  enterSubmit(authEmailInput, submitAuth);
  enterSubmit(authPasswordInput, submitAuth);
  enterSubmit(authNameInput, submitAuth);
  enterSubmit(accountNameInput, saveAccountName);
}

wireCloudFields();
syncMenuSigninButton();
