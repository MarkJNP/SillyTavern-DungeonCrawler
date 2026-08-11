import {
    Generate,
    chat_metadata,
    eventSource,
    event_types,
    extension_prompt_roles,
    extension_prompt_types,
    isGenerating,
    saveSettingsDebounced,
    system_avatar,
    system_message_types,
    systemUserName,
} from '../../../../script.js';
import { extension_settings, getContext, renderExtensionTemplateAsync, saveMetadataDebounced } from '../../../extensions.js';
import { getMessageTimeStamp } from '../../../RossAscends-mods.js';
import { SlashCommand } from '../../../slash-commands/SlashCommand.js';
import { ARGUMENT_TYPE, SlashCommandArgument, SlashCommandNamedArgument } from '../../../slash-commands/SlashCommandArgument.js';
import { SlashCommandParser } from '../../../slash-commands/SlashCommandParser.js';
import { debounce_timeout } from '../../../constants.js';

const EXTENSION_NAME = 'SillyTavern-DungeonCrawler';
const MODULE_KEY = 'third-party/SillyTavern-DungeonCrawler';
const METADATA_KEY = 'dungeonCrawler';
const PROMPT_KEY = 'dungeon-crawler-event';
const PANEL_ID = 'dc-panel';
const MENU_BUTTON_ID = 'dc-menu-button';

const THEMES = {
    dungeon: {
        label: 'Dungeon',
        place: 'an ancient dungeon of worked stone, damp passages, iron doors, and old magic',
        empty: ['a cold crossing', 'a torchlit alcove', 'a cracked guard post'],
        trap: ['pressure plates click underfoot', 'a poisoned needle mechanism arms itself', 'a collapsing ceiling groans'],
        treasure: ['a sealed coffer waits under dust', 'a glint shows behind loose masonry', 'an offering bowl holds something useful'],
        encounter: ['something moves beyond the archway', 'a guardian blocks the path', 'hostile footsteps answer the intrusion'],
        rest: ['a defensible chamber offers a breath of safety', 'a dry storeroom provides brief shelter'],
        lore: ['old carvings reveal part of the dungeon history', 'a ruined plaque names the danger ahead'],
        boss: ['the dungeon heart opens into a threatening lair'],
        exit: ['a way out comes into view, but the dungeon resists being escaped'],
    },
    cave: {
        label: 'Cave',
        place: 'a winding cave system with mineral veins, black water, echoes, and unstable stone',
        empty: ['a quiet limestone pocket', 'a dripping bend', 'a mineral-bright shelf'],
        trap: ['loose stones begin to slide', 'a sinkhole splits open', 'toxic spores puff from a wall crack'],
        treasure: ['crystals glitter in a narrow seam', 'an old pack lies wedged between rocks', 'something shines under shallow water'],
        encounter: ['claws scrape somewhere in the dark', 'a territorial creature stalks the tunnel', 'voices echo from deeper within'],
        rest: ['a warm vent clears the damp air', 'a sheltered grotto offers a pause'],
        lore: ['painted signs mark an older path', 'bones and tools tell a lost expedition story'],
        boss: ['the cavern widens into a predator nest'],
        exit: ['fresh air slips through a distant fissure'],
    },
    forest_ruins: {
        label: 'Forest Ruins',
        place: 'overgrown forest ruins where roots, broken statues, moss, and forgotten wards tangle together',
        empty: ['a moss-covered courtyard', 'a root-choked arch', 'a collapsed shrine path'],
        trap: ['thorn vines snap awake', 'a ward circle flares underfoot', 'a rotten floor gives way'],
        treasure: ['an offering cache hides beneath leaves', 'a statue hand holds a weathered prize', 'a buried satchel rests near a root'],
        encounter: ['eyes watch from the green dark', 'a ruin-bound sentinel stirs', 'a stranger steps from behind a pillar'],
        rest: ['a sunlit clearing softens the tension', 'a dry stone gazebo offers cover'],
        lore: ['tree-carved glyphs explain the fall of this place', 'a mural survives beneath moss'],
        boss: ['the central grove twists around a commanding presence'],
        exit: ['a broken gate opens toward the outer woods'],
    },
    haunted_manor: {
        label: 'Haunted Manor',
        place: 'a haunted manor of candlelit halls, warped portraits, locked rooms, and whispering floors',
        empty: ['a silent parlor', 'a dust-heavy corridor', 'a mirror-lined landing'],
        trap: ['the floorboards lock around the ankles', 'a portrait screams and the room chills', 'a chandelier chain snaps overhead'],
        treasure: ['a jewelry box clicks open', 'a hidden drawer slides free', 'a silver key gleams under a rug'],
        encounter: ['a shape waits at the end of the hall', 'a housebound spirit notices the trespass', 'a door opens by itself'],
        rest: ['a faded bedroom feels briefly untouched by the haunting', 'a locked study offers temporary safety'],
        lore: ['a diary page explains the manor curse', 'family portraits reveal a secret lineage'],
        boss: ['the master chamber exhales a final haunting'],
        exit: ['the front doors unlock with a reluctant groan'],
    },
    scifi_derelict: {
        label: 'Sci-Fi Derelict',
        place: 'a derelict spacecraft with failing lights, sealed bulkheads, exposed conduits, and broken alarms',
        empty: ['a silent junction module', 'an emergency-lit corridor', 'a depressurized observation bay'],
        trap: ['a security grid flickers online', 'the floor loses gravity for a moment', 'a coolant pipe ruptures'],
        treasure: ['a supply locker still has power', 'a data cache survives in a terminal', 'a tool case is magnetized to the wall'],
        encounter: ['movement appears on short-range sensors', 'a malfunctioning drone pivots toward the noise', 'a survivor signal pings nearby'],
        rest: ['a maintenance bay can be sealed for a moment', 'a med nook still has reserve power'],
        lore: ['a corrupted log explains the ship disaster', 'a captain record reveals what went wrong'],
        boss: ['the command core is occupied by the main threat'],
        exit: ['an escape route comes online through damaged systems'],
    },
};

