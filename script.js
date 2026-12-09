const SUPABASE_URL = 'https://gxnetkaobsydisqaanee.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd4bmV0a2FvYnN5ZGlzcWFhbmVlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MTYwODAsImV4cCI6MjExMjA5MjA4MH0.OitmJDoz-EURHMXDD_qd1q9VDk0HiisfBWCLXeVnJbo';
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentPlayer = null;
let canvas = null;
let ctx = null;
let gameLoop = null;
let timeLoop = null;
let lastDirection = { x: 0, y: 1 };
let tickCount = 0;

const gameState = {
    player: { x: 750, y: 750, health: 100, hunger: 100, energy: 100 },
    resources: { wood: 0, stone: 0, food: 0 },
    resourceLimit: 100,
    stats: { totalRecolectado: 0, diasSobrevividos: 0, edificiosConstruidos: 0, vecesDormidas: 0, almacenes: 0, cosechas: 0, torresConstruidas: 0 },
    tools: { hacha: false, pico: false, martillo: false, arco: false },
    weapons: {
        punos: { nivel: 1, xp: 0, xpNext: 10, daño: 5, critChance: 0.10, failChance: 0.20 },
        arco: { nivel: 1, xp: 0, xpNext: 10, daño: 8, critChance: 0.10, failChance: 0.20, rango: 5 }
    },
    buildings: [],
    farm: null,
    enemies: [],
    map: [],
    time: { day: 1, hour: 8, minute: 0 },
    weather: 'soleado',
    logros: []
};

const MAP_SIZE = 1500;
const TILE = 16;
const TICK_RATE = 1000;
const DAY_LENGTH = 24;
const MINUTES_PER_TICK = 12;
const LIMITE_BASE = 100;
const LIMITE_POR_ALMACEN = 50;
const TORRE_ALCANCE = 3;
const TORRE_DAÑO = 5;
const FARM_TIEMPO_CRECIMIENTO = 3;

const TERRAIN = { GRASS: 0, TREE: 1, ROCK: 2, BUSH: 3 };
const CLIMAS = {
    soleado: { nombre: 'Soleado', icono: '☀️', efecto: 'Normal', regenRecursos: 1.0, consumoEnergia: 1 },
    lluvia: { nombre: 'Lluvia', icono: '🌧️', efecto: 'Recursos x1.5, energía -1 extra', regenRecursos: 1.5, consumoEnergia: 2 },
    sequia: { nombre: 'Sequía', icono: '🌵', efecto: 'Sin regen, hambre +1 extra', regenRecursos: 0, consumoEnergia: 1 },
    tormenta: { nombre: 'Tormenta', icono: '⛈️', efecto: 'Lobos x2 agresivos', regenRecursos: 1.0, consumoEnergia: 3 }
};

const RECETAS_BASICAS = {
    fogata: { nombre: 'Fogata', costo: { wood: 10, stone: 0 }, energia: 5, efecto: 'Calor y cocina', esEdificio: true },
    hacha: { nombre: 'Hacha', costo: { wood: 5, stone: 3 }, energia: 8, efecto: 'Madera x2', esHerramienta: true },
    pico: { nombre: 'Pico', costo: { wood: 5, stone: 5 }, energia: 8, efecto: 'Piedra x2', esHerramienta: true },
    martillo: { nombre: 'Martillo', costo: { wood: 3, stone: 7 }, energia: 8, efecto: 'Construcción -30%', esHerramienta: true },
    arco: { nombre: 'Arco', costo: { wood: 8, stone: 2 }, energia: 10, efecto: 'Ataque a 5 celdas', esHerramienta: true },
    mesa: { nombre: 'Mesa de Trabajo', costo: { wood: 15, stone: 10 }, energia: 12, efecto: 'Crafting avanzado', esEdificio: true },
    antorcha: { nombre: 'Antorcha', costo: { wood: 5, stone: 0 }, energia: 3, efecto: 'Ilumina 4 celdas', esEdificio: true }
};

const RECETAS_MESA = {
    almacen: { nombre: 'Almacén', costo: { wood: 15, stone: 15 }, energia: 10, efecto: '+50 límite recursos' },
    refugio: { nombre: 'Refugio', costo: { wood: 20, stone: 10 }, energia: 15, efecto: 'Dormir y protegerse' },
    muro: { nombre: 'Muro', costo: { wood: 3, stone: 5 }, energia: 5, efecto: 'Bloquea enemigos' },
    torre: { nombre: 'Torre de Defensa', costo: { wood: 25, stone: 20 }, energia: 20, efecto: 'Ataca lobos en radio 3' },
    campo: { nombre: 'Campo de Cultivo', costo: { wood: 12, stone: 8 }, energia: 12, efecto: 'Plantar y cosechar comida' }
};

