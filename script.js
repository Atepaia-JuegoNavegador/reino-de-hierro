// ===== CONFIGURACIÓN =====
const TILE = 64;
const MAP_SIZE = 100;
const MAX_ENERGY = 100;
const MAX_HUNGER = 100;
const MAX_HEALTH = 100;

// ===== SPRITES =====
const sprites = {};
const tilesets = {};
let spritesCargados = 0;
const totalSprites = 25;

const spriteFiles = {
    'almacen': 'almacen.png',
    'antorcha': 'antorcha.png',
    'buey': 'buey.png',
    'casa': 'casa.png',
    'fem': 'fem.png',
    'fogata': 'fogata.png',
    'herreria': 'herreria.png',
    'huerto': 'huerto.png',
    'huertocosecha': 'huertocosecha.png',
    'lobo': 'lobo.png',
    'madera': 'madera.png',
    'man': 'man.png',
    'molino': 'molino.png',
    'piedra': 'piedra.png',
    'refugio': 'refugio.png',
    'telar': 'telar.png',
    'torre': 'torre.png',
    'trigo': 'trigo.png',
    'suelo1': 'suelo1.jpg',
    'suelo2': 'suelo2.jpg',
    'iconos1': 'iconos1.png',
    'iconos2': 'iconos2.png',
    'hud': 'hud.png',
    'menu': 'menu.png',
    'interfaz': 'interfaz.png'
};

function cargarSprites() {
    Object.entries(spriteFiles).forEach(([name, file]) => {
        const img = new Image();
        img.onload = () => {
            spritesCargados++;
            console.log(`✅ ${name} cargado (${spritesCargados}/${totalSprites})`);
            
            // Si es tileset (suelo1 o suelo2), cortar en tiles
            if (name === 'suelo1' || name === 'suelo2') {
                cortarTileset(name, img);
            }
            
            // Si es spritesheet de iconos, cortar en iconos
            if (name === 'iconos1' || name === 'iconos2' || name === 'hud' || name === 'menu') {
                cortarSpritesheet(name, img);
            }
            
            if (spritesCargados === totalSprites) {
                console.log('🎉 Todos los sprites cargados');
                if (gameStarted) renderizarMapa();
            }
        };
        img.onerror = () => {
            console.warn(`⚠️ No se cargó: ${file}`);
        };
        img.src = `sprites/${file}`;
        sprites[name] = img;
    });
}

function cortarTileset(name, img) {
    // Los tilesets son 4x4 (16 tiles)
    const cols = 4;
    const rows = 4;
    const tileWidth = img.width / cols;
    const tileHeight = img.height / rows;
    
    tilesets[name] = [];
    
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const canvas = document.createElement('canvas');
            canvas.width = tileWidth;
            canvas.height = tileHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, col * tileWidth, row * tileHeight, tileWidth, tileHeight, 0, 0, tileWidth, tileHeight);
            tilesets[name].push(canvas);
        }
    }
    
    console.log(`✅ Tileset ${name} cortado en ${tilesets[name].length} tiles`);
}

function cortarSpritesheet(name, img) {
    // Los spritesheets tienen 7 iconos en fila horizontal
    const cols = 7;
    const iconWidth = img.width / cols;
    const iconHeight = img.height;
    
    sprites[`${name}_icons`] = [];
    
    for (let i = 0; i < cols; i++) {
        const canvas = document.createElement('canvas');
        canvas.width = iconWidth;
        canvas.height = iconHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, i * iconWidth, 0, iconWidth, iconHeight, 0, 0, iconWidth, iconHeight);
        sprites[`${name}_icons`].push(canvas);
    }
    
    console.log(`✅ Spritesheet ${name} cortado en ${sprites[`${name}_icons`].length} iconos`);
}

function dibujarSprite(name, x, y, size = TILE) {
    const img = sprites[name];
    if (!img || !img.complete) {
        ctx.fillStyle = '#555';
        ctx.fillRect(x, y, size, size);
        return false;
    }
    ctx.drawImage(img, x, y, size, size);
    return true;
}