const DIFFICULTIES = {
    easy: { label: 'Easy', traps: 0.08, treasure: 0.22, encounters: 0.18, rest: 0.12, lore: 0.13, intensity: 'gentle, adventurous, and forgiving' },
    normal: { label: 'Normal', traps: 0.14, treasure: 0.18, encounters: 0.24, rest: 0.08, lore: 0.10, intensity: 'tense but fair' },
    hard: { label: 'Hard', traps: 0.22, treasure: 0.13, encounters: 0.30, rest: 0.05, lore: 0.08, intensity: 'dangerous, costly, and demanding' },
    nightmare: { label: 'Nightmare', traps: 0.30, treasure: 0.08, encounters: 0.36, rest: 0.03, lore: 0.06, intensity: 'oppressive, punishing, and high-stakes' },
};

const DEFAULT_SETTINGS = {
    theme: 'dungeon',
    difficulty: 'normal',
    size: 6,
    eventChance: 85,
    autoGenerate: true,
    visibleEvents: true,
};

const DIRECTIONS = {
    north: { dx: 0, dy: -1, icon: 'fa-arrow-up' },
    south: { dx: 0, dy: 1, icon: 'fa-arrow-down' },
    west: { dx: -1, dy: 0, icon: 'fa-arrow-left' },
    east: { dx: 1, dy: 0, icon: 'fa-arrow-right' },
};

const ROOM_ICONS = {
    start: 'S',
    empty: '.',
    trap: '!',
    treasure: '$',
    encounter: 'X',
    rest: '+',
    lore: '?',
    boss: 'B',
    exit: 'E',
};

let settingsTemplate = '';
let pendingPrompt = false;

function clamp(value, min, max) {
    return Math.min(max, Math.max(min, Number(value) || min));
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function normalizeTheme(value) {
    return THEMES[value] ? value : DEFAULT_SETTINGS.theme;
}

function normalizeDifficulty(value) {
    return DIFFICULTIES[value] ? value : DEFAULT_SETTINGS.difficulty;
}

function ensureSettings() {
    extension_settings.dungeonCrawler ??= {};
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
        extension_settings.dungeonCrawler[key] ??= value;
    }
    extension_settings.dungeonCrawler.theme = normalizeTheme(extension_settings.dungeonCrawler.theme);
    extension_settings.dungeonCrawler.difficulty = normalizeDifficulty(extension_settings.dungeonCrawler.difficulty);
    extension_settings.dungeonCrawler.size = clamp(extension_settings.dungeonCrawler.size, 4, 8);
    extension_settings.dungeonCrawler.eventChance = clamp(extension_settings.dungeonCrawler.eventChance, 0, 100);
    extension_settings.dungeonCrawler.autoGenerate = !!extension_settings.dungeonCrawler.autoGenerate;
    extension_settings.dungeonCrawler.visibleEvents = extension_settings.dungeonCrawler.visibleEvents !== false;
    return extension_settings.dungeonCrawler;
}