const LOGROS_DEF = [
    { id: 'primer_dia', nombre: 'Primer día', descripcion: 'Sobrevivir el día 1', icono: '🌅' },
    { id: 'lenador', nombre: 'Leñador novato', descripcion: 'Talar el primer árbol', icono: '🪓' },
    { id: 'minero', nombre: 'Minero novato', descripcion: 'Minar la primera piedra', icono: '⛏️' },
    { id: 'recolector', nombre: 'Recolector', descripcion: 'Recolectar la primera comida', icono: '🌿' },
    { id: 'prometeo', nombre: 'Prometeo', descripcion: 'Construir la primera fogata', icono: '🔥' },
    { id: 'carpintero', nombre: 'Carpintero', descripcion: 'Construir la primera mesa', icono: '🔧' },
    { id: 'arquitecto', nombre: 'Arquitecto', descripcion: 'Construir el primer refugio', icono: '🏠' },
    { id: 'almacenista', nombre: 'Almacenista', descripcion: 'Construir el primer almacén', icono: '📦' },
    { id: 'constructor', nombre: 'Constructor', descripcion: 'Construir el primer muro', icono: '🧱' },
    { id: 'filo', nombre: 'Filo afilado', descripcion: 'Fabricar la primera hacha', icono: '🪓' },
    { id: 'pico_pala', nombre: 'Pico y pala', descripcion: 'Fabricar el primer pico', icono: '⛏️' },
    { id: 'manos_obra', nombre: 'Manos a la obra', descripcion: 'Fabricar el primer martillo', icono: '🔨' },
    { id: 'arquero', nombre: 'Arquero', descripcion: 'Fabricar el primer arco', icono: '🏹' },
    { id: 'iluminador', nombre: 'Iluminador', descripcion: 'Construir la primera antorcha', icono: '🔦' },
    { id: 'amurallado', nombre: 'Amurallado', descripcion: 'Construir 4 muros', icono: '🏰' },
    { id: 'acumulador', nombre: 'Acumulador', descripcion: 'Juntar 100 madera', icono: '🪵' },
    { id: 'cantero', nombre: 'Cantero', descripcion: 'Juntar 100 piedra', icono: '🪨' },
    { id: 'cocinero', nombre: 'Cocinero', descripcion: 'Juntar 50 comida', icono: '🍖' },
    { id: 'superviviente', nombre: 'Superviviente', descripcion: 'Sobrevivir 7 días', icono: '🗓️' },
    { id: 'veterano', nombre: 'Veterano', descripcion: 'Sobrevivir 30 días', icono: '🎖️' },
    { id: 'leyenda', nombre: 'Leyenda', descripcion: 'Sobrevivir 100 días', icono: '👑' },
    { id: 'urbanista', nombre: 'Urbanista', descripcion: 'Construir 5 edificios', icono: '🏘️' },
    { id: 'metropoli', nombre: 'Metrópoli', descripcion: 'Construir 10 edificios', icono: '🌆' },
    { id: 'dormilon', nombre: 'Dormilón', descripcion: 'Dormir 10 veces', icono: '😴' },
    { id: 'coleccionista', nombre: 'Coleccionista', descripcion: 'Recolectar 1000 recursos', icono: '📊' },
    { id: 'cazador', nombre: 'Cazador', descripcion: 'Matar el primer lobo', icono: '🐺' },
    { id: 'arquero_experto', nombre: 'Arquero experto', descripcion: 'Nivel 5 con arco', icono: '🎯' },
    { id: 'luchador', nombre: 'Luchador', descripcion: 'Nivel 5 con puños', icono: '👊' },
    { id: 'agricultor', nombre: 'Agricultor', descripcion: 'Primera cosecha', icono: '🌾' },
    { id: 'guardian', nombre: 'Guardián', descripcion: 'Construir la primera torre', icono: '🗼' }
];

window.addEventListener('DOMContentLoaded', () => {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    const savedUser = localStorage.getItem('supervivenciaUser');
    if (savedUser) {
        document.getElementById('username').value = savedUser;
        entrarJuego();
    }
});

function ajustarCanvas() {
    const wrapper = document.querySelector('.canvas-wrapper');
    if (!wrapper || !canvas) return;
    // Calcular tamaño disponible restando padding y borders
    const rect = wrapper.getBoundingClientRect();
    const w = Math.floor(rect.width) - 4;
    const h = Math.floor(rect.height) - 4;
    if (w < 100 || h < 100) return;
    // Setear resolución interna EXACTA (sin CSS que estire)
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
}

async function entrarJuego() {
    const username = document.getElementById('username').value.trim();
    const msgEl = document.getElementById('login-msg');
    if (username.length < 3) { msgEl.textContent = 'Mínimo 3 caracteres.'; msgEl.className = 'msg error'; return; }
    msgEl.textContent = 'Entrando...'; msgEl.className = 'msg';

    const { data: existing, error: searchError } = await db.from('players').select('*').eq('username', username).single();
    if (searchError && searchError.code !== 'PGRST116') { msgEl.textContent = 'Error de conexión.'; msgEl.className = 'msg error'; return; }

    if (existing) {
        currentPlayer = existing;
        if (existing.game_state) {
            try { Object.assign(gameState, JSON.parse(existing.game_state)); } catch (e) { inicializarJuego(); }
        } else { inicializarJuego(); }
        if (existing.achievements) {
            try { gameState.logros = JSON.parse(existing.achievements); } catch (e) { gameState.logros = []; }
        }
    } else {
        inicializarJuego();
        const { data: newPlayer, error: insertError } = await db.from('players').insert([{ username: username, game_state: JSON.stringify(gameState), achievements: '[]' }]).select().single();
        if (insertError) { msgEl.textContent = 'Error al crear personaje.'; msgEl.className = 'msg error'; return; }
        currentPlayer = newPlayer;
    }

    localStorage.setItem('supervivenciaUser', username);
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');
    document.getElementById('player-name').textContent = username;

    setTimeout(() => { ajustarCanvas(); renderizarMapa(); }, 100);
    window.addEventListener('resize', () => { ajustarCanvas(); renderizarMapa(); });

    actualizarUI();
    actualizarPanelHerramientas();
    actualizarContadorLogros();
    iniciarLoops();
    mostrarMensaje('💡 WASD mover, E recolectar, Q atacar.');
    mostrarMensaje('🌅 Bienvenido al mundo post-apocalíptico.');
}

function inicializarJuego() {
    gameState.map = [];
    for (let y = 0; y < MAP_SIZE; y++) {
        gameState.map[y] = [];
        for (let x = 0; x < MAP_SIZE; x++) {
            const rand = Math.random();
            if (rand < 0.65) gameState.map[y][x] = TERRAIN.GRASS;
            else if (rand < 0.82) gameState.map[y][x] = TERRAIN.TREE;
            else if (rand < 0.93) gameState.map[y][x] = TERRAIN.ROCK;
            else gameState.map[y][x] = TERRAIN.BUSH;
        }
    }
    gameState.player.x = Math.floor(MAP_SIZE / 2);
    gameState.player.y = Math.floor(MAP_SIZE / 2);
    gameState.map[gameState.player.y][gameState.player.x] = TERRAIN.GRASS;
    for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -6; dx <= 6; dx++) {
            const nx = gameState.player.x + dx, ny = gameState.player.y + dy;
            if (nx >= 0 && nx < MAP_SIZE && ny >= 0 && ny < MAP_SIZE && (dx !== 0 || dy !== 0)) {
                const rand = Math.random();
                if (rand < 0.25) gameState.map[ny][nx] = TERRAIN.TREE;
                else if (rand < 0.40) gameState.map[ny][nx] = TERRAIN.ROCK;
                else if (rand < 0.50) gameState.map[ny][nx] = TERRAIN.BUSH;
            }
        }
    }
    gameState.enemies = [];
    gameState.logros = [];
    gameState.resourceLimit = LIMITE_BASE;
    gameState.stats.almacenes = 0;
    gameState.weather = 'soleado';
    gameState.farm = null;
}

