const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync('app/src/main/assets/index.html', 'utf8');
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
assert(scripts.length, 'embedded script missing');
const script = scripts.join('\n');

const elements = new Map();
let activeInputs = [];
const ctx2d = new Proxy({
  createLinearGradient() { return { addColorStop() {} }; },
  createRadialGradient() { return { addColorStop() {} }; }
}, {
  get(target, key) { return key in target ? target[key] : () => {}; },
  set(target, key, value) { target[key] = value; return true; }
});

function element(id) {
  if (!elements.has(id)) {
    const classes = new Set(id === 'toolModal' ? ['hidden'] : []);
    elements.set(id, {
      id, value: '', innerHTML: '', textContent: '', width: 760, height: 620,
      style: {}, dataset: {}, selectedOptions: [{ text: 'Sun' }],
      classList: {
        add(name) { classes.add(name); },
        remove(name) { classes.delete(name); },
        toggle(name, force) {
          if (force === undefined) classes.has(name) ? classes.delete(name) : classes.add(name);
          else force ? classes.add(name) : classes.delete(name);
        },
        contains(name) { return classes.has(name); }
      },
      addEventListener() {}, setPointerCapture() {}, setAttribute() {},
      focus() {}, scrollIntoView() {},
      closest() { return { querySelector() { return { textContent: id }; } }; },
      getContext(type) { return type === '2d' ? ctx2d : null; }
    });
  }
  return elements.get(id);
}

const document = {
  getElementById: element,
  querySelectorAll(selector) {
    return selector === '#toolFields input[type="number"]' ? activeInputs : [];
  },
  addEventListener() {},
  documentElement: { dataset: {} },
  body: { classList: { add() {}, remove() {} } }
};
const localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
const window = { addEventListener() {}, scrollTo() {}, speechSynthesis: null };
const sandbox = {
  document, localStorage, window, navigator: { onLine: true },
  setTimeout() { return 1; }, setInterval() { return 1; }, clearInterval() {},
  requestAnimationFrame() { return 1; }, cancelAnimationFrame() {},
  console, Date, Math, JSON, Number, String, parseFloat
};
vm.createContext(sandbox);
vm.runInContext(script, sandbox, { timeout: 5000 });

function prepareForm(id) {
  const markup = vm.runInContext("toolForm(" + JSON.stringify(id) + ")", sandbox);
  assert(typeof markup === 'string' && markup.length > 0, 'form missing: ' + id);
  const inputs = [...markup.matchAll(/<input id="([^"]+)"([^>]*)>/g)].map(m => {
    const value = m[2].match(/\bvalue="([^"]*)"/);
    return { id: m[1], value: value ? value[1] : '' };
  });
  for (const item of inputs) element(item.id).value = item.value;
  const selects = [...markup.matchAll(/<select id="([^"]+)">([\s\S]*?)<\/select>/g)];
  for (const m of selects) {
    const opts = [...m[2].matchAll(/<option(?:\s+value="([^"]*)")?[^>]*>([\s\S]*?)<\/option>/g)];
    const chosen = opts.find(o => /selected/.test(o[0])) || opts[0];
    element(m[1]).value = chosen ? (chosen[1] ?? chosen[2].replace(/<[^>]+>/g, '').trim()) : '';
    if (m[1] === 'astroBody') element(m[1]).selectedOptions = [{ text: 'Sun' }];
  }
  activeInputs = inputs.map(x => element(x.id)).filter(x => x.value !== '' || ['astroHs', 'astroHc'].includes(x.id));
  element('toolResult').innerHTML = '';
  return markup;
}

const allTools = [
  'compass','cpa','eta','setdrift','ukc','wind','roll','anchor','converter',
  'latdist','londist','gc','tide','dr','coord','trial','dew','mob','parallel',
  'compassTable','compassCompare','visibility','bearing','tideWindow','wheelOver',
  'airDraft','windLoad','sextant','astroCompass','blind','anchorWatch','logbook'
];
const calcTools = allTools.filter(id => !['mob','parallel','logbook'].includes(id));
for (const id of allTools) prepareForm(id);

for (const id of calcTools) {
  prepareForm(id);
  vm.runInContext("calc(" + JSON.stringify(id) + ")", sandbox, { timeout: 1000 });
  const result = element('toolResult').innerHTML;
  assert(result.includes('<strong>'), 'no result rendered: ' + id);
  assert(!/NaN|Infinity/.test(result), 'invalid numeric result: ' + id + ': ' + result);
  assert(!/Проверь ввод|Вне допустимого диапазона/.test(result), 'default values rejected: ' + id);
}

prepareForm('eta');
element('speed').value = '0';
vm.runInContext("calc('eta')", sandbox);
assert(/Вне допустимого диапазона/.test(element('toolResult').innerHTML), 'ETA must reject zero speed');

prepareForm('cpa');
for (const [id, value] of Object.entries({ ownC: '0', ownS: '10', tC: '0', tS: '10', range: '8', bearing: '45' })) element(id).value = value;
activeInputs = ['bearing','range','ownC','ownS','tC','tS'].map(element);
vm.runInContext("calc('cpa')", sandbox);
assert(/нет относительного движения/.test(element('toolResult').innerHTML), 'CPA zero-relative-speed case');