function getState() {
    return chat_metadata[METADATA_KEY] || null;
}

function setState(state) {
    chat_metadata[METADATA_KEY] = state;
    saveMetadataDebounced();
}

function clearState() {
    delete chat_metadata[METADATA_KEY];
    clearPrompt();
    saveMetadataDebounced();
}

function canUseChat() {
    const context = getContext();
    return Boolean(context.groupId || context.characterId !== undefined);
}

function hashString(value) {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

function createRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state += 0x6D2B79F5;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function pick(list, random) {
    return list[Math.floor(random() * list.length)];
}

function nodeId(x, y) {
    return `${x},${y}`;
}

function connect(nodes, aId, bId) {
    const a = nodes[aId];
    const b = nodes[bId];
    if (!a || !b) return;
    if (!a.connections.includes(bId)) a.connections.push(bId);
    if (!b.connections.includes(aId)) b.connections.push(aId);
}

function getDirectionBetween(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return Object.entries(DIRECTIONS).find(([, dir]) => dir.dx === dx && dir.dy === dy)?.[0] ?? '';
}

function createNode(nodes, x, y) {
    const id = nodeId(x, y);
    nodes[id] ??= { id, x, y, type: 'empty', connections: [] };
    return nodes[id];
}

function weightedRoomType(random, difficultyKey, eventChance) {
    if (random() > eventChance / 100) return 'empty';
    const difficulty = DIFFICULTIES[difficultyKey];
    const weights = [
        ['trap', difficulty.traps],
        ['treasure', difficulty.treasure],
        ['encounter', difficulty.encounters],
        ['rest', difficulty.rest],
        ['lore', difficulty.lore],
        ['empty', 1 - difficulty.traps - difficulty.treasure - difficulty.encounters - difficulty.rest - difficulty.lore],
    ];
    const roll = random();
    let cursor = 0;
    for (const [type, weight] of weights) {
        cursor += Math.max(0, weight);
        if (roll <= cursor) return type;
    }
    return 'empty';
}

function revealAround(state, id) {
    const node = state.map.nodes[id];
    if (!node) return;
    state.visited[id] = true;
    state.revealed[id] = true;
    for (const connectedId of node.connections) {
        state.revealed[connectedId] = true;
    }
}

function generateDungeon({ theme, difficulty, size, eventChance }) {
    const context = getContext();
    const seedText = `${context.chatId || Date.now()}|${theme}|${difficulty}|${size}|${Date.now()}`;
    const seed = hashString(seedText);
    const random = createRandom(seed);
    const nodes = {};
    const startY = Math.floor(size / 2);
    let x = 0;
    let y = startY;
    let current = createNode(nodes, x, y);
    const startId = current.id;

    while (x < size - 1) {
        const choices = [{ x: x + 1, y }];
        if (y > 0) choices.push({ x, y: y - 1 });
        if (y < size - 1) choices.push({ x, y: y + 1 });
        const nextPos = random() < 0.62 ? choices[0] : pick(choices, random);
        const next = createNode(nodes, nextPos.x, nextPos.y);
        connect(nodes, current.id, next.id);
        x = next.x;
        y = next.y;
        current = next;
    }

    const targetCount = Math.round(size * size * (0.52 + random() * 0.16));
    const ids = () => Object.keys(nodes);
    let guard = 0;
    while (ids().length < targetCount && guard < size * size * 12) {
        guard++;
        const base = nodes[pick(ids(), random)];
        const directions = Object.values(DIRECTIONS)
            .map(dir => ({ x: base.x + dir.dx, y: base.y + dir.dy }))
            .filter(pos => pos.x >= 0 && pos.x < size && pos.y >= 0 && pos.y < size);
        if (!directions.length) continue;
        const pos = pick(directions, random);
        const next = createNode(nodes, pos.x, pos.y);
        connect(nodes, base.id, next.id);
    }

    const exit = Object.values(nodes).reduce((best, node) => {
        const score = node.x * 10 + Math.abs(node.y - startY);
        const bestScore = best.x * 10 + Math.abs(best.y - startY);
        return score > bestScore ? node : best;
    }, current);

    const farNodes = Object.values(nodes)
        .filter(node => node.id !== startId && node.id !== exit.id)
        .sort((a, b) => (b.x + Math.abs(b.y - startY)) - (a.x + Math.abs(a.y - startY)));
    const boss = farNodes[0] || exit;

    for (const node of Object.values(nodes)) {
        node.type = weightedRoomType(random, difficulty, eventChance);
        node.connections.sort();
    }
    nodes[startId].type = 'start';
    boss.type = 'boss';
    exit.type = 'exit';

    const state = {
        version: 1,
        active: true,
        seed,
        theme,
        difficulty,
        map: { size, nodes },
        player: { nodeId: startId },
        visited: {},
        revealed: {},
        resolvedEvents: {},
        lastEvent: null,
        log: [],
        createdAt: Date.now(),
    };
    revealAround(state, startId);
    return state;
}

function getCurrentNode(state = getState()) {
    return state?.map?.nodes?.[state.player?.nodeId] ?? null;
}

function getNeighborInDirection(state, direction) {
    const current = getCurrentNode(state);
    if (!current) return null;
    const dir = DIRECTIONS[direction];
    if (!dir) return null;
    return current.connections
        .map(id => state.map.nodes[id])
        .find(node => node && node.x === current.x + dir.dx && node.y === current.y + dir.dy) ?? null;
}

function buildEvent(state, node) {
    const theme = THEMES[state.theme];
    const difficulty = DIFFICULTIES[state.difficulty];
    const random = createRandom(hashString(`${state.seed}|${node.id}|${node.type}`));
    const hook = pick(theme[node.type] || theme.empty, random);
    const directionList = node.connections
        .map(id => getDirectionBetween(node, state.map.nodes[id]))
        .filter(Boolean)
        .join(', ') || 'none';
    const title = `${theme.label} ${node.type.replace('_', ' ')} room`;
    const visible = `Dungeon event: ${hook}.`;
    const prompt = [
        '[Dungeon Crawler Event]',
        `Theme: ${theme.label} (${theme.place}).`,
        `Difficulty: ${difficulty.label}; tone should be ${difficulty.intensity}.`,
        `Room: ${node.type} at ${node.x},${node.y}. Connected exits: ${directionList}.`,
        `Event premise: ${hook}.`,
        'Continue the current adventure from the existing chat context. Treat this as the immediate situation caused by the player entering this room. Do not mention hidden mechanics unless the character naturally would.',
    ].join('\n');
    return { id: `${node.id}:${node.type}`, title, visible, prompt, roomType: node.type, at: node.id, createdAt: Date.now() };
}

function injectPrompt(prompt) {
    getContext().setExtensionPrompt(PROMPT_KEY, prompt, extension_prompt_types.IN_CHAT, 0, false, extension_prompt_roles.SYSTEM);
    pendingPrompt = true;
}

function clearPrompt() {
    getContext().setExtensionPrompt(PROMPT_KEY, '', extension_prompt_types.NONE, 0, false, extension_prompt_roles.SYSTEM);
    pendingPrompt = false;
}

async function addVisibleEvent(event) {
    const settings = ensureSettings();
    if (!settings.visibleEvents) return;
    const context = getContext();
    const text = `<span class="dc-event-message">${escapeHtml(event.title)}</span><br>${escapeHtml(event.visible)}`;
    const message = {
        name: systemUserName,
        force_avatar: system_avatar,
        is_user: false,
        is_system: false,
        send_date: getMessageTimeStamp(),
        mes: text,
        extra: {
            type: system_message_types.NARRATOR,
            isSmallSys: true,
            dungeonCrawler: true,
        },
    };
    context.chat.push(message);
    await eventSource.emit(event_types.MESSAGE_RECEIVED, context.chat.length - 1, 'dungeon-crawler');
    context.addOneMessage(message);
    await context.saveChat();
}

async function maybeAutoGenerate() {
    const settings = ensureSettings();
    if (!settings.autoGenerate) return;
    if (isGenerating()) {
        toastr.info('Dungeon event queued for the next generation.');
        return;
    }
    await Generate('normal', { automatic_trigger: true });
}

async function resolveRoomEvent(state, node) {
    if (!state || !node || ['start', 'empty'].includes(node.type) || state.resolvedEvents[node.id]) {
        renderPanel();
        return;
    }
    const event = buildEvent(state, node);
    state.resolvedEvents[node.id] = event.id;
    state.lastEvent = event;
    state.log.unshift(event);
    state.log = state.log.slice(0, 30);
    setState(state);
    injectPrompt(event.prompt);
    await addVisibleEvent(event);
    renderPanel();
    await maybeAutoGenerate();
}

function newDungeon(overrides = {}) {
    if (!canUseChat()) {
        toastr.warning('Open a character or group chat before starting a dungeon.');
        return null;
    }
    const settings = ensureSettings();
    const options = {
        theme: normalizeTheme(overrides.theme ?? settings.theme),
        difficulty: normalizeDifficulty(overrides.difficulty ?? settings.difficulty),
        size: clamp(overrides.size ?? settings.size, 4, 8),
        eventChance: clamp(overrides.eventChance ?? settings.eventChance, 0, 100),
    };
    const state = generateDungeon(options);
    setState(state);
    clearPrompt();
    renderPanel();
    toastr.success('Dungeon created.');
    return state;
}

async function move(direction) {
    if (!canUseChat()) {
        toastr.warning('Open a character or group chat before moving in a dungeon.');
        return '';
    }
    let state = getState();
    if (!state?.active) {
        state = newDungeon();
        if (!state) return '';
    }
    const next = getNeighborInDirection(state, direction);
    if (!next) {
        toastr.warning(`No connected room to the ${direction}.`);
        return `No connected room to the ${direction}.`;
    }
    state.player.nodeId = next.id;
    revealAround(state, next.id);
    setState(state);
    renderPanel();
    await resolveRoomEvent(state, next);
    return getStatusText(state);
}

function getStatusText(state = getState()) {
    if (!state?.active) return 'No active dungeon in this chat.';
    const node = getCurrentNode(state);
    const exits = node.connections
        .map(id => getDirectionBetween(node, state.map.nodes[id]))
        .filter(Boolean)
        .join(', ') || 'none';
    return `${THEMES[state.theme].label} ${DIFFICULTIES[state.difficulty].label}: room ${node.x},${node.y}, type ${node.type}, exits ${exits}.`;
}

function nodeTitle(state, node) {
    if (!state.revealed[node.id]) return 'Unexplored';
    const status = state.visited[node.id] ? 'visited' : 'revealed';
    return `${node.type} (${node.x},${node.y}) - ${status}`;
}

function getNodeClass(state, node) {
    if (!node) return 'void';
    const classes = ['dc-node'];
    if (!state.revealed[node.id]) classes.push('hidden');
    if (state.revealed[node.id]) classes.push(node.type);
    if (state.player.nodeId === node.id) classes.push('current');
    return classes.join(' ');
}

function renderMap(state) {
    const cells = [];
    for (let y = 0; y < state.map.size; y++) {
        for (let x = 0; x < state.map.size; x++) {
            const node = state.map.nodes[nodeId(x, y)];
            if (!node) {
                cells.push('<div class="dc-node void" aria-hidden="true"></div>');
                continue;
            }
            const visible = state.revealed[node.id];
            const icon = visible ? ROOM_ICONS[node.type] : '';
            cells.push(`<button class="${getNodeClass(state, node)}" title="${escapeHtml(nodeTitle(state, node))}" data-node-id="${escapeHtml(node.id)}" disabled>${escapeHtml(icon)}</button>`);
        }
    }
    return `<div class="dc-map" style="grid-template-columns: repeat(${state.map.size}, 42px);">${cells.join('')}</div>`;
}

function renderRoom(state) {
    const node = getCurrentNode(state);
    const exits = Object.keys(DIRECTIONS).filter(direction => getNeighborInDirection(state, direction));
    const last = state.lastEvent;
    return `
        <div class="dc-room-card">
            <div class="dc-room-title">${escapeHtml(THEMES[state.theme].label)} / ${escapeHtml(DIFFICULTIES[state.difficulty].label)}</div>
            <div class="dc-room-meta">Room ${escapeHtml(node.x)},${escapeHtml(node.y)} - ${escapeHtml(node.type)} - exits: ${escapeHtml(exits.join(', ') || 'none')}</div>
            <div class="dc-controls">
                <button class="menu_button north" data-dc-move="north" title="Move north" ${exits.includes('north') ? '' : 'disabled'}><i class="fa-solid fa-arrow-up"></i></button>
                <button class="menu_button west" data-dc-move="west" title="Move west" ${exits.includes('west') ? '' : 'disabled'}><i class="fa-solid fa-arrow-left"></i></button>
                <button class="menu_button east" data-dc-move="east" title="Move east" ${exits.includes('east') ? '' : 'disabled'}><i class="fa-solid fa-arrow-right"></i></button>
                <button class="menu_button south" data-dc-move="south" title="Move south" ${exits.includes('south') ? '' : 'disabled'}><i class="fa-solid fa-arrow-down"></i></button>
            </div>
            <div class="dc-status-line">${last ? escapeHtml(last.visible) : 'No event has fired yet.'}</div>
        </div>
    `;
}

function renderLog(state) {
    const entries = state.log.length
        ? state.log.map(event => `<div class="dc-log-entry">${escapeHtml(event.title)}<br>${escapeHtml(event.visible)}</div>`).join('')
        : '<div class="dc-log-entry">No events yet.</div>';
    return `<div class="dc-log">${entries}</div>`;
}

function renderSettings() {
    return `<div class="dc-settings">${settingsTemplate}</div>`;
}

function ensurePanel() {
    let panel = document.getElementById(PANEL_ID);
    if (panel) return panel;
    panel = document.createElement('div');
    panel.id = PANEL_ID;
    document.body.appendChild(panel);
    return panel;
}

function bindPanel() {
    const panel = document.getElementById(PANEL_ID);
    if (!panel) return;
    panel.querySelector('#dc-close')?.addEventListener('click', () => panel.classList.remove('open'));
    panel.querySelector('#dc-new')?.addEventListener('click', () => newDungeon(getFormOptions()));
    panel.querySelector('#dc-reset')?.addEventListener('click', () => {
        clearState();
        renderPanel();
        toastr.success('Dungeon reset for this chat.');
    });
    panel.querySelectorAll('[data-dc-move]').forEach(button => {
        button.addEventListener('click', () => move(button.getAttribute('data-dc-move')));
    });
    for (const id of ['dc-theme', 'dc-difficulty', 'dc-size', 'dc-event-chance', 'dc-auto-generate', 'dc-visible-events']) {
        panel.querySelector(`#${id}`)?.addEventListener('change', saveFormSettings);
    }
}

function getFormOptions() {
    return {
        theme: document.getElementById('dc-theme')?.value,
        difficulty: document.getElementById('dc-difficulty')?.value,
        size: document.getElementById('dc-size')?.value,
        eventChance: document.getElementById('dc-event-chance')?.value,
    };
}

function saveFormSettings() {
    const settings = ensureSettings();
    settings.theme = normalizeTheme(document.getElementById('dc-theme')?.value);
    settings.difficulty = normalizeDifficulty(document.getElementById('dc-difficulty')?.value);
    settings.size = clamp(document.getElementById('dc-size')?.value, 4, 8);
    settings.eventChance = clamp(document.getElementById('dc-event-chance')?.value, 0, 100);
    settings.autoGenerate = !!document.getElementById('dc-auto-generate')?.checked;
    settings.visibleEvents = !!document.getElementById('dc-visible-events')?.checked;
    saveSettingsDebounced();
}

function syncSettingsForm() {
    const settings = ensureSettings();
    const fields = {
        'dc-theme': settings.theme,
        'dc-difficulty': settings.difficulty,
        'dc-size': settings.size,
        'dc-event-chance': settings.eventChance,
    };
    for (const [id, value] of Object.entries(fields)) {
        const field = document.getElementById(id);
        if (field) field.value = value;
    }
    const auto = document.getElementById('dc-auto-generate');
    if (auto) auto.checked = settings.autoGenerate;
    const visible = document.getElementById('dc-visible-events');
    if (visible) visible.checked = settings.visibleEvents;
}

function renderPanel() {
    const panel = ensurePanel();
    const state = getState();
    const body = state?.active
        ? `
            <div>${renderMap(state)}</div>
            <div class="dc-side">
                ${renderRoom(state)}
                ${renderSettings()}
                ${renderLog(state)}
            </div>
        `
        : `
            <div class="dc-room-card">
                <div class="dc-room-title">No active dungeon</div>
                <div class="dc-room-meta">Create a dungeon for this chat to begin exploring.</div>
            </div>
            <div class="dc-side">
                ${renderSettings()}
                <div class="dc-log"><div class="dc-log-entry">Dungeon progress is stored per chat.</div></div>
            </div>
        `;

    panel.innerHTML = `
        <div class="dc-header">
            <div class="dc-title">Dungeon Crawler <span class="dc-subtitle">${escapeHtml(state?.active ? getStatusText(state) : 'idle')}</span></div>
            <button id="dc-close" class="menu_button" title="Close"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="dc-body">${body}</div>
        <div class="dc-footer">
            <div class="dc-actions">
                <button id="dc-new" class="menu_button" title="Create a new dungeon"><i class="fa-solid fa-dice-d20"></i> New Dungeon</button>
                <button id="dc-reset" class="menu_button" title="Reset current chat dungeon"><i class="fa-solid fa-trash"></i> Reset</button>
            </div>
            <div class="dc-status-line">Slash: /dungeon-move north</div>
        </div>
    `;
    syncSettingsForm();
    bindPanel();
}

function openPanel() {
    renderPanel();
    document.getElementById(PANEL_ID)?.classList.add('open');
}

function addMenuButton() {
    if (document.getElementById(MENU_BUTTON_ID)) return;
    const button = document.createElement('div');
    button.id = MENU_BUTTON_ID;
    button.className = 'list-group-item flex-container flexGap5 interactable';
    button.tabIndex = 0;
    button.title = 'Open Dungeon Crawler';
    button.innerHTML = '<i class="fa-solid fa-dungeon"></i><span>Dungeon Crawler</span>';
    button.addEventListener('click', openPanel);
    button.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openPanel();
        }
    });
    document.getElementById('extensionsMenu')?.appendChild(button);
}