function iniciarLoops() {
    if (gameLoop) clearInterval(gameLoop);
    if (timeLoop) clearInterval(timeLoop);
    gameLoop = setInterval(renderizarMapa, 1000 / 30);
    timeLoop = setInterval(tickJuego, TICK_RATE);
}

function esNoche() { return gameState.time.hour >= 20 || gameState.time.hour < 6; }

function cambiarClima() {
    const opciones = ['soleado', 'soleado', 'lluvia', 'sequia', 'tormenta'];
    const nuevo = opciones[Math.floor(Math.random() * opciones.length)];
    if (nuevo !== gameState.weather) {
        gameState.weather = nuevo;
        const c = CLIMAS[nuevo];
        mostrarMensaje(`🌦️ Clima cambió a ${c.icono} ${c.nombre}: ${c.efecto}`);
    }
}

function tickJuego() {
    tickCount++;
    gameState.time.minute += MINUTES_PER_TICK;
    if (gameState.time.minute >= 60) { gameState.time.minute = 0; gameState.time.hour += 1; }
    if (gameState.time.hour >= DAY_LENGTH) {
        gameState.time.hour = 0;
        gameState.time.day += 1;
        gameState.stats.diasSobrevividos++;
        verificarLogro('primer_dia', gameState.stats.diasSobrevividos >= 1);
        verificarLogro('superviviente', gameState.stats.diasSobrevividos >= 7);
        verificarLogro('veterano', gameState.stats.diasSobrevividos >= 30);
        verificarLogro('leyenda', gameState.stats.diasSobrevividos >= 100);
        cambiarClima();
        if (gameState.farm && gameState.farm.plantado && gameState.farm.diasCreciendo < FARM_TIEMPO_CRECIMIENTO) {
            gameState.farm.diasCreciendo++;
            if (gameState.farm.diasCreciendo >= FARM_TIEMPO_CRECIMIENTO) {
                mostrarMensaje('🌾 ¡Cosecha lista para recoger!');
            }
        }
    }

    const clima = CLIMAS[gameState.weather];
    if (gameState.time.minute === 0) {
        const hambreExtra = gameState.weather === 'sequia' ? 2 : 1;
        gameState.player.hunger = Math.max(0, gameState.player.hunger - hambreExtra);
        const consumo = esNoche() ? 2 * clima.consumoEnergia : 1 * clima.consumoEnergia;
        gameState.player.energy = Math.max(0, gameState.player.energy - consumo);
        // Regeneración pasiva x2: +3 cada 2 horas de día
        if (!esNoche() && gameState.time.hour % 2 === 0) {
            gameState.player.energy = Math.min(100, gameState.player.energy + 3);
        }
    }

    if (gameState.player.hunger === 0) gameState.player.health = Math.max(0, gameState.player.health - 2);
    if (gameState.player.energy === 0) gameState.player.health = Math.max(0, gameState.player.health - 1);
    if (gameState.player.hunger > 50 && gameState.player.energy > 50) gameState.player.health = Math.min(100, gameState.player.health + 2);

    if (gameState.time.hour === 0 && gameState.time.minute === 0) regenerarRecursos();
    if (gameState.time.minute === 0 && gameState.time.hour % 5 === 0) guardarEstado();

    if (tickCount % 15 === 0) {
        moverEnemigos();
        atacarJugadorDesdeLobos();
        atacarTorres();
    }

    actualizarUI();
    verificarCercaniaMesa();
    verificarCercaniaCampo();
}

function accionComer() {
    if (gameState.resources.food < 1) { mostrarMensaje('❌ No tenés comida.'); return; }
    gameState.resources.food -= 1;
    gameState.player.hunger = Math.min(100, gameState.player.hunger + 20);
    gameState.player.energy = Math.min(100, gameState.player.energy + 10);
    mostrarMensaje('🍖 Comiste. +20 hambre, +10 energía');
    actualizarUI();
    guardarEstado();
}

function atacarJugadorDesdeLobos() {
    if (!esNoche()) return;
    const multiplicador = gameState.weather === 'tormenta' ? 2 : 1;
    gameState.enemies.forEach(lobo => {
        const dist = Math.abs(lobo.x - gameState.player.x) + Math.abs(lobo.y - gameState.player.y);
        if (dist <= 1) {
            gameState.player.health = Math.max(0, gameState.player.health - lobo.daño * multiplicador);
            mostrarMensaje(`🐺 ¡Un lobo te mordió! -${lobo.daño * multiplicador} HP`);
        }
    });
}

function atacarTorres() {
    const torres = gameState.buildings.filter(b => b.tipo === 'torre');
    if (torres.length === 0) return;
    torres.forEach(torre => {
        for (let i = gameState.enemies.length - 1; i >= 0; i--) {
            const lobo = gameState.enemies[i];
            const mismaColumna = lobo.x === torre.x;
            const mismaFila = lobo.y === torre.y;
            const dist = Math.abs(lobo.x - torre.x) + Math.abs(lobo.y - torre.y);
            if ((mismaColumna || mismaFila) && dist <= TORRE_ALCANCE) {
                lobo.health -= TORRE_DAÑO;
                mostrarMensaje(`🗼 Torre atacó a un lobo (-${TORRE_DAÑO})`);
                if (lobo.health <= 0) {
                    gameState.enemies.splice(i, 1);
                    gameState.resources.food += 5;
                    mostrarMensaje('🐺 Lobo eliminado por torre. +5 comida');
                    verificarLogro('cazador', true);
                }
                break;
            }
        }
    });
}