prepareForm('gc');
for (const [id, value] of Object.entries({ latA: '10', lonA: '20', latB: '10', lonB: '20' })) element(id).value = value;
activeInputs = ['latA','lonA','latB','lonB'].map(element);
vm.runInContext("calc('gc')", sandbox);
assert(/Точки совпадают/.test(element('toolResult').innerHTML), 'great-circle coincident-points case');

prepareForm('airDraft');
element('bridgeClear').value = '20';
activeInputs = ['mastHeight','draftNow','bridgeClear','tideAir','airMargin'].map(element);
vm.runInContext("calc('airDraft')", sandbox);
assert(/НЕГАТИВНЫЙ ЗАПАС/.test(element('toolResult').innerHTML), 'air-draft negative margin case');

vm.runInContext("openTool('cpa')", sandbox);
assert(!element('toolModal').classList.contains('hidden'), 'calculator modal did not open');
assert(/CPA \/ TCPA/.test(element('toolModalContent').innerHTML), 'calculator content missing from modal');
vm.runInContext("closeTool()", sandbox);
assert(element('toolModal').classList.contains('hidden'), 'calculator modal did not close');

for (const [id, value] of Object.entries({
  rOwnC:'0', rOwnS:'10', rBear:'45', rДистанция:'5',
  rTarC:'0', rTarS:'10', rVec:'6', rMode:'relative',
  rVectorMode:'relative', rEcho:'normal', rTrail:'6'
})) element(id).value = value;
vm.runInContext("arpaTrack.sweep=false;drawRadar(false)", sandbox);
assert(/НЕТ ОТНОСИТЕЛЬНОГО ДВИЖЕНИЯ/.test(element('radarInfo').innerHTML), 'ARPA stationary-target rendering failed');
assert(!/NaN|Infinity/.test(element('radarInfo').innerHTML), 'ARPA rendered invalid values');

for (const [id, value] of Object.entries({ lightAngle:'0', lightVessel:'power', lightModel:'tanker', lightPitch:'19', lightZoom:'100' })) element(id).value = value;
vm.runInContext("drawLights()", sandbox);
assert(/Левый бортовой<\/b><small>Видно наблюдателю/.test(element('lightResults').innerHTML), 'port sidelight not visible from ahead');
assert(/Правый бортовой<\/b><small>Видно наблюдателю/.test(element('lightResults').innerHTML), 'starboard sidelight not visible from ahead');
element('lightAngle').value = '90';
vm.runInContext("drawLights()", sandbox);
assert(/Правый бортовой<\/b><small>Видно наблюдателю/.test(element('lightResults').innerHTML), 'starboard sector wrong');
assert(element('lightResults').innerHTML.includes('Левый бортовой'), 'lights list was not rendered');
assert(element('lightAngleLabel').textContent === '090°', 'light bearing label was not updated');
assert(/РЕЗЕРВНЫЙ РЕЖИМ CANVAS/.test(element('glState').textContent), 'WebGL-unavailable fallback status missing');
vm.runInContext("go('lights')", sandbox);
assert(element('lights').classList.contains('active'), 'lights page navigation failed');
vm.runInContext("go('home')", sandbox);
assert(element('home').classList.contains('active'), 'return from lights page failed');


// Offline theory navigation: every embedded topic must render and open a dedicated reader.
vm.runInContext("renderStudy()", sandbox);
const theoryCount = vm.runInContext("topics.length", sandbox);
assert(theoryCount >= 10, 'offline theory catalogue unexpectedly empty');
assert(element('studyList').innerHTML.split('onclick="showTopic(').length - 1 === theoryCount, 'not every theory topic has an open action');
assert(!element('studyList').classList.contains('hidden'), 'theory topic list must be visible when reader is closed');
vm.runInContext("showTopic(0)", sandbox);
assert(!element('studyPanel').classList.contains('hidden'), 'theory reader did not open');
assert(element('studyPanel').classList.contains('study-reader'), 'theory did not open in dedicated reader');
assert(/COLREG/.test(element('studyPanel').innerHTML), 'first theory topic content missing');
vm.runInContext("showTopic(topics.length-1)", sandbox);
assert(/Anchoring and anchor watch/.test(element('studyPanel').innerHTML), 'last theory topic failed to open');
vm.runInContext("renderStudy()", sandbox);
assert(element('studyPanel').classList.contains('hidden'), 'theory reader did not return to topic list');
assert(!element('studyList').classList.contains('hidden'), 'theory topic list did not return');
vm.runInContext("showTopic(0);handleAndroidBack()", sandbox);
assert(!element('studyPanel').classList.contains('study-reader'), 'Android back did not close theory reader');
assert(!element('studyList').classList.contains('hidden'), 'Android back did not restore theory list');

assert(!/cargoMass|draftsurvey|draftcorr|bunker|ballast|ullage|грузовые операции/i.test(script), 'legacy cargo operation code remains');
console.log('PASS: ' + allTools.length + ' forms, ' + calcTools.length + ' calculators, modal, ARPA, lights and validation checks.');
