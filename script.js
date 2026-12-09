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
    player: { x: 20, y: 20, health: 100, hunger: 100, energy: 100 },
    resources: { wood: 0, stone: 0, food: 0 },
    resourceLimit: 100,
    stats: { totalRecolectado: 0, diasSobrevividos: 0, edificiosConstruidos: 0, vecesDormidas: 0, almacenes: 0 },
    tools: { hacha: false, pico: false, martillo: false, arco: false },
    weapons: { 
        punos: { nivel: 1, xp: 0, xpNext: 10, daño: 5, critChance: 0.10, failChance: 0.20 },
        arco: { nivel: 1, xp: 0, xpNext: 10, daño: 8, critChance: 0.10, failChance: 0.20, rango: 5 }
    },
    buildings: [],
    enemies: [],
    map: [],
    time: { day: 1, hour: 8, minute: 0 },
    logros: []
};

const MAP_SIZE = 40;
const TILE_SIZE = 20;
const TICK_RATE = 1000;
const DAY_LENGTH = 24;
const MINUTES_PER_TICK = 12;
const LIMITE_BASE = 100;
const LIMITE_POR_ALMACEN = 50;

const TERRAIN = { GRASS: 0, TREE: 1, ROCK: 2, BUSH: 3 };

const RECETAS_BASICAS = {
    fogata: { nombre: 'Fogata', costo: { wood: 10, stone: 0 }, energia: 5, efecto: 'Calor y cocina' },
    hacha: { nombre: 'Hacha', costo: { wood: 5, stone: 3 }, energia: 10, efecto: 'Madera x2', esHerramienta: true },
    pico: { nombre: 'Pico', costo: { wood: 5, stone: 5 }, energia: 10, efecto: 'Piedra x2', esHerramienta: true },
    martillo: { nombre: 'Martillo', costo: { wood: 3, stone: 7 }, energia: 10, efecto: 'Construcción -30%', esHerramienta: true },
    arco: { nombre: 'Arco', costo: { wood: 8, stone: 2 }, energia: 15, efecto: 'Ataque a 5 celdas', esHerramienta: true },
    mesa: { nombre: 'Mesa de Trabajo', costo: { wood: 15, stone: 10 }, energia: 15, efecto: 'Crafting avanzado', esEdificio: true },
    antorcha: { nombre: 'Antorcha', costo: { wood: 5, stone: 0 }, energia: 3, efecto: 'Ilumina 4 celdas de noche', esEdificio: true },
    muro: { nombre: 'Muro', costo: { wood: 3, stone: 5 }, energia: 5, efecto: 'Bloquea enemigos', esEdificio: true },
    almacen: { nombre: 'Almacén', costo: { wood: 15, stone: 15 }, energia: 10, efecto: '+50 límite de recursos', esEdificio: true }
};

const RECETAS_MESA = {
    refugio: { nombre: 'Refugio', costo: { wood: 20, stone: 10 }, energia: 20, efecto: 'Dormir y protegerse' },
    cama: { nombre: 'Cama', costo: { wood: 10, stone: 5 }, energia: 15, efecto: '+30 energía al dormir' },
    trampa: { nombre: 'Trampa', costo: { wood: 8, stone: 3 }, energia: 10, efecto: 'Atrapa comida auto' }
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
    { id: 'descanso', nombre: 'Descanso merecido', descripcion: 'Construir la primera cama', icono: '🛏️' },
    { id: 'constructor', nombre: 'Constructor', descripcion: 'Construir el primer muro', icono: '🧱' },
    { id: 'cazador_trampas', nombre: 'Cazador de trampas', descripcion: 'Construir la primera trampa', icono: '🪤' },
    { id: 'filo', nombre: 'Filo afilado', descripcion: 'Fabricar la primera hacha', icono: '🪓' },
    { id: 'pico_pala', nombre: 'Pico y pala', descripcion: 'Fabricar el primer pico', icono: '⛏️' },
    { id: 'manos_obra', nombre: 'Manos a la obra', descripcion: 'Fabricar el primer martillo', icono: '🔨' },
    { id: 'arquero', nombre: 'Arquero', descripcion: 'Fabricar el primer arco', icono: '🏹' },
    { id: 'iluminador', nombre: 'Iluminador', descripcion: 'Construir la primera antorcha', icono: '🔦' },
    { id: 'amurallado', nombre: 'Amurallado', descripcion: 'Construir 4 muros en perímetro', icono: '🏰' },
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
    { id: 'luchador', nombre: 'Luchador', descripcion: 'Nivel 5 con puños', icono: '👊' }
];