function regenerarRecursos() {
    const factor = CLIMAS[gameState.weather].regenRecursos;
    if (factor === 0) return;
    for (let y = 0; y < MAP_SIZE; y++) {
        for (let x = 0; x < MAP_SIZE; x++) {
            if (gameState.map[y][x] === TERRAIN.GRASS) {
                const rand = Math.random();
                if (rand < 0.08 * factor) gameState.map[y][x] = TERRAIN.TREE;
                else if (rand < 0.12 * factor) gameState.map[y][x] = TERRAIN.ROCK;
                else if (rand < 0.16 * factor) gameState.map[y][x] = TERRAIN.BUSH;
            }
        }
    }
}

function spawnLobo() {
    let x, y, intentos = 0;
    do {
        x = Math.floor(Math.random() * MAP_SIZE);
        y = Math.floor(Math.random() * MAP_SIZE);
        intentos++;
    } while ((Math.abs(x - gameState.player.x) < 8 || Math.abs(y - gameState.player.y) < 8) && intentos < 50);
    if (intentos >= 50) return;
    gameState.enemies.push({ x, y, tipo: 'lobo', health: 20, maxHealth: 20, daño: 10 });
}

function hayMuroEn(x, y) { return gameState.buildings.some(b => b.x === x && b.y === y && b.tipo === 'muro'); }

function moverEnemigos() {
    if (!esNoche()) { gameState.enemies = []; return; }
    if (gameState.enemies.length < 5 && Math.random() < 0.4) spawnLobo();
    gameState.enemies.forEach(lobo => {
        const dx = gameState.player.x - lobo.x;
        const dy = gameState.player.y - lobo.y;
        if (Math.abs(dx) + Math.abs(dy) <= 1) return;
        const moveX = dx !== 0 ? Math.sign(dx) : 0;
        const moveY = dy !== 0 ? Math.sign(dy) : 0;
        let newX = lobo.x + moveX, newY = lobo.y;
        if (newX < 0 || newX >= MAP_SIZE || hayMuroEn(newX, newY)) { newX = lobo.x; newY = lobo.y + moveY; }
        if (newY < 0 || newY >= MAP_SIZE || hayMuroEn(newX, newY)) { newX = lobo.x; newY = lobo.y; }
        if (newX !== lobo.x || newY !== lobo.y) { lobo.x = newX; lobo.y = newY; }
    });
}

function atacarEnemigo(targetX, targetY) {
    if (gameState.player.energy < 5) { mostrarMensaje('⚡ Sin energía para atacar.'); return; }
    const arma = gameState.tools.arco ? gameState.weapons.arco : gameState.weapons.punos;
    const esArco = gameState.tools.arco;
    const rango = esArco ? arma.rango : 1;
    const dist = Math.abs(targetX - gameState.player.x) + Math.abs(targetY - gameState.player.y);
    if (dist > rango) { mostrarMensaje(`❌ Fuera de rango. ${esArco ? 'Arco: 5' : 'Puños: 1'} celda`); return; }
    const enemigoIdx = gameState.enemies.findIndex(e => e.x === targetX && e.y === targetY);
    if (enemigoIdx === -1) { mostrarMensaje('❌ No hay enemigo ahí.'); return; }
    const enemigo = gameState.enemies[enemigoIdx];
    const roll = Math.random();
    let resultado = '', daño = 0;
    if (roll < arma.failChance) { resultado = '❌ Fallaste'; }
    else if (roll < arma.failChance + arma.critChance) { daño = Math.floor(arma.daño * 2); resultado = `💥 ¡CRÍTICO! -${daño} HP`; }
    else { daño = arma.daño; resultado = `⚔️ Golpe -${daño} HP`; }
    enemigo.health -= daño;
    gameState.player.energy -= 5;
    arma.xp += 1;
    if (arma.xp >= arma.xpNext) {
        arma.nivel++; arma.xp = 0; arma.xpNext = Math.floor(arma.xpNext * 1.5);
        arma.daño += 2; arma.critChance = Math.min(0.50, arma.critChance + 0.02); arma.failChance = Math.max(0.02, arma.failChance - 0.02);
        resultado += ` | 🎉 ${esArco ? 'Arco' : 'Puños'} Nv.${arma.nivel}!`;
        if (esArco && arma.nivel >= 5) verificarLogro('arquero_experto', true);
        if (!esArco && arma.nivel >= 5) verificarLogro('luchador', true);
    }
    if (enemigo.health <= 0) {
        gameState.enemies.splice(enemigoIdx, 1);
        gameState.resources.food += 5;
        resultado += ' | 🐺 +5 comida';
        verificarLogro('cazador', true);
    }
    mostrarMensaje(resultado);
    actualizarUI();
    guardarEstado();
}

function atacarDireccion() { atacarEnemigo(gameState.player.x + lastDirection.x, gameState.player.y + lastDirection.y); }

canvas?.addEventListener('click', (e) => {
    if (!currentPlayer) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const tilesX = Math.floor(canvas.width / TILE);
    const tilesY = Math.floor(canvas.height / TILE);
    const startTileX = gameState.player.x - Math.floor(tilesX / 2);
    const startTileY = gameState.player.y - Math.floor(tilesY / 2);
    const tileX = startTileX + Math.floor(clickX / TILE);
    const tileY = startTileY + Math.floor(clickY / TILE);
    if (tileX >= 0 && tileX < MAP_SIZE && tileY >= 0 && tileY < MAP_SIZE) {
        atacarEnemigo(tileX, tileY);
    }
});