function registerSlashCommands() {
    SlashCommandParser.addCommandObject(SlashCommand.fromProps({
        name: 'dungeon-new',
        callback: (args) => {
            const state = newDungeon({
                theme: args.theme,
                difficulty: args.difficulty,
                size: args.size,
                eventChance: args.chance,
            });
            return state ? getStatusText(state) : '';
        },
        namedArgumentList: [
            new SlashCommandNamedArgument('theme', 'Theme: dungeon, cave, forest_ruins, haunted_manor, scifi_derelict', ARGUMENT_TYPE.STRING, false, false),
            new SlashCommandNamedArgument('difficulty', 'Difficulty: easy, normal, hard, nightmare', ARGUMENT_TYPE.STRING, false, false),
            new SlashCommandNamedArgument('size', 'Map size from 4 to 8', ARGUMENT_TYPE.NUMBER, false, false),
            new SlashCommandNamedArgument('chance', 'Event chance from 0 to 100', ARGUMENT_TYPE.NUMBER, false, false),
        ],
        returns: 'dungeon status',
        helpString: 'Creates a new Dungeon Crawler dungeon for the current chat.',
    }));

    SlashCommandParser.addCommandObject(SlashCommand.fromProps({
        name: 'dungeon-reset',
        callback: () => {
            clearState();
            renderPanel();
            return 'Dungeon reset for this chat.';
        },
        returns: 'status',
        helpString: 'Resets Dungeon Crawler progress for the current chat.',
    }));

    SlashCommandParser.addCommandObject(SlashCommand.fromProps({
        name: 'dungeon-move',
        callback: async (_, direction) => move(String(direction || '').trim().toLowerCase()),
        unnamedArgumentList: [
            new SlashCommandArgument('Direction: north, south, east, or west.', ARGUMENT_TYPE.STRING, true, false),
        ],
        returns: 'dungeon status',
        helpString: 'Moves through a connected Dungeon Crawler room.',
    }));

    SlashCommandParser.addCommandObject(SlashCommand.fromProps({
        name: 'dungeon-status',
        callback: () => getStatusText(),
        returns: 'dungeon status',
        helpString: 'Shows Dungeon Crawler status for the current chat.',
    }));

    SlashCommandParser.addCommandObject(SlashCommand.fromProps({
        name: 'dungeon-panel',
        callback: () => {
            openPanel();
            return getStatusText();
        },
        returns: 'dungeon status',
        helpString: 'Opens the Dungeon Crawler panel.',
    }));
}

function refreshOnChatChange() {
    clearPrompt();
    renderPanel();
}

export async function init() {
    ensureSettings();
    settingsTemplate = await renderExtensionTemplateAsync(MODULE_KEY, 'settings');
    addMenuButton();
    renderPanel();
    registerSlashCommands();
    eventSource.on(event_types.CHAT_CHANGED, refreshOnChatChange);
    eventSource.on(event_types.GENERATION_ENDED, () => {
        if (pendingPrompt) {
            setTimeout(clearPrompt, debounce_timeout.quick);
        }
    });
    console.log('[Dungeon Crawler] ready.');
}
