// ===== CONFIGURACIÓN =====
const TILE = 64;
const MAP_SIZE = 100;
const MAX_ENERGY = 100;
const MAX_HUNGER = 100;
const MAX_HEALTH = 100;
const RADIO_RECURSOS = 15;

// ===== SPRITES =====
const sprites = {};
let spritesCargados = 0;
const totalSprites = 12;

const spriteFiles = {
    'madera': 'madera.png',
    'piedra': 'piedra.png',
    'trigo': 'trigo.png',
    'man': 'man.png',
    'fem': 'fem.png',
    'casa': 'casa.png',
    'almacen': 'almacen.png',
    'herreria': 'herreria.png',
    'torre': 'torre.png',
    'refugio': 'refugio.png',
    'fogata': 'fogata.png',
    'molino': 'molino.png'
};

// Función para quitar fondo blanco de un sprite
function quitarFondoBlanco(img) {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    
    for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // Si el píxel es casi blanco, hacerlo transparente
        if (r > 230 && g > 230 && b > 230) {
            data[i + 3] = 0; // Alpha = 0 (transparente)
        }
    }
    
    ctx.putImageData(imageData, 0, 0);
    return canvas;
}

function cargarSprites() {
    Object.entries(spriteFiles).forEach(([name, file]) => {
        const img = new Image();
        img.onload = () => {
            spritesCargados++;
            console.log(`✅ ${name} cargado (${spritesCargados}/${totalSprites})`);
            
            // Quitar fondo blanco de los PNG
            if (file.endsWith('.png')) {
                sprites[name] = quitarFondoBlanco(img);
            } else {
                sprites[name] = img;
            }
            
            if (spritesCargados === totalSprites && gameStarted) {
                renderizarMapa();
            }
        };
        img.onerror = () => {
            console.warn(`⚠️ No se cargó: ${file}`);
        };
        img.src = `sprites/${file}`;
    });
}

function dibujarSprite(name, x, y, size = TILE) {
    const img = sprites[name];
    if (!img) {
        ctx.fillStyle = '#555';
        ctx.fillRect(x, y, size, size);
        return false;
    }
    ctx.drawImage(img, x, y, size, size);
    return true;
}

// ===== ESTADO DEL JUEGO =====
let canvas, ctx;
let gameStarted = false;
let currentPlayer = null;
let lastDirection = { x: 0, y: 1 };
let gameLoop, timeLoop;

const gameState = {
    player: { x: 50, y: 50, vida: 100, energia: 100, hambre: 100 },
    recursos: { madera: 0, piedra: 0, trigo: 0, pan: 5 },
    tiempo: { dia: 1, hora: 8, minuto: 0 },
    edificios: [],
    mapa: []
};