window.addEventListener('DOMContentLoaded', () => {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    ajustarCanvas();
    window.addEventListener('resize', ajustarCanvas);
    const savedUser = localStorage.getItem('supervivenciaUser');
    if (savedUser) {
        document.getElementById('username').value = savedUser;
        entrarJuego();
    }
});

function ajustarCanvas() {
    const wrapper = document.querySelector('.canvas-wrapper');
    if (!wrapper || !canvas) return;
    if (wrapper.offsetWidth === 0) return;
    canvas.width = wrapper.clientWidth - 4;
    canvas.height = wrapper.clientHeight - 4;
}

function renderizarMapa() {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Calcular TILE_SIZE para que el mapa completo quepa
    const tileW = canvas.width / MAP_SIZE;
    const tileH = canvas.height / MAP_SIZE;
    const TILE = Math.min(tileW, tileH);
    
    // Centrar el mapa en el canvas
    const mapWidth = TILE * MAP_SIZE;
    const mapHeight = TILE * MAP_SIZE;
    const offsetX = (canvas.width - mapWidth) / 2;
    const offsetY = (canvas.height - mapHeight) / 2;

    for (let y = 0; y < MAP_SIZE; y++) {
        for (let x = 0; x < MAP_SIZE; x++) {
            const screenX = offsetX + x * TILE;
            const screenY = offsetY + y * TILE;

            const terrain = gameState.map[y][x];
            ctx.fillStyle = '#2d5016';
            ctx.fillRect(screenX, screenY, TILE, TILE);
            ctx.strokeStyle = '#1f3a0f';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(screenX, screenY, TILE, TILE);

            if (terrain === TERRAIN.TREE) {
                ctx.fillStyle = '#4a2a0a';
                ctx.fillRect(screenX + TILE*0.4, screenY + TILE*0.6, TILE*0.2, TILE*0.4);
                ctx.fillStyle = '#1a4a0a';
                ctx.beginPath();
                ctx.arc(screenX + TILE/2, screenY + TILE*0.4, TILE*0.35, 0, Math.PI * 2);
                ctx.fill();
            } else if (terrain === TERRAIN.ROCK) {
                ctx.fillStyle = '#888';
                ctx.beginPath();
                ctx.arc(screenX + TILE/2, screenY + TILE/2, TILE*0.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#aaa';
                ctx.beginPath();
                ctx.arc(screenX + TILE*0.4, screenY + TILE*0.4, TILE*0.15, 0, Math.PI * 2);
                ctx.fill();
            } else if (terrain === TERRAIN.BUSH) {
                ctx.fillStyle = '#4a7c23';
                ctx.beginPath();
                ctx.arc(screenX + TILE/2, screenY + TILE/2, TILE*0.25, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#6a9c43';
                ctx.beginPath();
                ctx.arc(screenX + TILE*0.6, screenY + TILE*0.45, TILE*0.15, 0, Math.PI * 2);
                ctx.fill();
            }

            const building = gameState.buildings.find(b => b.x === x && b.y === y);
            if (building) {
                const colores = { fogata: '#ff6600', refugio: '#8b4513', almacen: '#654321', mesa: '#a0522d', cama: '#d2691e', muro: '#555', trampa: '#8b7355', antorcha: '#ffaa00' };
                ctx.fillStyle = colores[building.tipo] || '#8b4513';
                ctx.fillRect(screenX + TILE*0.1, screenY + TILE*0.1, TILE*0.8, TILE*0.8);
                ctx.strokeStyle = '#c9a96e';
                ctx.lineWidth = 1;
                ctx.strokeRect(screenX + TILE*0.1, screenY + TILE*0.1, TILE*0.8, TILE*0.8);
            }
        }
    }

    // Enemigos
    gameState.enemies.forEach(lobo => {
        const screenX = offsetX + lobo.x * TILE;
        const screenY = offsetY + lobo.y * TILE;
        ctx.fillStyle = '#555';
        ctx.beginPath();
        ctx.arc(screenX + TILE/2, screenY + TILE/2, TILE*0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(screenX + TILE*0.1, screenY - TILE*0.1, TILE*0.8, TILE*0.15);
        ctx.fillStyle = '#27ae60';
        ctx.fillRect(screenX + TILE*0.1, screenY - TILE*0.1, TILE*0.8 * (lobo.health / lobo.maxHealth), TILE*0.15);
    });

    // Jugador
    const playerScreenX = offsetX + gameState.player.x * TILE;
    const playerScreenY = offsetY + gameState.player.y * TILE;
    ctx.fillStyle = '#3498db';
    ctx.beginPath();
    ctx.arc(playerScreenX + TILE/2, playerScreenY + TILE/2, TILE*0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Dirección
    const dirX = playerScreenX + TILE/2 + lastDirection.x * TILE;
    const dirY = playerScreenY + TILE/2 + lastDirection.y * TILE;
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playerScreenX + TILE/2, playerScreenY + TILE/2);
    ctx.lineTo(dirX, dirY);
    ctx.stroke();

    // Oscuridad nocturna
    if (esNoche()) {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.fillStyle = 'rgba(0, 0, 30, 0.85)';
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        tempCtx.globalCompositeOperation = 'destination-out';
        
        const gradienteJugador = tempCtx.createRadialGradient(
            playerScreenX + TILE/2, playerScreenY + TILE/2, 0,
            playerScreenX + TILE/2, playerScreenY + TILE/2, TILE * 3
        );
        gradienteJugador.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradienteJugador.addColorStop(0.5, 'rgba(255, 255, 255, 0.7)');
        gradienteJugador.addColorStop(1, 'rgba(255, 255, 255, 0)');
        tempCtx.fillStyle = gradienteJugador;
        tempCtx.beginPath();
        tempCtx.arc(playerScreenX + TILE/2, playerScreenY + TILE/2, TILE * 3, 0, Math.PI * 2);
        tempCtx.fill();
        
        gameState.buildings.filter(b => b.tipo === 'antorcha').forEach(antorcha => {
            const ax = offsetX + antorcha.x * TILE + TILE/2;
            const ay = offsetY + antorcha.y * TILE + TILE/2;
            const gradiente = tempCtx.createRadialGradient(ax, ay, 0, ax, ay, TILE * 4);
            gradiente.addColorStop(0, 'rgba(255, 255, 255, 1)');
            gradiente.addColorStop(0.6, 'rgba(255, 255, 255, 0.6)');
            gradiente.addColorStop(1, 'rgba(255, 255, 255, 0)');
            tempCtx.fillStyle = gradiente;
            tempCtx.beginPath();
            tempCtx.arc(ax, ay, TILE * 4, 0, Math.PI * 2);
            tempCtx.fill();
        });
        
        gameState.buildings.filter(b => b.tipo === 'fogata').forEach(fogata => {
            const fx = offsetX + fogata.x * TILE + TILE/2;
            const fy = offsetY + fogata.y * TILE + TILE/2;
            const gradiente = tempCtx.createRadialGradient(fx, fy, 0, fx, fy, TILE * 2);
            gradiente.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
            gradiente.addColorStop(1, 'rgba(255, 255, 255, 0)');
            tempCtx.fillStyle = gradiente;
            tempCtx.beginPath();
            tempCtx.arc(fx, fy, TILE * 2, 0, Math.PI * 2);
            tempCtx.fill();
        });
        
        tempCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(tempCanvas, 0, 0);
    }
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
            try {
                const parsed = JSON.parse(existing.game_state);
                Object.assign(gameState, parsed);
            } catch (e) { inicializarJuego(); }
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
	// Esperar a que el layout se calcule con el game-screen visible
setTimeout(() => {
    ajustarCanvas();
    renderizarMapa();
}, 50);

    renderizarMapa();
    actualizarUI();
    actualizarPanelHerramientas();
    actualizarContadorLogros();
    iniciarLoops();
    
    mostrarMensaje('💡 Usá WASD para moverte, E para recolectar, Q para atacar.');
    mostrarMensaje('🌅 Bienvenido al mundo post-apocalíptico. Sobreviví.');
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
            const nx = gameState.player.x + dx;
            const ny = gameState.player.y + dy;
            if (nx >= 0 && nx < MAP_SIZE && ny >= 0 && ny < MAP_SIZE) {
                if (dx === 0 && dy === 0) continue;
                const rand = Math.random();
                if (rand < 0.25) gameState.map[ny][nx] = TERRAIN.TREE;
                else if (rand < 0.40) gameState.map[ny][nx] = TERRAIN.ROCK;
                else if (rand < 0.50) gameState.map[ny][nx] = TERRAIN.BUSH;
                else gameState.map[ny][nx] = TERRAIN.GRASS;
            }
        }
    }
    gameState.enemies = [];
    gameState.logros = [];
    gameState.resourceLimit = LIMITE_BASE;
    gameState.stats.almacenes = 0;
}

function calcularLimite() {
    return LIMITE_BASE + (gameState.stats.almacenes * LIMITE_POR_ALMACEN);
}

function iniciarLoops() {
    if (gameLoop) clearInterval(gameLoop);
    if (timeLoop) clearInterval(timeLoop);
    gameLoop = setInterval(() => renderizarMapa(), 1000 / 30);
    timeLoop = setInterval(() => tickJuego(), TICK_RATE);
}

function esNoche() { return gameState.time.hour >= 20 || gameState.time.hour < 6; }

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
    }

    if (gameState.time.minute === 0) {
        gameState.player.hunger = Math.max(0, gameState.player.hunger - 1);
        gameState.player.energy = Math.max(0, gameState.player.energy - (esNoche() ? 2 : 1));
        if (!esNoche() && gameState.time.hour % 2 === 0) {
            gameState.player.energy = Math.min(100, gameState.player.energy + 1);
        }
    }

    if (gameState.player.hunger === 0) gameState.player.health = Math.max(0, gameState.player.health - 2);
    if (gameState.player.energy === 0) gameState.player.health = Math.max(0, gameState.player.health - 1);
    if (gameState.player.hunger > 50 && gameState.player.energy > 50) gameState.player.health = Math.min(100, gameState.player.health + 1);

    if (gameState.time.hour === 0 && gameState.time.minute === 0) regenerarRecursos();
    if (gameState.time.minute === 0 && gameState.time.hour % 5 === 0) guardarEstado();
    
    if (tickCount % 15 === 0) {
        moverEnemigos();
        atacarJugadorDesdeLobos();
    }

    actualizarUI();
    verificarCercaniaMesa();
}