function dibujarTileAleatorio(tilesetName, x, y, size = TILE) {
    const tiles = tilesets[tilesetName];
    if (!tiles || tiles.length === 0) {
        ctx.fillStyle = '#555';
        ctx.fillRect(x, y, size, size);
        return false;
    }
    const tileIndex = Math.floor(Math.random() * tiles.length);
    const tile = tiles[tileIndex];
    ctx.drawImage(tile, x, y, size, size);
    return true;
}

function dibujarIcono(spritesheetName, iconIndex, x, y, size = 32) {
    const icons = sprites[`${spritesheetName}_icons`];
    if (!icons || !icons[iconIndex]) {
        return false;
    }
    const icon = icons[iconIndex];
    ctx.drawImage(icon, x, y, size, size);
    return true;
}

// ===== ESTADO DEL JUEGO =====
let canvas, ctx;
let gameStarted = false;
let currentPlayer = null;
let lastDirection = { x: 0, y: 1 };
let gameLoop, timeLoop;

const gameState = {
    player: { x: 50, y: 50, vida: 100, energia: 100, hambre: 100, sexo: 'man' },
    recursos: { madera: 0, piedra: 0, trigo: 0, pan: 0 },
    tiempo: { dia: 1, hora: 8, minuto: 0 },
    clima: 'soleado',
    edificios: [],
    enemigos: [],
    logros: [],
    mapa: []
};

// ===== RECETAS =====
const RECETAS = {
    casa: { nombre: 'Casa', costo: { madera: 20, piedra: 10 }, efecto: 'Refugio básico' },
    almacen: { nombre: 'Almacén', costo: { madera: 15, piedra: 15 }, efecto: '+50 capacidad' },
    herreria: { nombre: 'Herrería', costo: { madera: 25, piedra: 20 }, efecto: 'Fabricar herramientas' },
    torre: { nombre: 'Torre', costo: { madera: 30, piedra: 30 }, efecto: 'Defensa contra lobos' },
    molino: { nombre: 'Molino', costo: { madera: 20, piedra: 15 }, efecto: 'Procesar trigo en pan' },
    telar: { nombre: 'Telar', costo: { madera: 15, piedra: 5 }, efecto: 'Procesar algodón' },
    refugio: { nombre: 'Refugio', costo: { madera: 10, piedra: 5 }, efecto: 'Dormir y recuperar energía' },
    fogata: { nombre: 'Fogata', costo: { madera: 5, piedra: 0 }, efecto: 'Cocinar y calor' },
    antorcha: { nombre: 'Antorcha', costo: { madera: 3, piedra: 0 }, efecto: 'Iluminar de noche' },
    huerto: { nombre: 'Huerto', costo: { madera: 8, piedra: 2 }, efecto: 'Cultivar trigo' }
};

// ===== INICIALIZACIÓN =====
window.addEventListener('DOMContentLoaded', () => {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    cargarSprites();
    
    const saved = localStorage.getItem('supervivencia_user');
    if (saved) {
        document.getElementById('username').value = saved;
    }
});

function ajustarCanvas() {
    const container = document.querySelector('.canvas-container');
    if (!container || !canvas) return;
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
}

async function iniciarJuego() {
    const username = document.getElementById('username').value.trim();
    const msg = document.getElementById('login-msg');
    
    if (username.length < 3) {
        msg.textContent = 'Mínimo 3 caracteres';
        return;
    }
    
    msg.textContent = 'Cargando...';
    
    const saved = localStorage.getItem('supervivencia_' + username);
    if (saved) {
        try {
            const data = JSON.parse(saved);
            Object.assign(gameState, data);
        } catch (e) {
            inicializarMapa();
        }
    } else {
        inicializarMapa();
    }
    
    currentPlayer = username;
    localStorage.setItem('supervivencia_user', username);
    
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');
    document.getElementById('colono-nombre').textContent = username;
    
    ajustarCanvas();
    gameStarted = true;
    renderizarMapa();
    actualizarUI();
    
    window.addEventListener('resize', () => { ajustarCanvas(); renderizarMapa(); });
    
    iniciarLoops();
    log('🌅 Bienvenido a tu aldea. WASD para mover, E para recolectar.');
}