const RECETAS = {
    casa: { nombre: 'Casa', costo: { madera: 20, piedra: 10 } },
    almacen: { nombre: 'Almacén', costo: { madera: 15, piedra: 15 } },
    herreria: { nombre: 'Herrería', costo: { madera: 25, piedra: 20 } },
    torre: { nombre: 'Torre', costo: { madera: 30, piedra: 30 } },
    molino: { nombre: 'Molino', costo: { madera: 20, piedra: 15 } },
    telar: { nombre: 'Telar', costo: { madera: 15, piedra: 5 } },
    refugio: { nombre: 'Refugio', costo: { madera: 10, piedra: 5 } },
    fogata: { nombre: 'Fogata', costo: { madera: 5, piedra: 0 } },
    antorcha: { nombre: 'Antorcha', costo: { madera: 3, piedra: 0 } },
    huerto: { nombre: 'Huerto', costo: { madera: 8, piedra: 2 } }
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

function iniciarJuego() {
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
    log('🌅 Bienvenido. WASD para mover, E para recolectar.');
}

function inicializarMapa() {
    gameState.mapa = [];
    for (let y = 0; y < MAP_SIZE; y++) {
        gameState.mapa[y] = [];
        for (let x = 0; x < MAP_SIZE; x++) {
            gameState.mapa[y][x] = { tipo: 'cesped' };
        }
    }
    
    const cx = gameState.player.x;
    const cy = gameState.player.y;
    let recursosCercanos = 0;
    
    for (let dy = -RADIO_RECURSOS; dy <= RADIO_RECURSOS; dy++) {
        for (let dx = -RADIO_RECURSOS; dx <= RADIO_RECURSOS; dx++) {
            const x = cx + dx;
            const y = cy + dy;
            if (x < 0 || x >= MAP_SIZE || y < 0 || y >= MAP_SIZE) continue;
            if (dx === 0 && dy === 0) continue;
            
            const dist = Math.abs(dx) + Math.abs(dy);
            if (dist > RADIO_RECURSOS) continue;
            
            if (Math.random() < 0.4) {
                const rand = Math.random();
                if (rand < 0.45) {
                    gameState.mapa[y][x] = { tipo: 'madera' };
                    recursosCercanos++;
                } else if (rand < 0.75) {
                    gameState.mapa[y][x] = { tipo: 'piedra' };
                    recursosCercanos++;
                } else {
                    gameState.mapa[y][x] = { tipo: 'trigo' };
                    recursosCercanos++;
                }
            }
        }
    }
    
    console.log(`✅ ${recursosCercanos} recursos generados cerca del jugador`);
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
    
    for (let y = 0; y < tilesY; y++) {
        for (let x = 0; x < tilesX; x++) {
            const mapX = startX + x;
            const mapY = startY + y;
            const screenX = x * TILE;
            const screenY = y * TILE;
            
            if (mapX < 0 || mapX >= MAP_SIZE || mapY < 0 || mapY >= MAP_SIZE) continue;
            
            const tile = gameState.mapa[mapY][mapX];
            
            const shade = ((mapX + mapY) % 3 === 0) ? '#3a6b1e' : '#4a7c23';
            ctx.fillStyle = shade;
            ctx.fillRect(screenX, screenY, TILE, TILE);
            
            if (tile.tipo === 'madera') {
                dibujarSprite('madera', screenX, screenY, TILE);
            } else if (tile.tipo === 'piedra') {
                dibujarSprite('piedra', screenX, screenY, TILE);
            } else if (tile.tipo === 'trigo') {
                dibujarSprite('trigo', screenX, screenY, TILE);
            }
        }
    }
    
    gameState.edificios.forEach(ed => {
        const sx = (ed.x - startX) * TILE;
        const sy = (ed.y - startY) * TILE;
        if (sx < -TILE || sx > canvas.width || sy < -TILE || sy > canvas.height) return;
        dibujarSprite(ed.tipo, sx, sy, TILE);
    });
    
    const playerSX = Math.floor(tilesX / 2) * TILE;
    const playerSY = Math.floor(tilesY / 2) * TILE;
    dibujarSprite('man', playerSX, playerSY, TILE);
    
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
        gameState.mapa[y][x] = { tipo: 'cesped' };
        log('🪵 +5 madera');
    } else if (tile.tipo === 'piedra') {
        gameState.recursos.piedra += 3;
        gameState.mapa[y][x] = { tipo: 'cesped' };
        log('🪨 +3 piedra');
    } else if (tile.tipo === 'trigo') {
        gameState.recursos.trigo += 2;
        gameState.mapa[y][x] = { tipo: 'cesped' };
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

function toggleConstruir() {
    document.getElementById('build-menu').classList.toggle('hidden');
}

function construir(tipo) {
    const receta = RECETAS[tipo];
    if (!receta) {
        log('❌ Receta no encontrada: ' + tipo);
        return;
    }
    
    if (gameState.recursos.madera < receta.costo.madera || 
        gameState.recursos.piedra < receta.costo.piedra) {
        log('❌ Faltan recursos para ' + receta.nombre + '.');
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