function renderizarMapa() {
    if (!ctx || canvas.width === 0) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const tilesX = Math.floor(canvas.width / TILE);
    const tilesY = Math.floor(canvas.height / TILE);
    const startTileX = gameState.player.x - Math.floor(tilesX / 2);
    const startTileY = gameState.player.y - Math.floor(tilesY / 2);

    // Fondo negro para zonas fuera del mapa
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < tilesY; y++) {
        for (let x = 0; x < tilesX; x++) {
            const mapX = startTileX + x;
            const mapY = startTileY + y;
            const screenX = x * TILE;
            const screenY = y * TILE;

            if (mapX < 0 || mapX >= MAP_SIZE || mapY < 0 || mapY >= MAP_SIZE) {
                continue; // Ya está el fondo negro
            }

            const terrain = gameState.map[mapY][mapX];
            ctx.fillStyle = '#2d5016';
            ctx.fillRect(screenX, screenY, TILE, TILE);
            ctx.strokeStyle = '#1f3a0f';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(screenX, screenY, TILE, TILE);

            if (terrain === TERRAIN.TREE) {
                ctx.fillStyle = '#4a2a0a';
                ctx.fillRect(screenX + TILE * 0.4, screenY + TILE * 0.6, TILE * 0.2, TILE * 0.4);
                ctx.fillStyle = '#1a4a0a';
                ctx.beginPath();
                ctx.arc(screenX + TILE / 2, screenY + TILE * 0.4, TILE * 0.35, 0, Math.PI * 2);
                ctx.fill();
            } else if (terrain === TERRAIN.ROCK) {
                ctx.fillStyle = '#888';
                ctx.beginPath();
                ctx.arc(screenX + TILE / 2, screenY + TILE / 2, TILE * 0.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#aaa';
                ctx.beginPath();
                ctx.arc(screenX + TILE * 0.4, screenY + TILE * 0.4, TILE * 0.15, 0, Math.PI * 2);
                ctx.fill();
            } else if (terrain === TERRAIN.BUSH) {
                ctx.fillStyle = '#4a7c23';
                ctx.beginPath();
                ctx.arc(screenX + TILE / 2, screenY + TILE / 2, TILE * 0.25, 0, Math.PI * 2);
                ctx.fill();
            }

            const building = gameState.buildings.find(b => b.x === mapX && b.y === mapY);
            if (building) {
                const colores = { fogata: '#ff6600', refugio: '#8b4513', almacen: '#654321', mesa: '#a0522d', cama: '#d2691e', muro: '#555', trampa: '#8b7355', antorcha: '#ffaa00', torre: '#4a4a6a', campo: '#a0d468' };
                ctx.fillStyle = colores[building.tipo] || '#8b4513';
                ctx.fillRect(screenX + 1, screenY + 1, TILE - 2, TILE - 2);
                ctx.strokeStyle = '#c9a96e';
                ctx.lineWidth = 1;
                ctx.strokeRect(screenX + 1, screenY + 1, TILE - 2, TILE - 2);
                if (building.tipo === 'campo' && gameState.farm && gameState.farm.plantado) {
                    ctx.fillStyle = gameState.farm.diasCreciendo >= FARM_TIEMPO_CRECIMIENTO ? '#ffd700' : '#4a7c23';
                    ctx.beginPath();
                    ctx.arc(screenX + TILE / 2, screenY + TILE / 2, TILE * 0.2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
    }

    // Enemigos
    gameState.enemies.forEach(lobo => {
        const sx = (lobo.x - startTileX) * TILE;
        const sy = (lobo.y - startTileY) * TILE;
        if (sx < -TILE || sx > canvas.width + TILE || sy < -TILE || sy > canvas.height + TILE) return;
        ctx.fillStyle = '#555';
        ctx.beginPath();
        ctx.arc(sx + TILE / 2, sy + TILE / 2, TILE * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(sx + 1, sy - 3, TILE - 2, 3);
        ctx.fillStyle = '#27ae60';
        ctx.fillRect(sx + 1, sy - 3, (TILE - 2) * (lobo.health / lobo.maxHealth), 3);
    });

    // Jugador SIEMPRE en el centro exacto del canvas
    const playerScreenX = Math.floor(tilesX / 2) * TILE + TILE / 2;
    const playerScreenY = Math.floor(tilesY / 2) * TILE + TILE / 2;
    
    ctx.fillStyle = '#3498db';
    ctx.beginPath();
    ctx.arc(playerScreenX, playerScreenY, TILE * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Dirección
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playerScreenX, playerScreenY);
    ctx.lineTo(playerScreenX + lastDirection.x * TILE, playerScreenY + lastDirection.y * TILE);
    ctx.stroke();

    // Efectos de clima (siempre sobre todo el canvas)
    if (gameState.weather === 'lluvia') {
        ctx.strokeStyle = 'rgba(100, 150, 255, 0.5)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 60; i++) {
            const rx = Math.random() * canvas.width;
            const ry = Math.random() * canvas.height;
            ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 8); ctx.stroke();
        }
    } else if (gameState.weather === 'sequia') {
        ctx.fillStyle = 'rgba(255, 200, 100, 0.15)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else if (gameState.weather === 'tormenta') {
        ctx.fillStyle = 'rgba(20, 10, 40, 0.3)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = 'rgba(150, 150, 255, 0.6)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 80; i++) {
            const rx = Math.random() * canvas.width;
            const ry = Math.random() * canvas.height;
            ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 12); ctx.stroke();
        }
        if (Math.random() < 0.03) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
    }

    // Oscuridad nocturna
    if (esNoche()) {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.fillStyle = 'rgba(0, 0, 30, 0.85)';
        tempCtx.fillRect(0, 0, canvas.width, canvas.height);
        tempCtx.globalCompositeOperation = 'destination-out';
        
        const gradJugador = tempCtx.createRadialGradient(playerScreenX, playerScreenY, 0, playerScreenX, playerScreenY, TILE * 4);
        gradJugador.addColorStop(0, 'rgba(255,255,255,1)');
        gradJugador.addColorStop(0.5, 'rgba(255,255,255,0.7)');
        gradJugador.addColorStop(1, 'rgba(255,255,255,0)');
        tempCtx.fillStyle = gradJugador;
        tempCtx.beginPath();
        tempCtx.arc(playerScreenX, playerScreenY, TILE * 4, 0, Math.PI * 2);
        tempCtx.fill();
        
        gameState.buildings.filter(b => b.tipo === 'antorcha').forEach(a => {
            const ax = (a.x - startTileX) * TILE + TILE / 2;
            const ay = (a.y - startTileY) * TILE + TILE / 2;
            if (ax < 0 || ax > canvas.width || ay < 0 || ay > canvas.height) return;
            const g = tempCtx.createRadialGradient(ax, ay, 0, ax, ay, TILE * 5);
            g.addColorStop(0, 'rgba(255,255,255,1)');
            g.addColorStop(0.6, 'rgba(255,255,255,0.6)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            tempCtx.fillStyle = g;
            tempCtx.beginPath();
            tempCtx.arc(ax, ay, TILE * 5, 0, Math.PI * 2);
            tempCtx.fill();
        });
        
        gameState.buildings.filter(b => b.tipo === 'fogata').forEach(f => {
            const fx = (f.x - startTileX) * TILE + TILE / 2;
            const fy = (f.y - startTileY) * TILE + TILE / 2;
            if (fx < 0 || fx > canvas.width || fy < 0 || fy > canvas.height) return;
            const g = tempCtx.createRadialGradient(fx, fy, 0, fx, fy, TILE * 3);
            g.addColorStop(0, 'rgba(255,255,255,0.9)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            tempCtx.fillStyle = g;
            tempCtx.beginPath();
            tempCtx.arc(fx, fy, TILE * 3, 0, Math.PI * 2);
            tempCtx.fill();
        });
        
        tempCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(tempCanvas, 0, 0);
    }
}

document.addEventListener('keydown', (e) => {
    if (!currentPlayer) return;
    if (e.key === 'e' || e.key === 'E' || e.key === ' ') { e.preventDefault(); accionRecolectar(); return; }
    if (e.key === 'q' || e.key === 'Q') { e.preventDefault(); atacarDireccion(); return; }
    let newX = gameState.player.x, newY = gameState.player.y;
    let moved = false;
    switch (e.key) {
        case 'ArrowUp': case 'w': case 'W': newY--; lastDirection = { x: 0, y: -1 }; moved = true; break;
        case 'ArrowDown': case 's': case 'S': newY++; lastDirection = { x: 0, y: 1 }; moved = true; break;
        case 'ArrowLeft': case 'a': case 'A': newX--; lastDirection = { x: -1, y: 0 }; moved = true; break;
        case 'ArrowRight': case 'd': case 'D': newX++; lastDirection = { x: 1, y: 0 }; moved = true; break;
        default: return;
    }
    if (!moved) return;
    e.preventDefault();
    if (newX < 0 || newX >= MAP_SIZE || newY < 0 || newY >= MAP_SIZE) return;
    const building = gameState.buildings.find(b => b.x === newX && b.y === newY);
    if (building && building.tipo !== 'fogata' && building.tipo !== 'antorcha' && building.tipo !== 'campo') return;
    gameState.player.x = newX; gameState.player.y = newY;
    gameState.player.energy = Math.max(0, gameState.player.energy - 1);
    actualizarUI();
    verificarCercaniaMesa();
    verificarCercaniaCampo();
});

function toggleHerramientas() {
    const sub = document.getElementById('submenu-herramientas');
    sub.classList.toggle('hidden');
}

function accionRecolectar() {
    const x = gameState.player.x, y = gameState.player.y;
    const terrain = gameState.map[y][x];
    if (gameState.player.energy < 5) { mostrarMensaje('⚡ Sin energía. Comé algo o dormí.'); return; }

    let cantidad = 0, recurso = '', logroId = null;
    switch (terrain) {
        case TERRAIN.TREE: cantidad = gameState.tools.hacha ? 10 : 5; recurso = 'wood'; logroId = 'lenador'; gameState.map[y][x] = TERRAIN.GRASS; break;
        case TERRAIN.ROCK: cantidad = gameState.tools.pico ? 6 : 3; recurso = 'stone'; logroId = 'minero'; gameState.map[y][x] = TERRAIN.GRASS; break;
        case TERRAIN.BUSH: cantidad = 2; recurso = 'food'; logroId = 'recolector'; gameState.map[y][x] = TERRAIN.GRASS; break;
        default: mostrarMensaje('❌ Nada que recolectar.'); return;
    }

    const totalActual = gameState.resources.wood + gameState.resources.stone + gameState.resources.food;
    if (totalActual + cantidad > gameState.resourceLimit) {
        const espacio = gameState.resourceLimit - totalActual;
        if (espacio <= 0) { mostrarMensaje('📦 ¡Límite alcanzado!'); return; }
        cantidad = espacio;
    }

    gameState.resources[recurso] += cantidad;
    gameState.stats.totalRecolectado += cantidad;
    gameState.player.energy -= 5;

    mostrarMensaje(`+${cantidad} ${recurso === 'wood' ? 'madera' : recurso === 'stone' ? 'piedra' : 'comida'}`);
    if (logroId) verificarLogro(logroId, true);
    verificarLogro('acumulador', gameState.resources.wood >= 100);
    verificarLogro('cantero', gameState.resources.stone >= 100);
    verificarLogro('cocinero', gameState.resources.food >= 50);
    verificarLogro('coleccionista', gameState.stats.totalRecolectado >= 1000);

    actualizarUI();
    guardarEstado();
}

function accionConstruir(tipo) {
    const x = gameState.player.x, y = gameState.player.y;
    const receta = RECETAS_BASICAS[tipo] || RECETAS_MESA[tipo];
    if (!receta) { mostrarMensaje('Receta no encontrada.'); return; }

    if (tipo !== 'fogata' && tipo !== 'antorcha') {
        const existing = gameState.buildings.find(b => b.x === x && b.y === y);
        if (existing) { mostrarMensaje('❌ Ya hay algo aquí.'); return; }
    }

    let costoWood = receta.costo.wood, costoStone = receta.costo.stone;
    if (gameState.tools.martillo) { costoWood = Math.floor(costoWood * 0.7); costoStone = Math.floor(costoStone * 0.7); }

    if (gameState.resources.wood < costoWood || gameState.resources.stone < costoStone) { mostrarMensaje('❌ Faltan recursos.'); return; }
    if (gameState.player.energy < receta.energia) { mostrarMensaje('⚡ Sin energía. Comé o dormí.'); return; }

    gameState.resources.wood -= costoWood;
    gameState.resources.stone -= costoStone;
    gameState.player.energy -= receta.energia;

    if (receta.esHerramienta) {
        gameState.tools[tipo] = true;
        actualizarPanelHerramientas();
        mostrarMensaje(`✅ ${receta.nombre}! ${receta.efecto}`);
        if (tipo === 'hacha') verificarLogro('filo', true);
        if (tipo === 'pico') verificarLogro('pico_pala', true);
        if (tipo === 'martillo') verificarLogro('manos_obra', true);
        if (tipo === 'arco') verificarLogro('arquero', true);
    } else {
        gameState.buildings.push({ x, y, tipo });
        gameState.stats.edificiosConstruidos++;
        mostrarMensaje(`✅ ${receta.nombre}!`);
        if (tipo === 'almacen') {
            gameState.stats.almacenes++;
            gameState.resourceLimit = LIMITE_BASE + (gameState.stats.almacenes * LIMITE_POR_ALMACEN);
            verificarLogro('almacenista', true);
        }
        if (tipo === 'torre') { gameState.stats.torresConstruidas++; verificarLogro('guardian', true); }
        if (tipo === 'campo') gameState.farm = { plantado: false, diasCreciendo: 0, x, y };
        if (tipo === 'fogata') verificarLogro('prometeo', true);
        if (tipo === 'mesa') verificarLogro('carpintero', true);
        if (tipo === 'refugio') verificarLogro('arquitecto', true);
        if (tipo === 'muro') {
            verificarLogro('constructor', true);
            if (gameState.buildings.filter(b => b.tipo === 'muro').length >= 4) verificarLogro('amurallado', true);
        }
        if (tipo === 'antorcha') verificarLogro('iluminador', true);
        verificarLogro('urbanista', gameState.stats.edificiosConstruidos >= 5);
        verificarLogro('metropoli', gameState.stats.edificiosConstruidos >= 10);
    }

    actualizarUI();
    guardarEstado();
}

function accionDormir() {
    const tieneRefugio = gameState.buildings.some(b => {
        const dist = Math.abs(b.x - gameState.player.x) + Math.abs(b.y - gameState.player.y);
        return b.tipo === 'refugio' && dist <= 1;
    });
    if (!tieneRefugio) { mostrarMensaje('🏠 Necesitás un refugio al lado.'); return; }
    gameState.time.hour += 8;
    if (gameState.time.hour >= DAY_LENGTH) { gameState.time.hour -= DAY_LENGTH; gameState.time.day += 1; }
    gameState.player.energy = Math.min(100, gameState.player.energy + 80);
    gameState.player.hunger = Math.max(0, gameState.player.hunger - 10);
    gameState.stats.vecesDormidas++;
    verificarLogro('dormilon', gameState.stats.vecesDormidas >= 10);
    mostrarMensaje('😴 +80 energía, -10 hambre');
    actualizarUI();
    guardarEstado();
}

function verificarCercaniaMesa() {
    const cerca = gameState.buildings.some(b => b.tipo === 'mesa' && Math.abs(b.x - gameState.player.x) + Math.abs(b.y - gameState.player.y) <= 1);
    const panel = document.getElementById('crafting-panel');
    if (cerca) { panel.classList.remove('hidden'); renderizarRecetasMesa(); }
    else { panel.classList.add('hidden'); }
}

function verificarCercaniaCampo() {
    const cerca = gameState.farm && Math.abs(gameState.farm.x - gameState.player.x) + Math.abs(gameState.farm.y - gameState.player.y) <= 1;
    const panel = document.getElementById('farm-panel');
    if (cerca && gameState.farm) {
        panel.classList.remove('hidden');
        const info = document.getElementById('farm-info');
        if (!gameState.farm.plantado) {
            info.textContent = '🟫 Campo vacío. Plantá semillas (2🍖).';
            document.getElementById('btn-plantar').disabled = gameState.resources.food < 2;
            document.getElementById('btn-cosechar').disabled = true;
        } else if (gameState.farm.diasCreciendo >= FARM_TIEMPO_CRECIMIENTO) {
            info.textContent = '🌾 ¡Cosecha lista! +20 comida';
            document.getElementById('btn-plantar').disabled = true;
            document.getElementById('btn-cosechar').disabled = false;
        } else {
            info.textContent = `🌱 Creciendo: día ${gameState.farm.diasCreciendo}/${FARM_TIEMPO_CRECIMIENTO}`;
            document.getElementById('btn-plantar').disabled = true;
            document.getElementById('btn-cosechar').disabled = true;
        }
    } else {
        panel.classList.add('hidden');
    }
}

function accionPlantar() {
    if (!gameState.farm || gameState.farm.plantado) return;
    if (gameState.resources.food < 2) { mostrarMensaje('❌ Necesitás 2 comida.'); return; }
    gameState.resources.food -= 2;
    gameState.farm.plantado = true;
    gameState.farm.diasCreciendo = 0;
    mostrarMensaje('🌱 Semillas plantadas. Crecerá en 3 días.');
    verificarCercaniaCampo();
    actualizarUI();
    guardarEstado();
}

function accionCosechar() {
    if (!gameState.farm || !gameState.farm.plantado || gameState.farm.diasCreciendo < FARM_TIEMPO_CRECIMIENTO) return;
    const cantidad = 20;
    const totalActual = gameState.resources.wood + gameState.resources.stone + gameState.resources.food;
    const espacio = Math.max(0, gameState.resourceLimit - totalActual);
    const real = Math.min(cantidad, espacio);
    if (real <= 0) { mostrarMensaje('📦 Sin espacio.'); return; }
    gameState.resources.food += real;
    gameState.stats.totalRecolectado += real;
    gameState.stats.cosechas++;
    gameState.farm.plantado = false;
    gameState.farm.diasCreciendo = 0;
    mostrarMensaje(`🌾 Cosechaste ${real} comida!`);
    verificarLogro('agricultor', true);
    verificarCercaniaCampo();
    actualizarUI();
    guardarEstado();
}

function renderizarRecetasMesa() {
    const lista = document.getElementById('crafting-list');
    lista.innerHTML = '';
    for (const [key, receta] of Object.entries(RECETAS_MESA)) {
        const yaExiste = gameState.buildings.some(b => b.tipo === key);
        if (yaExiste && key !== 'muro' && key !== 'torre' && key !== 'campo') continue;
        let costoWood = receta.costo.wood, costoStone = receta.costo.stone;
        if (gameState.tools.martillo) { costoWood = Math.floor(costoWood * 0.7); costoStone = Math.floor(costoStone * 0.7); }
        const puede = gameState.resources.wood >= costoWood && gameState.resources.stone >= costoStone && gameState.player.energy >= receta.energia;
        const div = document.createElement('div');
        div.className = 'crafting-recipe';
        div.innerHTML = `<div class="crafting-recipe-name">${receta.nombre}</div><div class="crafting-recipe-cost">🪵${costoWood} 🪨${costoStone} ⚡${receta.energia}</div><div class="crafting-recipe-effect">${receta.efecto}</div><button class="crafting-btn" ${!puede ? 'disabled' : ''} onclick="accionConstruir('${key}')">${puede ? '🔧 Construir' : '❌ Faltan recursos'}</button>`;
        lista.appendChild(div);
    }
}

function actualizarPanelHerramientas() {
    ['hacha', 'pico', 'martillo', 'arco'].forEach(h => {
        const el = document.getElementById(`tool-${h}`);
        if (el) {
            const status = el.querySelector('.tool-status');
            if (gameState.tools[h]) { status.textContent = '✅'; el.classList.add('tiene-tool'); }
            else { status.textContent = '❌'; el.classList.remove('tiene-tool'); }
        }
    });
}

function verificarLogro(id, condicion) {
    if (!condicion) return;
    if (gameState.logros.includes(id)) return;
    const logro = LOGROS_DEF.find(l => l.id === id);
    if (!logro) return;
    gameState.logros.push(id);
    mostrarMensaje(`🏆 ¡${logro.nombre}!`);
    actualizarContadorLogros();
    guardarEstado();
}

function actualizarContadorLogros() { document.getElementById('logros-count').textContent = gameState.logros.length; }

function mostrarLogros() {
    const lista = document.getElementById('logros-list');
    lista.innerHTML = '';
    document.getElementById('modal-logros-count').textContent = gameState.logros.length;
    LOGROS_DEF.forEach(logro => {
        const desbloqueado = gameState.logros.includes(logro.id);
        const div = document.createElement('div');
        div.className = `logro-item ${desbloqueado ? 'desbloqueado' : ''}`;
        div.innerHTML = `<div class="logro-icon">${logro.icono}</div><div class="logro-info"><div class="logro-nombre">${logro.nombre}</div><div class="logro-descripcion">${logro.descripcion}</div>${desbloqueado ? '<div class="logro-fecha">✅</div>' : ''}</div>`;
        lista.appendChild(div);
    });
    document.getElementById('modal-logros').classList.remove('hidden');
}

function cerrarLogros() { document.getElementById('modal-logros').classList.add('hidden'); }

function actualizarUI() {
    document.getElementById('game-day').textContent = gameState.time.day;
    document.getElementById('game-time').textContent = `${String(gameState.time.hour).padStart(2, '0')}:${String(gameState.time.minute).padStart(2, '0')}`;
    document.getElementById('stat-health').textContent = gameState.player.health;
    document.getElementById('stat-hunger').textContent = gameState.player.hunger;
    document.getElementById('stat-energy').textContent = gameState.player.energy;
    document.getElementById('res-wood').textContent = gameState.resources.wood;
    document.getElementById('res-stone').textContent = gameState.resources.stone;
    document.getElementById('res-food').textContent = gameState.resources.food;
    document.getElementById('res-total').textContent = gameState.resources.wood + gameState.resources.stone + gameState.resources.food;
    document.getElementById('res-limit').textContent = gameState.resourceLimit;
    const wd = document.getElementById('weather-display');
    const c = CLIMAS[gameState.weather];
    wd.textContent = `${c.icono} ${c.nombre}`;
    wd.className = 'top-weather ' + gameState.weather;
}

function mostrarMensaje(texto) {
    const logEl = document.getElementById('game-log');
    if (!logEl) return;
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    const hora = `${String(gameState.time.hour).padStart(2, '0')}:${String(gameState.time.minute).padStart(2, '0')}`;
    if (texto.includes('🏆')) entry.classList.add('logro');
    else if (texto.includes('⚔️') || texto.includes('💥') || texto.includes('🗼')) entry.classList.add('combate');
    else if (texto.includes('+') && (texto.includes('madera') || texto.includes('piedra') || texto.includes('comida'))) entry.classList.add('recurso');
    else if (texto.includes('🐺')) entry.classList.add('ataque');
    else if (texto.includes('🌦️') || texto.includes('☀️') || texto.includes('🌧️') || texto.includes('🌵') || texto.includes('⛈️')) entry.classList.add('clima');
    else if (texto.includes('🌱') || texto.includes('🌾')) entry.classList.add('agricultura');
    else entry.classList.add('sistema');
    entry.textContent = `[${hora}] ${texto}`;
    logEl.appendChild(entry);
    while (logEl.children.length > 50) logEl.removeChild(logEl.firstChild);
    logEl.scrollTop = logEl.scrollHeight;
}

async function guardarEstado() {
    if (!currentPlayer) return;
    const estadoStr = JSON.stringify(gameState);
    localStorage.setItem('supervivenciaBackup', estadoStr);
    try { await db.from('players').update({ game_state: estadoStr, achievements: JSON.stringify(gameState.logros) }).eq('id', currentPlayer.id); } catch (e) {}
}

function cerrarSesion() {
    if (confirm('¿Salir?')) { guardarEstado(); localStorage.removeItem('supervivenciaUser'); location.reload(); }
}