function atacarJugadorDesdeLobos() {
    if (!esNoche()) return;
    gameState.enemies.forEach(lobo => {
        const dist = Math.abs(lobo.x - gameState.player.x) + Math.abs(lobo.y - gameState.player.y);
        if (dist <= 1) {
            gameState.player.health = Math.max(0, gameState.player.health - lobo.daño);
            mostrarMensaje(`🐺 ¡Un lobo te mordió! -${lobo.daño} HP`);
        }
    });
}

function regenerarRecursos() {
    for (let y = 0; y < MAP_SIZE; y++) {
        for (let x = 0; x < MAP_SIZE; x++) {
            if (gameState.map[y][x] === TERRAIN.GRASS) {
                const rand = Math.random();
                if (rand < 0.08) gameState.map[y][x] = TERRAIN.TREE;
                else if (rand < 0.12) gameState.map[y][x] = TERRAIN.ROCK;
                else if (rand < 0.16) gameState.map[y][x] = TERRAIN.BUSH;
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
    gameState.enemies.push({ x: x, y: y, tipo: 'lobo', health: 20, maxHealth: 20, daño: 10 });
}

function hayMuroEn(x, y) {
    return gameState.buildings.some(b => b.x === x && b.y === y && b.tipo === 'muro');
}

function moverEnemigos() {
    if (!esNoche()) { gameState.enemies = []; return; }
    if (gameState.enemies.length < 5 && Math.random() < 0.4) spawnLobo();
    gameState.enemies.forEach(lobo => {
        const dx = gameState.player.x - lobo.x;
        const dy = gameState.player.y - lobo.y;
        const dist = Math.abs(dx) + Math.abs(dy);
        if (dist <= 1) return;
        const moveX = dx !== 0 ? Math.sign(dx) : 0;
        const moveY = dy !== 0 ? Math.sign(dy) : 0;
        let newX = lobo.x + moveX;
        let newY = lobo.y;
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
    let resultado = '';
    let daño = 0;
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
    const offsetX = (canvas.width / 2) - (gameState.player.x * TILE_SIZE) - (TILE_SIZE / 2);
    const offsetY = (canvas.height / 2) - (gameState.player.y * TILE_SIZE) - (TILE_SIZE / 2);
    const tileX = Math.floor((clickX - offsetX) / TILE_SIZE);
    const tileY = Math.floor((clickY - offsetY) / TILE_SIZE);
    if (tileX >= 0 && tileX < MAP_SIZE && tileY >= 0 && tileY < MAP_SIZE) atacarEnemigo(tileX, tileY);
});

function renderizarMapa() {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const offsetX = (canvas.width / 2) - (gameState.player.x * TILE_SIZE) - (TILE_SIZE / 2);
    const offsetY = (canvas.height / 2) - (gameState.player.y * TILE_SIZE) - (TILE_SIZE / 2);

    for (let y = 0; y < MAP_SIZE; y++) {
        for (let x = 0; x < MAP_SIZE; x++) {
            const screenX = x * TILE_SIZE + offsetX;
            const screenY = y * TILE_SIZE + offsetY;
            if (screenX < -TILE_SIZE || screenX > canvas.width || screenY < -TILE_SIZE || screenY > canvas.height) continue;
            const terrain = gameState.map[y][x];
            ctx.fillStyle = '#2d5016';
            ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
            ctx.strokeStyle = '#1f3a0f';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
            if (terrain === TERRAIN.TREE) {
                ctx.fillStyle = '#4a2a0a';
                ctx.fillRect(screenX + 8, screenY + 12, 4, 8);
                ctx.fillStyle = '#1a4a0a';
                ctx.beginPath();
                ctx.arc(screenX + 10, screenY + 8, 7, 0, Math.PI * 2);
                ctx.fill();
            } else if (terrain === TERRAIN.ROCK) {
                ctx.fillStyle = '#888';
                ctx.beginPath();
                ctx.arc(screenX + 10, screenY + 10, 6, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#aaa';
                ctx.beginPath();
                ctx.arc(screenX + 8, screenY + 8, 3, 0, Math.PI * 2);
                ctx.fill();
            } else if (terrain === TERRAIN.BUSH) {
                ctx.fillStyle = '#4a7c23';
                ctx.beginPath();
                ctx.arc(screenX + 10, screenY + 10, 5, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#6a9c43';
                ctx.beginPath();
                ctx.arc(screenX + 12, screenY + 9, 3, 0, Math.PI * 2);
                ctx.fill();
            }
            const building = gameState.buildings.find(b => b.x === x && b.y === y);
            if (building) {
                const colores = { fogata: '#ff6600', refugio: '#8b4513', almacen: '#654321', mesa: '#a0522d', cama: '#d2691e', muro: '#555', trampa: '#8b7355', antorcha: '#ffaa00' };
                ctx.fillStyle = colores[building.tipo] || '#8b4513';
                ctx.fillRect(screenX + 2, screenY + 2, TILE_SIZE - 4, TILE_SIZE - 4);
                ctx.strokeStyle = '#c9a96e';
                ctx.lineWidth = 1;
                ctx.strokeRect(screenX + 2, screenY + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            }
        }
    }

    gameState.enemies.forEach(lobo => {
        const screenX = lobo.x * TILE_SIZE + offsetX;
        const screenY = lobo.y * TILE_SIZE + offsetY;
        ctx.fillStyle = '#555';
        ctx.beginPath();
        ctx.arc(screenX + 10, screenY + 10, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c0392b';
        ctx.fillRect(screenX + 2, screenY - 4, TILE_SIZE - 4, 3);
        ctx.fillStyle = '#27ae60';
        ctx.fillRect(screenX + 2, screenY - 4, (TILE_SIZE - 4) * (lobo.health / lobo.maxHealth), 3);
    });

    const playerScreenX = canvas.width / 2;
    const playerScreenY = canvas.height / 2;
    ctx.fillStyle = '#3498db';
    ctx.beginPath();
    ctx.arc(playerScreenX, playerScreenY, TILE_SIZE / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
    const dirX = playerScreenX + lastDirection.x * TILE_SIZE;
    const dirY = playerScreenY + lastDirection.y * TILE_SIZE;
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playerScreenX, playerScreenY);
    ctx.lineTo(dirX, dirY);
    ctx.stroke();

    if (esNoche()) {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.fillStyle = 'rgba(0, 0, 30, 0.85)';
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        tempCtx.globalCompositeOperation = 'destination-out';
        const gradienteJugador = tempCtx.createRadialGradient(playerScreenX, playerScreenY, 0, playerScreenX, playerScreenY, TILE_SIZE * 3);
        gradienteJugador.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradienteJugador.addColorStop(0.5, 'rgba(255, 255, 255, 0.7)');
        gradienteJugador.addColorStop(1, 'rgba(255, 255, 255, 0)');
        tempCtx.fillStyle = gradienteJugador;
        tempCtx.beginPath();
        tempCtx.arc(playerScreenX, playerScreenY, TILE_SIZE * 3, 0, Math.PI * 2);
        tempCtx.fill();
        gameState.buildings.filter(b => b.tipo === 'antorcha').forEach(antorcha => {
            const ax = antorcha.x * TILE_SIZE + offsetX + TILE_SIZE / 2;
            const ay = antorcha.y * TILE_SIZE + offsetY + TILE_SIZE / 2;
            const gradiente = tempCtx.createRadialGradient(ax, ay, 0, ax, ay, TILE_SIZE * 4);
            gradiente.addColorStop(0, 'rgba(255, 255, 255, 1)');
            gradiente.addColorStop(0.6, 'rgba(255, 255, 255, 0.6)');
            gradiente.addColorStop(1, 'rgba(255, 255, 255, 0)');
            tempCtx.fillStyle = gradiente;
            tempCtx.beginPath();
            tempCtx.arc(ax, ay, TILE_SIZE * 4, 0, Math.PI * 2);
            tempCtx.fill();
        });
        gameState.buildings.filter(b => b.tipo === 'fogata').forEach(fogata => {
            const fx = fogata.x * TILE_SIZE + offsetX + TILE_SIZE / 2;
            const fy = fogata.y * TILE_SIZE + offsetY + TILE_SIZE / 2;
            const gradiente = tempCtx.createRadialGradient(fx, fy, 0, fx, fy, TILE_SIZE * 2);
            gradiente.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
            gradiente.addColorStop(1, 'rgba(255, 255, 255, 0)');
            tempCtx.fillStyle = gradiente;
            tempCtx.beginPath();
            tempCtx.arc(fx, fy, TILE_SIZE * 2, 0, Math.PI * 2);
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
    if (building && building.tipo !== 'fogata' && building.tipo !== 'antorcha') return;
    gameState.player.x = newX; gameState.player.y = newY;
    gameState.player.energy = Math.max(0, gameState.player.energy - 1);
    actualizarUI();
    verificarCercaniaMesa();
});

function accionRecolectar() {
    const x = gameState.player.x, y = gameState.player.y;
    const terrain = gameState.map[y][x];
    if (gameState.player.energy < 5) { mostrarMensaje('⚡ Sin energía.'); return; }

    let cantidad = 0, recurso = '', logroId = null;
    switch (terrain) {
        case TERRAIN.TREE: cantidad = gameState.tools.hacha ? 10 : 5; recurso = 'wood'; logroId = 'lenador'; gameState.map[y][x] = TERRAIN.GRASS; break;
        case TERRAIN.ROCK: cantidad = gameState.tools.pico ? 6 : 3; recurso = 'stone'; logroId = 'minero'; gameState.map[y][x] = TERRAIN.GRASS; break;
        case TERRAIN.BUSH: cantidad = 2; recurso = 'food'; logroId = 'recolector'; gameState.map[y][x] = TERRAIN.GRASS; break;
        default: mostrarMensaje('❌ Nada que recolectar.'); return;
    }

    // Verificar límite
    const totalActual = gameState.resources.wood + gameState.resources.stone + gameState.resources.food;
    if (totalActual + cantidad > gameState.resourceLimit) {
        const espacio = gameState.resourceLimit - totalActual;
        if (espacio <= 0) { mostrarMensaje(`📦 ¡Límite alcanzado! Construí un almacén.`); return; }
        cantidad = espacio;
        mostrarMensaje(`⚠️ Límite alcanzado. Solo recolectaste ${cantidad}.`);
    }

    gameState.resources[recurso] += cantidad;
    gameState.stats.totalRecolectado += cantidad;
    gameState.player.energy -= 5;

    const herramienta = (recurso === 'wood' && gameState.tools.hacha) || (recurso === 'stone' && gameState.tools.pico);
    mostrarMensaje(`+${cantidad} ${recurso === 'wood' ? 'madera' : recurso === 'stone' ? 'piedra' : 'comida'}${herramienta ? ' (x2)' : ''}`);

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
    if (gameState.player.energy < receta.energia) { mostrarMensaje('⚡ Sin energía.'); return; }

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
        gameState.buildings.push({ x: x, y: y, tipo: tipo });
        gameState.stats.edificiosConstruidos++;
        mostrarMensaje(`✅ ${receta.nombre}!`);
        
        if (tipo === 'almacen') {
            gameState.stats.almacenes++;
            gameState.resourceLimit = calcularLimite();
            mostrarMensaje(`📦 Almacén construido! Límite: ${gameState.resourceLimit}`);
            verificarLogro('almacenista', true);
        }
        if (tipo === 'fogata') verificarLogro('prometeo', true);
        if (tipo === 'mesa') verificarLogro('carpintero', true);
        if (tipo === 'refugio') verificarLogro('arquitecto', true);
        if (tipo === 'cama') verificarLogro('descanso', true);
        if (tipo === 'muro') {
            verificarLogro('constructor', true);
            const murosCercanos = gameState.buildings.filter(b => b.tipo === 'muro' && Math.abs(b.x - gameState.player.x) + Math.abs(b.y - gameState.player.y) <= 2).length;
            if (murosCercanos >= 4) verificarLogro('amurallado', true);
        }
        if (tipo === 'trampa') verificarLogro('cazador_trampas', true);
        if (tipo === 'antorcha') verificarLogro('iluminador', true);
        verificarLogro('urbanista', gameState.stats.edificiosConstruidos >= 5);
        verificarLogro('metropoli', gameState.stats.edificiosConstruidos >= 10);
    }

    actualizarUI();
    guardarEstado();
}

function accionDormir() {
    const tieneRefugio = gameState.buildings.some(b => { const dist = Math.abs(b.x - gameState.player.x) + Math.abs(b.y - gameState.player.y); return b.tipo === 'refugio' && dist <= 1; });
    if (!tieneRefugio) { mostrarMensaje('🏠 Necesitás un refugio al lado.'); return; }
    const tieneCama = gameState.buildings.some(b => { const dist = Math.abs(b.x - gameState.player.x) + Math.abs(b.y - gameState.player.y); return b.tipo === 'cama' && dist <= 1; });
    gameState.time.hour += 8;
    if (gameState.time.hour >= DAY_LENGTH) { gameState.time.hour -= DAY_LENGTH; gameState.time.day += 1; }
    const energiaRecuperada = tieneCama ? 80 : 50;
    gameState.player.energy = Math.min(100, gameState.player.energy + energiaRecuperada);
    gameState.stats.vecesDormidas++;
    verificarLogro('dormilon', gameState.stats.vecesDormidas >= 10);
    mostrarMensaje(`😴 +${energiaRecuperada} energía${tieneCama ? ' (cama)' : ''}`);
    actualizarUI();
    guardarEstado();
}

function verificarCercaniaMesa() {
    const mesaCercana = gameState.buildings.find(b => b.tipo === 'mesa' && Math.abs(b.x - gameState.player.x) + Math.abs(b.y - gameState.player.y) <= 1);
    const panel = document.getElementById('crafting-panel');
    if (mesaCercana) { panel.classList.remove('hidden'); renderizarRecetasMesa(); }
    else { panel.classList.add('hidden'); }
}

function renderizarRecetasMesa() {
    const lista = document.getElementById('crafting-list');
    lista.innerHTML = '';
    for (const [key, receta] of Object.entries(RECETAS_MESA)) {
        const yaExiste = gameState.buildings.some(b => b.tipo === key);
        if (yaExiste) continue;
        let costoWood = receta.costo.wood, costoStone = receta.costo.stone;
        if (gameState.tools.martillo) { costoWood = Math.floor(costoWood * 0.7); costoStone = Math.floor(costoStone * 0.7); }
        const puede = gameState.resources.wood >= costoWood && gameState.resources.stone >= costoStone && gameState.player.energy >= receta.energia;
        const div = document.createElement('div');
        div.className = 'crafting-recipe';
        div.innerHTML = `<div class="crafting-recipe-name">${receta.nombre}</div><div class="crafting-recipe-cost">🪵${costoWood} 🪨${costoStone} ⚡${receta.energia}</div><div class="crafting-recipe-effect">${receta.efecto}</div><button class="crafting-btn" ${!puede ? 'disabled' : ''} onclick="accionConstruir('${key}')">${puede ? '🔧 Construir' : '❌ Faltan recursos'}</button>`;
        lista.appendChild(div);
    }
    if (lista.children.length === 0) lista.innerHTML = '<p style="color:#888; font-size:0.75rem;">Todo construido.</p>';
}

function actualizarPanelHerramientas() {
    ['hacha', 'pico', 'martillo', 'arco'].forEach(h => {
        const el = document.getElementById(`tool-${h}`);
        if (el) {
            const status = el.querySelector('.tool-status');
            if (gameState.tools[h]) { status.textContent = '✅'; status.className = 'tool-status disponibile'; }
            else { status.textContent = '❌'; status.className = 'tool-status'; }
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

function actualizarContadorLogros() {
    document.getElementById('logros-count').textContent = gameState.logros.length;
}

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
}

function mostrarMensaje(texto) {
    const logEl = document.getElementById('game-log');
    if (!logEl) return;
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    const hora = `${String(gameState.time.hour).padStart(2, '0')}:${String(gameState.time.minute).padStart(2, '0')}`;
    if (texto.includes('🏆')) entry.classList.add('logro');
    else if (texto.includes('⚔️') || texto.includes('💥')) entry.classList.add('combate');
    else if (texto.includes('+') && (texto.includes('madera') || texto.includes('piedra') || texto.includes('comida'))) entry.classList.add('recurso');
    else if (texto.includes('🐺')) entry.classList.add('ataque');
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
canvas?.addEventListener('click', (e) => {
    if (!currentPlayer) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    
    const tileW = canvas.width / MAP_SIZE;
    const tileH = canvas.height / MAP_SIZE;
    const TILE = Math.min(tileW, tileH);
    const mapWidth = TILE * MAP_SIZE;
    const mapHeight = TILE * MAP_SIZE;
    const offsetX = (canvas.width - mapWidth) / 2;
    const offsetY = (canvas.height - mapHeight) / 2;
    
    const tileX = Math.floor((clickX - offsetX) / TILE);
    const tileY = Math.floor((clickY - offsetY) / TILE);
    
    if (tileX >= 0 && tileX < MAP_SIZE && tileY >= 0 && tileY < MAP_SIZE) {
        atacarEnemigo(tileX, tileY);
    }
});