function inicializarMapa() {
    gameState.mapa = [];
    for (let y = 0; y < MAP_SIZE; y++) {
        gameState.mapa[y] = [];
        for (let x = 0; x < MAP_SIZE; x++) {
            // Alternar entre suelo1 y suelo2 aleatoriamente
            const tileset = Math.random() < 0.5 ? 'suelo1' : 'suelo2';
            gameState.mapa[y][x] = { tipo: 'suelo', tileset: tileset };
        }
    }
    
    // Agregar recursos aleatorios
    for (let i = 0; i < 200; i++) {
        const x = Math.floor(Math.random() * MAP_SIZE);
        const y = Math.floor(Math.random() * MAP_SIZE);
        const rand = Math.random();
        if (rand < 0.5) gameState.mapa[y][x] = { tipo: 'madera' };
        else if (rand < 0.8) gameState.mapa[y][x] = { tipo: 'piedra' };
        else gameState.mapa[y][x] = { tipo: 'trigo' };
    }
    
    gameState.player.x = Math.floor(MAP_SIZE / 2);
    gameState.player.y = Math.floor(MAP_SIZE / 2);
}

function iniciarLoops() {
    if (gameLoop) clearInterval(gameLoop);
    if (timeLoop) clearInterval(timeLoop);
    gameLoop = setInterval(renderizarMapa, 1000 / 30);
    timeLoop = setInterval(tickTiempo, 1000);
}

function tickTiempo() {
    gameState.tiempo.minuto += 10;
    if (gameState.tiempo.minuto >= 60) {
        gameState.tiempo.minuto = 0;
        gameState.tiempo.hora++;
        if (gameState.tiempo.hora >= 24) {
            gameState.tiempo.hora = 0;
            gameState.tiempo.dia++;
            log('🌅 Día ' + gameState.tiempo.dia);
        }
    }
    
    if (gameState.tiempo.minuto === 0) {
        gameState.player.hambre = Math.max(0, gameState.player.hambre - 1);
        if (esNoche()) {
            gameState.player.energia = Math.max(0, gameState.player.energia - 2);
        } else {
            gameState.player.energia = Math.min(MAX_ENERGY, gameState.player.energia + 1);
        }
    }
    
    if (esNoche() && Math.random() < 0.1 && gameState.enemigos.length < 5) {
        spawnLobo();
    }
    
    if (!esNoche()) {
        gameState.enemigos = [];
    }
    
    actualizarUI();
    guardarJuego();
}

function esNoche() {
    return gameState.tiempo.hora >= 20 || gameState.tiempo.hora < 6;
}

function renderizarMapa() {
    if (!ctx || canvas.width === 0) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const tilesX = Math.ceil(canvas.width / TILE);
    const tilesY = Math.ceil(canvas.height / TILE);
    const startX = gameState.player.x - Math.floor(tilesX / 2);
    const startY = gameState.player.y - Math.floor(tilesY / 2);
    
    // Dibujar mapa
    for (let y = 0; y < tilesY; y++) {
        for (let x = 0; x < tilesX; x++) {
            const mapX = startX + x;
            const mapY = startY + y;
            const screenX = x * TILE;
            const screenY = y * TILE;
            
            if (mapX < 0 || mapX >= MAP_SIZE || mapY < 0 || mapY >= MAP_SIZE) continue;
            
            const tile = gameState.mapa[mapY][mapX];
            
            if (tile.tipo === 'suelo') {
                // Dibujar tile aleatorio del tileset
                dibujarTileAleatorio(tile.tileset, screenX, screenY, TILE);
            } else if (tile.tipo === 'madera') {
                dibujarSprite('suelo1', screenX, screenY, TILE); // Fondo
                dibujarSprite('madera', screenX, screenY, TILE); // Recurso encima
            } else if (tile.tipo === 'piedra') {
                dibujarSprite('suelo1', screenX, screenY, TILE);
                dibujarSprite('piedra', screenX, screenY, TILE);
            } else if (tile.tipo === 'trigo') {
                dibujarSprite('suelo1', screenX, screenY, TILE);
                dibujarSprite('trigo', screenX, screenY, TILE);
            }
        }
    }
    
    // Dibujar edificios
    gameState.edificios.forEach(ed => {
        const sx = (ed.x - startX) * TILE;
        const sy = (ed.y - startY) * TILE;
        if (sx < -TILE || sx > canvas.width || sy < -TILE || sy > canvas.height) return;
        dibujarSprite(ed.tipo, sx, sy, TILE);
    });
    
    // Dibujar enemigos
    gameState.enemigos.forEach(enemigo => {
        const sx = (enemigo.x - startX) * TILE;
        const sy = (enemigo.y - startY) * TILE;
        if (sx < -TILE || sx > canvas.width || sy < -TILE || sy > canvas.height) return;
        dibujarSprite('lobo', sx, sy, TILE);
    });
    
    // Dibujar jugador
    const playerSX = Math.floor(tilesX / 2) * TILE;
    const playerSY = Math.floor(tilesY / 2) * TILE;
    dibujarSprite(gameState.player.sexo, playerSX, playerSY, TILE);
    
    // Oscuridad nocturna
    if (esNoche()) {
        ctx.fillStyle = 'rgba(0, 0, 30, 0.7)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        const grad = ctx.createRadialGradient(
            playerSX + TILE/2, playerSY + TILE/2, 0,
            playerSX + TILE/2, playerSY + TILE/2, TILE * 3
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,30,0.5)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}

document.addEventListener('keydown', (e) => {
    if (!gameStarted) return;
    
    if (e.key === 'e' || e.key === 'E') { accionRecolectar(); return; }
    
    let newX = gameState.player.x;
    let newY = gameState.player.y;
    let moved = false;
    
    switch (e.key) {
        case 'ArrowUp': case 'w': case 'W': newY--; lastDirection = { x: 0, y: -1 }; moved = true; break;
        case 'ArrowDown': case 's': case 'S': newY++; lastDirection = { x: 0, y: 1 }; moved = true; break;
        case 'ArrowLeft': case 'a': case 'A': newX--; lastDirection = { x: -1, y: 0 }; moved = true; break;
        case 'ArrowRight': case 'd': case 'D': newX++; lastDirection = { x: 1, y: 0 }; moved = true; break;
    }
    
    if (!moved) return;
    e.preventDefault();
    
    if (newX < 0 || newX >= MAP_SIZE || newY < 0 || newY >= MAP_SIZE) return;
    
    const ed = gameState.edificios.find(b => b.x === newX && b.y === newY);
    if (ed) return;
    
    gameState.player.x = newX;
    gameState.player.y = newY;
    gameState.player.energia = Math.max(0, gameState.player.energia - 1);
});

function accionRecolectar() {
    const x = gameState.player.x;
    const y = gameState.player.y;
    const tile = gameState.mapa[y][x];
    
    if (gameState.player.energia < 10) {
        log('⚡ Sin energía. Comé algo.');
        return;
    }
    
    if (tile.tipo === 'madera') {
        gameState.recursos.madera += 5;
        gameState.mapa[y][x] = { tipo: 'suelo', tileset: Math.random() < 0.5 ? 'suelo1' : 'suelo2' };
        log('🪵 +5 madera');
    } else if (tile.tipo === 'piedra') {
        gameState.recursos.piedra += 3;
        gameState.mapa[y][x] = { tipo: 'suelo', tileset: Math.random() < 0.5 ? 'suelo1' : 'suelo2' };
        log('🪨 +3 piedra');
    } else if (tile.tipo === 'trigo') {
        gameState.recursos.trigo += 2;
        gameState.mapa[y][x] = { tipo: 'suelo', tileset: Math.random() < 0.5 ? 'suelo1' : 'suelo2' };
        log('🌾 +2 trigo');
    } else {
        log('❌ Nada que recolectar aquí.');
        return;
    }
    
    gameState.player.energia -= 10;
    actualizarUI();
    guardarJuego();
}

function accionComer() {
    if (gameState.recursos.pan < 1) {
        log('❌ No tenés pan.');
        return;
    }
    gameState.recursos.pan--;
    gameState.player.hambre = Math.min(MAX_HUNGER, gameState.player.hambre + 30);
    gameState.player.energia = Math.min(MAX_ENERGY, gameState.player.energia + 10);
    log('🍞 Comiste pan. +30 hambre, +10 energía');
    actualizarUI();
    guardarJuego();
}

function accionDormir() {
    const refugio = gameState.edificios.find(b => 
        b.tipo === 'refugio' || b.tipo === 'casa'
    );
    
    if (!refugio) {
        log('🏠 Necesitás un refugio o casa.');
        return;
    }
    
    gameState.tiempo.hora += 8;
    if (gameState.tiempo.hora >= 24) {
        gameState.tiempo.hora -= 24;
        gameState.tiempo.dia++;
    }
    gameState.player.energia = MAX_ENERGY;
    gameState.player.hambre = Math.max(0, gameState.player.hambre - 10);
    log('😴 Dormiste. +100 energía, -10 hambre');
    actualizarUI();
    guardarJuego();
}

function construir(tipo) {
    const receta = RECETAS[tipo];
    if (!receta) return;
    
    if (gameState.recursos.madera < receta.costo.madera || 
        gameState.recursos.piedra < receta.costo.piedra) {
        log('❌ Faltan recursos.');
        return;
    }
    
    const x = gameState.player.x;
    const y = gameState.player.y;
    
    if (gameState.edificios.find(b => b.x === x && b.y === y)) {
        log('❌ Ya hay algo aquí.');
        return;
    }
    
    gameState.recursos.madera -= receta.costo.madera;
    gameState.recursos.piedra -= receta.costo.piedra;
    gameState.edificios.push({ tipo, x, y });
    
    log('✅ ' + receta.nombre + ' construido.');
    actualizarUI();
    guardarJuego();
}

function abrirMenu() {
    log('☰ Menú principal (en desarrollo)');
}

function spawnLobo() {
    let x, y, intentos = 0;
    do {
        x = Math.floor(Math.random() * MAP_SIZE);
        y = Math.floor(Math.random() * MAP_SIZE);
        intentos++;
    } while ((Math.abs(x - gameState.player.x) < 10 || Math.abs(y - gameState.player.y) < 10) && intentos < 50);
    
    if (intentos < 50) {
        gameState.enemigos.push({ x, y, vida: 20 });
        log('🐺 ¡Un lobo se acerca!');
    }
}

function actualizarUI() {
    document.getElementById('res-madera').textContent = gameState.recursos.madera;
    document.getElementById('res-piedra').textContent = gameState.recursos.piedra;
    document.getElementById('res-trigo').textContent = gameState.recursos.trigo;
    document.getElementById('res-pan').textContent = gameState.recursos.pan;
    
    document.getElementById('stat-vida').textContent = gameState.player.vida;
    document.getElementById('stat-hambre').textContent = gameState.player.hambre;
    document.getElementById('stat-energia').textContent = gameState.player.energia;
    
    document.getElementById('bar-vida').style.width = gameState.player.vida + '%';
    document.getElementById('bar-hambre').style.width = gameState.player.hambre + '%';
    document.getElementById('bar-energia').style.width = gameState.player.energia + '%';
    
    document.getElementById('dia-info').textContent = 'Día ' + gameState.tiempo.dia;
    document.getElementById('hora-info').textContent = 
        String(gameState.tiempo.hora).padStart(2, '0') + ':' + 
        String(gameState.tiempo.minuto).padStart(2, '0');
}

function log(texto) {
    const logEl = document.getElementById('log-content');
    if (!logEl) return;
    
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    
    const hora = String(gameState.tiempo.hora).padStart(2, '0') + ':' + 
                 String(gameState.tiempo.minuto).padStart(2, '0');
    
    if (texto.includes('✅')) entry.classList.add('recurso');
    else if (texto.includes('🐺') || texto.includes('⚔️')) entry.classList.add('combate');
    else if (texto.includes('🏆')) entry.classList.add('logro');
    else entry.classList.add('sistema');
    
    entry.textContent = '[' + hora + '] ' + texto;
    logEl.appendChild(entry);
    
    while (logEl.children.length > 50) {
        logEl.removeChild(logEl.firstChild);
    }
    
    logEl.scrollTop = logEl.scrollHeight;
}

function guardarJuego() {
    if (!currentPlayer) return;
    localStorage.setItem('supervivencia_' + currentPlayer, JSON.stringify(gameState));
}

function cerrarSesion() {
    if (confirm('¿Salir del juego?')) {
        guardarJuego();
        localStorage.removeItem('supervivencia_user');
        location.reload();
    }
}