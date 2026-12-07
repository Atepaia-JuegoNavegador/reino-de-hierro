const SUPABASE_URL = 'https://gxnetkaobsydisqaanee.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd4bmV0a2FvYnN5ZGlzcWFhbmVlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MTYwODAsImV4cCI6MjExMjA5MjA4MH0.OitmJDoz-EURHMXDD_qd1q9VDk0HiisfBWCLXeVnJbo';

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ===== VARIABLES GLOBALES =====
let currentPlayer = null;
let shopItems = [];
let playerInventory = [];
let enemies = [];
let combatLog = [];
let mapResources = [];
let activeTravel = null;
let mapCameraX = 0;
let mapCameraY = 0;
let quests = [];
let playerQuests = [];
let misionActual = null;
let recursoSeleccionado = null;
let viajeIntervalo = null;
let recursoLlegada = null;
let viajeInicio = 0;
let viajeDestino = null;
let otrosJugadores = [];

// ===== FRASES NARRATIVAS =====
const frases = {
    playerHit: [
        '{player} atacó a {enemy} con firmeza.',
        '{player} lanzó un golpe directo a {enemy}.',
        '{player} conectó un buen golpe en {enemy}.',
        '{player} hizo sangrar a {enemy}.',
        '{player} marcó a {enemy} con su arma.'
    ],
    playerCrit: [
        '¡{player} lanzó un golpe CRÍTICO devastador contra {enemy}!',
        '¡{player} encontró un punto débil y destrozó a {enemy}!',
        '¡Golpe demoledor de {player} sobre {enemy}!'
    ],
    playerDouble: [
        '{player} atacó dos veces seguidas a {enemy}.',
        '{player} encadenó dos golpes rápidos contra {enemy}.'
    ],
    playerMiss: [
        '{player} falló el ataque. {enemy} se movió a tiempo.',
        '{player} lanzó al aire. {enemy} esquivó con facilidad.',
        'El ataque de {player} no conectó.'
    ],
    enemyHit: [
        '{enemy} contraatacó e hirió a {player}.',
        '{enemy} le propinó un golpe a {player}.',
        '{enemy} marcó a {player} con un buen ataque.',
        '{player} recibió un golpe de {enemy}.'
    ],
    enemyCrit: [
        '¡{enemy} lanzó un golpe CRÍTICO brutal contra {player}!',
        '¡{enemy} encontró una apertura y destrozó a {player}!',
        '¡Golpe devastador de {enemy} sobre {player}!'
    ],
    enemyMiss: [
        '{enemy} falló. {player} esquivó el ataque.',
        '{enemy} lanzó al vacío. {player} se movió a tiempo.',
        'El ataque de {enemy} no conectó.'
    ],
    playerBlock: [
        '{player} bloqueó el ataque de {enemy} con su armadura.',
        '{player} absorbió el golpe gracias a su defensa.',
        'La armadura de {player} resistió el impacto.'
    ],
    enemyBlock: [
        '{enemy} bloqueó parte del daño con su resistencia.',
        '{enemy} resistió el golpe gracias a su dureza.',
        'El ataque de {player} rebotó en {enemy}.'
    ],
    playerDodgeCrit: [
        '{player} esquivó el golpe crítico de {enemy} por poco.',
        '{player} se apartó justo a tiempo del ataque letal.'
    ],
    roundEnd: [
        'La ronda terminó con ambos combatientes en pie.',
        'Fin de la ronda. El combate continúa.',
        'Ninguno cedió terreno en esta ronda.'
    ]
};

function fraseAleatoria(tipo, vars) {
    const lista = frases[tipo];
    let f = lista[Math.floor(Math.random() * lista.length)];
    f = f.replace('{player}', vars.player);
    f = f.replace('{enemy}', vars.enemy);
    return f;
}

// ===== CÁLCULO DE STATS DERIVADOS =====
function calcularStatsDerivados(stats) {
    const nivel = stats.level || 1;
    const str = stats.strength || 5;
    const sk = stats.skill || 5;
    const agi = stats.agility || 5;
    const con = stats.constitution || 5;
    const cha = stats.charisma || 5;
    const intel = stats.intelligence || 5;
    
    const maxHp = 100 + (con * 10) + (nivel * 5);
    const damage = (str * 2) + nivel;
    const armor = con;
    const hitChance = Math.max(10, Math.min(95, 50 + (sk - agi) * 2));
    const doubleChance = Math.min(25, sk * 0.5);
    const critChance = Math.min(20, agi * 0.3);
    const blockChance = Math.min(30, con * 0.4);
    const dodgeCritChance = Math.min(25, agi * 0.5);
    
    return {
        maxHp, damage, armor, hitChance, doubleChance,
        critChance, blockChance, dodgeCritChance,
        strength: str, skill: sk, agility: agi,
        constitution: con, charisma: cha, intelligence: intel
    };
}

function statsTotales(player) {
    const base = {
        strength: player.strength || 5,
        skill: player.skill || 5,
        agility: player.agility || 5,
        constitution: player.constitution || 5,
        charisma: player.charisma || 5,
        intelligence: player.intelligence || 5,
        level: player.level || 1
    };
    
    ['helmet', 'weapon', 'armor', 'boots'].forEach(slot => {
        const itemName = player['equipped_' + slot];
        if (itemName) {
            const item = shopItems.find(i => i.name === itemName);
            if (item) {
                base.strength += item.strength_bonus || 0;
                base.skill += item.skill_bonus || 0;
                base.agility += item.agility_bonus || 0;
                base.constitution += item.constitution_bonus || 0;
            }
        }
    });
    
    return { ...base, ...calcularStatsDerivados(base) };
}

// ===== NAVEGACIÓN POR MENÚ =====
async function mostrarSeccion(seccion) {
    document.querySelectorAll('.seccion').forEach(s => s.classList.add('hidden'));
    document.getElementById(`seccion-${seccion}`).classList.remove('hidden');
    
    document.querySelectorAll('.menu-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.menu-btn').forEach(btn => {
        if (btn.getAttribute('onclick').includes(seccion)) {
            btn.classList.add('active');
        }
    });
    
    if (seccion === 'mapa') {
        if (currentPlayer) {
            mapCameraX = currentPlayer.map_x;
            mapCameraY = currentPlayer.map_y;
        }
        await cargarOtrosJugadores();
        renderizarMapa();
    }
    if (seccion === 'combate') renderizarEnemigos();
    if (seccion === 'inventario') renderizarInventario();
    if (seccion === 'tienda') renderizarTienda();
    if (seccion === 'misiones') renderizarMisiones();
}

// ===== INICIO =====
window.addEventListener('DOMContentLoaded', async () => {
    const [shopRes, enemyRes, resourceRes, questRes] = await Promise.all([
        db.from('shop_items').select('*').order('price'),
        db.from('enemies').select('*').order('gold_reward'),
        db.from('map_resources').select('*, enemies(*)'),
        db.from('quests').select('*').eq('chapter', 1).order('id')
    ]);
    if (!shopRes.error) shopItems = shopRes.data;
    if (!enemyRes.error) enemies = enemyRes.data;
    if (!resourceRes.error) mapResources = resourceRes.data;
    if (!questRes.error) quests = questRes.data;
});

async function entrarJuego() {
    const username = document.getElementById('username').value.trim();
    const msgEl = document.getElementById('login-msg');
    
    if (username.length < 3) {
        msgEl.textContent = 'El nombre debe tener al menos 3 caracteres.';
        msgEl.className = 'msg error';
        return;
    }
    
    msgEl.textContent = 'Entrando al reino...';
    msgEl.className = 'msg';
    
    if (shopItems.length === 0 || enemies.length === 0) {
        const [shopRes, enemyRes] = await Promise.all([
            db.from('shop_items').select('*').order('price'),
            db.from('enemies').select('*').order('gold_reward')
        ]);
        if (!shopRes.error) shopItems = shopRes.data;
        if (!enemyRes.error) enemies = enemyRes.data;
    }
    
    const { data: existing, error: searchError } = await db
        .from('players').select('*').eq('username', username).single();
    
    if (searchError && searchError.code !== 'PGRST116') {
        msgEl.textContent = 'Error de conexión.';
        msgEl.className = 'msg error';
        return;
    }
    
    if (existing) {
        currentPlayer = existing;
    } else {
        const { data: newPlayer, error: insertError } = await db
            .from('players').insert([{ username }]).select().single();
        if (insertError) {
            msgEl.textContent = 'Error al crear personaje.';
            msgEl.className = 'msg error';
            return;
        }
        currentPlayer = newPlayer;
    }
    
    await cargarInventario();
    
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');
    
    actualizarUI();
    renderizarTienda();
    renderizarInventario();
    mostrarSeccion('principal');
    
    mapCameraX = currentPlayer.map_x || 0;
    mapCameraY = currentPlayer.map_y || 0;
    
	    // Cargar otros jugadores
    await cargarOtrosJugadores();
	
    // Recuperar viaje activo si existe
    await recuperarViajeActivo();
}

async function recuperarViajeActivo() {
    const { data, error } = await db
        .from('active_travels')
        .select('*, map_resources(*, enemies(*))')
        .eq('player_id', currentPlayer.id)
        .maybeSingle();
    
    if (error || !data) return;
    
    const arrivalTime = new Date(data.arrival_time).getTime();
    const ahora = Date.now();
    
    if (ahora >= arrivalTime) {
        // El viaje ya terminó mientras no estabas
        activeTravel = data;
        await completarViaje(data.map_resources);
    } else {
        // El viaje sigue activo: mostrar contador
        activeTravel = data;
        viajeInicio = data.start_time ? new Date(data.start_time).getTime() : ahora - (arrivalTime - ahora);
        viajeDestino = data.map_resources;
        const restante = Math.ceil((arrivalTime - ahora) / 1000);
        mostrarContadorHeader(restante, data.map_resources);
    }
}

async function cargarInventario() {
    const { data, error } = await db
        .from('inventory').select('*, shop_items(*)').eq('player_id', currentPlayer.id);
    if (!error && data) playerInventory = data;
}

function actualizarUI() {
    const stats = statsTotales(currentPlayer);
    const currentHp = currentPlayer.current_health || stats.maxHp;
    
    document.getElementById('player-name').textContent = currentPlayer.username;
    document.getElementById('player-level').textContent = currentPlayer.level;
    document.getElementById('player-gold').textContent = currentPlayer.gold;
    document.getElementById('player-xp').textContent = currentPlayer.experience;
    document.getElementById('player-xp-next').textContent = currentPlayer.level * 100;
    
    document.getElementById('stat-level').textContent = currentPlayer.level;
    document.getElementById('stat-hp').textContent = `${currentHp}/${stats.maxHp}`;
    document.getElementById('bar-hp').style.width = `${(currentHp / stats.maxHp) * 100}%`;
    
    document.getElementById('stat-str').textContent = stats.strength;
    document.getElementById('bar-str').style.width = `${Math.min(100, stats.strength * 5)}%`;
    document.getElementById('stat-skill').textContent = stats.skill;
    document.getElementById('bar-skill').style.width = `${Math.min(100, stats.skill * 5)}%`;
    document.getElementById('stat-agi').textContent = stats.agility;
    document.getElementById('bar-agi').style.width = `${Math.min(100, stats.agility * 5)}%`;
    document.getElementById('stat-con').textContent = stats.constitution;
    document.getElementById('bar-con').style.width = `${Math.min(100, stats.constitution * 5)}%`;
    document.getElementById('stat-cha').textContent = stats.charisma;
    document.getElementById('bar-cha').style.width = `${Math.min(100, stats.charisma * 5)}%`;
    document.getElementById('stat-int').textContent = stats.intelligence;
    document.getElementById('bar-int').style.width = `${Math.min(100, stats.intelligence * 5)}%`;
    
    document.getElementById('stat-armor').textContent = stats.armor;
    document.getElementById('stat-damage').textContent = stats.damage;
    document.getElementById('stat-hit').textContent = stats.hitChance.toFixed(1) + '%';
    document.getElementById('stat-double').textContent = stats.doubleChance.toFixed(1) + '%';
    document.getElementById('stat-crit').textContent = stats.critChance.toFixed(1) + '%';
    document.getElementById('stat-block').textContent = stats.blockChance.toFixed(1) + '%';
    document.getElementById('stat-dodge').textContent = stats.dodgeCritChance.toFixed(1) + '%';
    
    document.getElementById('slot-helmet').classList.toggle('equipped', !!currentPlayer.equipped_helmet);
    document.getElementById('slot-weapon').classList.toggle('equipped', !!currentPlayer.equipped_weapon);
    document.getElementById('slot-armor').classList.toggle('equipped', !!currentPlayer.equipped_armor);
    document.getElementById('slot-boots').classList.toggle('equipped', !!currentPlayer.equipped_boots);
    
    actualizarRecursosUI();
}

function actualizarRecursosUI() {
    document.getElementById('rec-wood').textContent = currentPlayer.resources_wood || 0;
    document.getElementById('rec-iron').textContent = currentPlayer.resources_iron || 0;
    document.getElementById('rec-clay').textContent = currentPlayer.resources_clay || 0;
    document.getElementById('rec-gold').textContent = currentPlayer.resources_gold || 0;
}

function renderizarTienda() {
    const container = document.getElementById('shop-list');
    container.innerHTML = '';
    shopItems.forEach(item => {
        const div = document.createElement('div');
        div.className = 'item';
        let statsText = [];
        if (item.strength_bonus) statsText.push(`+${item.strength_bonus} FUE`);
        if (item.skill_bonus) statsText.push(`+${item.skill_bonus} HAB`);
        if (item.agility_bonus) statsText.push(`+${item.agility_bonus} AGI`);
        if (item.constitution_bonus) statsText.push(`+${item.constitution_bonus} CON`);
        div.innerHTML = `
            <div class="item-info">
                <span class="item-name">${item.name}</span>
                <span class="item-stats">${statsText.join(' | ')} | 🪙 ${item.price}</span>
            </div>
            <button onclick="comprarItem(${item.id})" ${currentPlayer.gold < item.price ? 'disabled' : ''}>Comprar</button>
        `;
        container.appendChild(div);
    });
}

function renderizarInventario() {
    const container = document.getElementById('inventory-list');
    container.innerHTML = '';
    if (playerInventory.length === 0) {
        container.innerHTML = '<p style="color:#666; font-style:italic;">Tu inventario está vacío.</p>';
    } else {
        playerInventory.forEach(inv => {
            const item = inv.shop_items;
            const div = document.createElement('div');
            div.className = 'item';
            
            const estaEquipado = currentPlayer['equipped_' + item.type] === item.name;
            const textoBoton = estaEquipado ? 'Desequipar' : 'Equipar';
            const funcionBoton = estaEquipado 
                ? `desequiparItem(${inv.id}, '${item.type}', '${item.name}')`
                : `equiparItem(${inv.id}, '${item.type}', '${item.name}')`;
            
            div.innerHTML = `
                <div class="item-info">
                    <span class="item-name">${item.name}</span>
                    <span class="item-stats">Tipo: ${item.type}</span>
                </div>
                <button onclick="${funcionBoton}">${textoBoton}</button>
            `;
            container.appendChild(div);
        });
    }
    
    actualizarRecursosUI();
}

async function comprarItem(itemId) {
    const item = shopItems.find(i => i.id === itemId);
    if (!item || currentPlayer.gold < item.price) return;
    const { error: e1 } = await db.from('players').update({ gold: currentPlayer.gold - item.price }).eq('id', currentPlayer.id);
    if (e1) return;
    currentPlayer.gold -= item.price;
    const { error: e2 } = await db.from('inventory').insert([{ player_id: currentPlayer.id, item_id: itemId }]);
    if (e2) {
        await db.from('players').update({ gold: currentPlayer.gold + item.price }).eq('id', currentPlayer.id);
        return;
    }
    await cargarInventario();
    actualizarUI();
    renderizarTienda();
    renderizarInventario();
}

async function equiparItem(invId, type, itemName) {
    const { error } = await db.from('players').update({ ['equipped_' + type]: itemName }).eq('id', currentPlayer.id);
    if (error) return;
    currentPlayer['equipped_' + type] = itemName;
    await cargarInventario();
    actualizarUI();
    renderizarInventario();
    await actualizarProgresoMision('equipar', itemName);
}

async function desequiparItem(invId, type, itemName) {
    const { error } = await db.from('players').update({ ['equipped_' + type]: null }).eq('id', currentPlayer.id);
    if (error) return;
    currentPlayer['equipped_' + type] = null;
    await cargarInventario();
    actualizarUI();
    renderizarInventario();
}

// ===== COMBATE =====
function mostrarCombate() {
    mostrarSeccion('combate');
}

function renderizarEnemigos() {
    const container = document.getElementById('enemy-list');
    container.innerHTML = '';
    enemies.forEach(enemy => {
        const stats = calcularStatsDerivados(enemy);
        const div = document.createElement('div');
        div.className = `enemy-card ${enemy.difficulty}`;
        div.onclick = () => iniciarCombate(enemy);
        div.innerHTML = `
            <div class="enemy-info">
                <h4>${enemy.name}</h4>
                <p>❤️ ${stats.maxHp} | ⚔️ Daño ${stats.damage} | 🛡️ ${stats.armor}</p>
            </div>
            <div class="enemy-reward">
                🪙 ${enemy.gold_reward} | ⭐ ${enemy.xp_reward} XP
            </div>
        `;
        container.appendChild(div);
    });
}

function simularCombate(playerSnapshot, enemySnapshot, maxRounds) {
    const log = [];
    let playerHp = playerSnapshot.derived.maxHp;
    let enemyHp = enemySnapshot.derived.maxHp;
    let playerTotalDmg = 0;
    let enemyTotalDmg = 0;
    let round = 0;
    let winner = null;
    const vars = { player: playerSnapshot.name, enemy: enemySnapshot.name };
    
    while (round < maxRounds && playerHp > 0 && enemyHp > 0) {
        round++;
        const roundLog = { round, entries: [] };
        
        const hitRoll = Math.random() * 100;
        if (hitRoll <= playerSnapshot.derived.hitChance) {
            let dmg = playerSnapshot.derived.damage;
            let isCrit = Math.random() * 100 <= playerSnapshot.derived.critChance;
            let isDouble = Math.random() * 100 <= playerSnapshot.derived.doubleChance;
            
            if (isCrit) {
                dmg *= 2;
                roundLog.entries.push({ type: 'crit', text: fraseAleatoria('playerCrit', vars) });
            } else {
                roundLog.entries.push({ type: 'player', text: fraseAleatoria('playerHit', vars) });
            }
            
            if (Math.random() * 100 <= enemySnapshot.derived.blockChance) {
                dmg = Math.floor(dmg * 0.5);
                roundLog.entries.push({ type: 'block', text: fraseAleatoria('enemyBlock', vars) });
            }
            
            dmg = Math.max(1, dmg - Math.floor(enemySnapshot.derived.armor / 2));
            enemyHp = Math.max(0, enemyHp - dmg);
            playerTotalDmg += dmg;
            roundLog.entries.push({ type: 'player', text: `→ ${dmg} de daño. (${enemyHp} HP restantes)` });
            
            if (isDouble && enemyHp > 0) {
                let dmg2 = Math.max(1, playerSnapshot.derived.damage - Math.floor(enemySnapshot.derived.armor / 2));
                enemyHp = Math.max(0, enemyHp - dmg2);
                playerTotalDmg += dmg2;
                roundLog.entries.push({ type: 'double', text: fraseAleatoria('playerDouble', vars) + ` → ${dmg2} de daño extra.` });
            }
        } else {
            roundLog.entries.push({ type: 'miss', text: fraseAleatoria('playerMiss', vars) });
        }
        
        if (enemyHp <= 0) {
            roundLog.entries.push({ type: 'system', text: `¡${vars.enemy} ha caído!` });
            log.push(roundLog);
            winner = 'player';
            break;
        }
        
        const enemyHitRoll = Math.random() * 100;
        const enemyIsCrit = Math.random() * 100 <= enemySnapshot.derived.critChance;
        if (enemyIsCrit && Math.random() * 100 <= playerSnapshot.derived.dodgeCritChance) {
            roundLog.entries.push({ type: 'block', text: fraseAleatoria('playerDodgeCrit', vars) });
        } else if (enemyHitRoll <= enemySnapshot.derived.hitChance) {
            let dmg = enemySnapshot.derived.damage;
            
            if (enemyIsCrit) {
                dmg *= 2;
                roundLog.entries.push({ type: 'crit', text: fraseAleatoria('enemyCrit', vars) });
            } else {
                roundLog.entries.push({ type: 'enemy', text: fraseAleatoria('enemyHit', vars) });
            }
            
            if (Math.random() * 100 <= playerSnapshot.derived.blockChance) {
                dmg = Math.floor(dmg * 0.5);
                roundLog.entries.push({ type: 'block', text: fraseAleatoria('playerBlock', vars) });
            }
            
            dmg = Math.max(1, dmg - Math.floor(playerSnapshot.derived.armor / 2));
            playerHp = Math.max(0, playerHp - dmg);
            enemyTotalDmg += dmg;
            roundLog.entries.push({ type: 'enemy', text: `→ ${dmg} de daño. (${playerHp} HP restantes)` });
        } else {
            roundLog.entries.push({ type: 'miss', text: fraseAleatoria('enemyMiss', vars) });
        }
        
        if (playerHp <= 0) {
            roundLog.entries.push({ type: 'system', text: `¡${vars.player} ha caído!` });
            log.push(roundLog);
            winner = 'enemy';
            break;
        }
        
        if (round % 3 === 0) {
            roundLog.entries.push({ type: 'system', text: fraseAleatoria('roundEnd', vars) });
        }
        
        log.push(roundLog);
    }
    
    if (!winner) {
        if (playerTotalDmg > enemyTotalDmg) winner = 'player';
        else if (enemyTotalDmg > playerTotalDmg) winner = 'enemy';
        else winner = 'draw';
        log.push({ round: round + 1, entries: [{ type: 'system', text: `Rondas agotadas. ${winner === 'draw' ? 'Empate técnico.' : (winner === 'player' ? vars.player + ' hizo más daño y gana.' : vars.enemy + ' hizo más daño y gana.')}` }] });
    }
    
    return { log, winner, playerHp, enemyHp, playerTotalDmg, enemyTotalDmg, rounds: round };
}

async function iniciarCombate(enemy) {
    const playerStats = statsTotales(currentPlayer);
    const playerSnapshot = {
        name: currentPlayer.username,
        derived: playerStats,
        currentHp: currentPlayer.current_health || playerStats.maxHp
    };
    
    const enemyStats = calcularStatsDerivados(enemy);
    const enemySnapshot = {
        name: enemy.name,
        derived: enemyStats
    };
    
    const maxRounds = enemy.max_rounds || 15;
    const resultado = simularCombate(playerSnapshot, enemySnapshot, maxRounds);
    
    combatLog = resultado.log;
    
    document.getElementById('enemy-selection').classList.add('hidden');
    document.getElementById('combat-result').classList.remove('hidden');
    
    const titleEl = document.getElementById('result-title');
    if (resultado.winner === 'player') {
        titleEl.textContent = '🏆 ¡VICTORIA!';
        titleEl.className = 'victory';
    } else if (resultado.winner === 'enemy') {
        titleEl.textContent = '💀 DERROTA';
        titleEl.className = 'defeat';
    } else {
        titleEl.textContent = '⚖️ EMPATE';
        titleEl.className = '';
    }
    
    document.getElementById('result-subtitle').textContent = `Combate resuelto en ${resultado.rounds} rondas.`;
    document.getElementById('result-player-name').textContent = playerSnapshot.name;
    document.getElementById('result-player-hp').textContent = `${Math.max(0, resultado.playerHp)} / ${playerStats.maxHp}`;
    document.getElementById('result-player-dmg').textContent = resultado.playerTotalDmg;
    document.getElementById('result-enemy-name').textContent = enemySnapshot.name;
    document.getElementById('result-enemy-hp').textContent = `${Math.max(0, resultado.enemyHp)} / ${enemyStats.maxHp}`;
    document.getElementById('result-enemy-dmg').textContent = resultado.enemyTotalDmg;
    
    const logContainer = document.getElementById('combat-log');
    logContainer.innerHTML = '';
    logContainer.classList.add('hidden');
    
    resultado.log.forEach(r => {
        const roundDiv = document.createElement('div');
        roundDiv.className = 'log-round';
        roundDiv.innerHTML = `<div class="log-round-title">— Ronda ${r.round} —</div>`;
        r.entries.forEach(e => {
            const p = document.createElement('div');
            p.className = 'log-entry ' + e.type;
            p.textContent = e.text;
            roundDiv.appendChild(p);
        });
        logContainer.appendChild(roundDiv);
    });
    
    window._ultimoCombate = { resultado, enemy, playerStats };
}

function toggleLog() {
    const log = document.getElementById('combat-log');
    log.classList.toggle('hidden');
}

async function continuarPostCombate() {
    const { resultado, enemy, playerStats } = window._ultimoCombate;
    
    if (resultado.winner === 'player') {
        currentPlayer.gold += enemy.gold_reward;
        currentPlayer.experience += enemy.xp_reward;
        
        const xpNecesario = currentPlayer.level * 100;
        if (currentPlayer.experience >= xpNecesario) {
            currentPlayer.level += 1;
            currentPlayer.experience -= xpNecesario;
            currentPlayer.strength = (currentPlayer.strength || 5) + 1;
            currentPlayer.skill = (currentPlayer.skill || 5) + 1;
            currentPlayer.agility = (currentPlayer.agility || 5) + 1;
            currentPlayer.constitution = (currentPlayer.constitution || 5) + 1;
        }
        
        currentPlayer.current_health = Math.max(1, resultado.playerHp);
        
        await db.from('players').update({
            gold: currentPlayer.gold,
            experience: currentPlayer.experience,
            level: currentPlayer.level,
            strength: currentPlayer.strength,
            skill: currentPlayer.skill,
            agility: currentPlayer.agility,
            constitution: currentPlayer.constitution,
            current_health: currentPlayer.current_health
        }).eq('id', currentPlayer.id);
        
        await actualizarProgresoMision('matar', enemy.name);
        
        if (enemy.name === 'Golem de Piedra') {
            document.getElementById('game-screen').classList.add('hidden');
            document.getElementById('victory-screen').classList.remove('hidden');
            return;
        }
    } else if (resultado.winner === 'enemy') {
        currentPlayer.current_health = Math.floor(playerStats.maxHp * 0.3);
        await db.from('players').update({ current_health: currentPlayer.current_health }).eq('id', currentPlayer.id);
    }
    
    document.getElementById('combat-result').classList.add('hidden');
    document.getElementById('enemy-selection').classList.remove('hidden');
    
    actualizarUI();
}

async function volverAEnemigos() {
    document.getElementById('combat-result').classList.add('hidden');
    document.getElementById('enemy-selection').classList.remove('hidden');
    renderizarEnemigos();
}

// ===== MAPA Y VIAJES =====
function renderizarMapa() {
    const grid = document.getElementById('map-grid');
    if (!grid) return;
    grid.innerHTML = '';
    
    const startX = mapCameraX - 5;
    const startY = mapCameraY - 5;
    
    for (let y = 0; y < 10; y++) {
        for (let x = 0; x < 10; x++) {
            const cellX = startX + x;
            const cellY = startY + y;
            
            const cell = document.createElement('div');
            cell.className = 'map-cell';
            
            const coordsDiv = document.createElement('div');
            coordsDiv.className = 'map-cell-coords';
            coordsDiv.textContent = `${cellX},${cellY}`;
            cell.appendChild(coordsDiv);
            
            if (currentPlayer && currentPlayer.map_x === cellX && currentPlayer.map_y === cellY) {
                cell.classList.add('player');
                const playerLabel = document.createElement('div');
                playerLabel.textContent = 'TÚ';
                playerLabel.style.fontWeight = 'bold';
                cell.appendChild(playerLabel);
            }
                        // Mostrar otros jugadores
            const otroJugador = otrosJugadores.find(j => j.map_x === cellX && j.map_y === cellY);
            if (otroJugador) {
                cell.classList.add('otro-jugador');
                const otroLabel = document.createElement('div');
                otroLabel.textContent = otroJugador.username.substring(0, 3).toUpperCase();
                otroLabel.style.fontWeight = 'bold';
                otroLabel.style.fontSize = '0.5rem';
                cell.title = otroJugador.username + ' (Nv.' + otroJugador.level + ')';
                cell.appendChild(otroLabel);
            }
            const resource = mapResources.find(r => r.x === cellX && r.y === cellY);
            if (resource) {
                cell.classList.add('resource', resource.resource_type);
                const resourceLabel = document.createElement('div');
                resourceLabel.textContent = resource.resource_type.substring(0, 3).toUpperCase();
                resourceLabel.style.fontWeight = 'bold';
                cell.appendChild(resourceLabel);
                cell.onclick = () => abrirExplorar(resource);
            }
            
            grid.appendChild(cell);
        }
    }
    
    document.getElementById('map-center-x').textContent = mapCameraX;
    document.getElementById('map-center-y').textContent = mapCameraY;
    if (currentPlayer) {
        document.getElementById('player-x').textContent = currentPlayer.map_x;
        document.getElementById('player-y').textContent = currentPlayer.map_y;
    }
}

function moverCamara(direccion) {
    const paso = 5;
    
    switch(direccion) {
        case 'arriba': mapCameraY += paso; break;
        case 'abajo': mapCameraY -= paso; break;
        case 'izquierda': mapCameraX -= paso; break;
        case 'derecha': mapCameraX += paso; break;
    }
    
    mapCameraX = Math.max(5, Math.min(94, mapCameraX));
    mapCameraY = Math.max(5, Math.min(94, mapCameraY));
    
    renderizarMapa();
}

function centrarEnCoordenadas() {
    const x = parseInt(document.getElementById('coord-x').value);
    const y = parseInt(document.getElementById('coord-y').value);
    
    if (isNaN(x) || isNaN(y)) {
        alert('Ingresá ambas coordenadas (0-99).');
        return;
    }
    if (x < 0 || x > 99 || y < 0 || y > 99) {
        alert('Las coordenadas deben estar entre 0 y 99.');
        return;
    }
    
    mapCameraX = x;
    mapCameraY = y;
    renderizarMapa();
}

function abrirExplorar(resource) {
    if (!currentPlayer) return;
    if (activeTravel) {
        alert('Estás en viaje. No podés explorar otro destino hasta llegar o cancelar.');
        return;
    }
    
    recursoSeleccionado = resource;
    
    document.getElementById('modal-titulo').textContent = resource.name;
    
    const descripciones = {
        wood: 'Un denso bosque de robles centenarios. Los leñadores dicen que las ratas gigantes anidan entre las raíces.',
        iron: 'Una mina abandonada con vetas de hierro puro. Los bandidos la usan como escondite.',
        clay: 'Una cantera arcillosa junto a un río. El barro es ideal para forjar armaduras.',
        gold: 'Una mina de oro en las profundidades. Solo los más fuertes se atreven a explorarla.'
    };
    document.getElementById('modal-descripcion').textContent = descripciones[resource.resource_type] || 'Un lugar misterioso.';
    
    document.getElementById('modal-cantidad').textContent = `${resource.resource_amount} / ${resource.max_amount}`;
    document.getElementById('modal-coords').textContent = `(${resource.x}, ${resource.y})`;
    
    if (resource.guardians_remaining > 0 && resource.enemies) {
        document.getElementById('modal-guardianes').textContent = `${resource.guardians_remaining} ${resource.enemies.name}`;
    } else {
        document.getElementById('modal-guardianes').textContent = 'Ninguno (despejado)';
    }
    
    const distancia = Math.abs(currentPlayer.map_x - resource.x) + Math.abs(currentPlayer.map_y - resource.y);
    const esMisionViaje = misionActual && misionActual.type === 'viajar' && misionActual.requirement_type === resource.resource_type;
    const tiempoSegundos = esMisionViaje ? 60 : Math.max(30, distancia * 30);
    
    document.getElementById('modal-tiempo').textContent = formatTiempo(tiempoSegundos);
    
    const misionInfo = document.getElementById('modal-info-mision');
    if (esMisionViaje) {
        misionInfo.classList.remove('hidden');
    } else {
        misionInfo.classList.add('hidden');
    }
    
    document.getElementById('modal-explorar').classList.remove('hidden');
}

function cerrarExplorar() {
    document.getElementById('modal-explorar').classList.add('hidden');
    recursoSeleccionado = null;
}

async function viajarDesdeModal() {
    if (!recursoSeleccionado || !currentPlayer) return;
    if (activeTravel) {
        alert('Ya tenés un viaje en curso. Esperá a que termine o cancelalo.');
        return;
    }
    
    const resource = recursoSeleccionado;
    const distancia = Math.abs(currentPlayer.map_x - resource.x) + Math.abs(currentPlayer.map_y - resource.y);
    const esMisionViaje = misionActual && misionActual.type === 'viajar' && misionActual.requirement_type === resource.resource_type;
    const tiempoSegundos = esMisionViaje ? 60 : Math.max(30, distancia * 30);
    
    const ahora = new Date();
    const llegada = new Date(ahora.getTime() + tiempoSegundos * 1000);
    
    const { data, error } = await db
        .from('active_travels')
        .insert([{
            player_id: currentPlayer.id,
            resource_id: resource.id,
            arrival_time: llegada.toISOString(),
            start_time: ahora.toISOString()
        }])
        .select()
        .single();
    
    if (error) {
        console.error('Error al iniciar viaje:', error);
        alert('Error al iniciar viaje.');
        return;
    }
    
    activeTravel = data;
    viajeInicio = ahora.getTime();
    viajeDestino = resource;
    cerrarExplorar();
    mostrarContadorHeader(tiempoSegundos, resource);
}

function mostrarContadorHeader(tiempoSegundos, resource) {
    if (viajeIntervalo) {
        clearInterval(viajeIntervalo);
        viajeIntervalo = null;
    }
    
    document.getElementById('travel-counter').classList.remove('hidden');
    
    const inicio = viajeInicio || Date.now();
    const fin = inicio + tiempoSegundos * 1000;
    
    viajeIntervalo = setInterval(() => {
        const ahora = Date.now();
        const restante = Math.max(0, Math.ceil((fin - ahora) / 1000));
        document.getElementById('travel-counter-time').textContent = formatTiempo(restante);
        
        if (ahora >= fin) {
            clearInterval(viajeIntervalo);
            viajeIntervalo = null;
            document.getElementById('travel-counter').classList.add('hidden');
            completarViaje(resource);
        }
    }, 1000);
}

async function completarViaje(resource) {
    if (!activeTravel) return;
    
    const { data: recursoActual, error } = await db
        .from('map_resources')
        .select('*, enemies(*)')
        .eq('id', resource.id)
        .single();
    
    if (error || !recursoActual) return;
    
    const update = {};
    update.map_x = recursoActual.x;
    update.map_y = recursoActual.y;
    await db.from('players').update(update).eq('id', currentPlayer.id);
    currentPlayer.map_x = recursoActual.x;
    currentPlayer.map_y = recursoActual.y;
    mapCameraX = recursoActual.x;
    mapCameraY = recursoActual.y;
    
    await db.from('active_travels').delete().eq('id', activeTravel.id);
    activeTravel = null;
    viajeInicio = 0;
    viajeDestino = null;
    
    if (viajeIntervalo) {
        clearInterval(viajeIntervalo);
        viajeIntervalo = null;
    }
    document.getElementById('travel-counter').classList.add('hidden');
    document.getElementById('travel-counter-time').textContent = '0s';
    
    await actualizarProgresoMision('viajar', recursoActual.resource_type);
    
    recursoLlegada = recursoActual;
    mostrarModalLlegada(recursoActual);
    
    renderizarMapa();
    actualizarUI();
}

function mostrarModalLlegada(resource) {
    document.getElementById('llegada-titulo').textContent = `🏁 Llegaste a ${resource.name}`;
    document.getElementById('llegada-destino').textContent = `Estás en (${resource.x}, ${resource.y}). ` + 
        (resource.guardians_remaining > 0 
            ? `Hay ${resource.guardians_remaining} ${resource.enemies.name} custodiando este recurso.` 
            : `El área está despejada. Podés iniciar el farmeo.`);
    document.getElementById('llegada-guardianes').textContent = resource.guardians_remaining;
    document.getElementById('llegada-recurso').textContent = `${resource.resource_amount} / ${resource.max_amount}`;
    document.getElementById('llegada-coords').textContent = `(${resource.x}, ${resource.y})`;
    
    document.getElementById('llegada-combate-result').classList.add('hidden');
    
    const btnPelear = document.getElementById('btn-pelear');
    const btnFarmear = document.getElementById('btn-farmear');
    
    if (resource.guardians_remaining > 0) {
        btnPelear.disabled = false;
        btnPelear.textContent = `⚔️ Atacar ${resource.guardians_remaining} guardianes`;
        btnFarmear.disabled = true;
    } else {
        btnPelear.disabled = true;
        btnFarmear.disabled = false;
        btnFarmear.textContent = '🌾 Iniciar farmeo (5 min)';
    }
    
    document.getElementById('modal-llegada').classList.remove('hidden');
}

async function pelearGuardian() {
    if (!recursoLlegada || recursoLlegada.guardians_remaining <= 0) return;
    
    const enemy = enemies.find(e => e.id === recursoLlegada.guardian_enemy_id);
    if (!enemy) return;
    
    const playerStats = statsTotales(currentPlayer);
    const numGuardianes = recursoLlegada.guardians_remaining;
    
    const enemyStats = calcularStatsDerivados(enemy);
    const totalEnemyHp = enemyStats.maxHp * numGuardianes;
    const totalEnemyDamage = enemyStats.damage * numGuardianes;
    
    const playerSnapshot = {
        name: currentPlayer.username,
        derived: playerStats,
        currentHp: currentPlayer.current_health || playerStats.maxHp
    };
    const enemySnapshot = {
        name: `${numGuardianes} ${enemy.name}`,
        derived: { ...enemyStats, maxHp: totalEnemyHp, damage: totalEnemyDamage }
    };
    
    const resultado = simularCombate(playerSnapshot, enemySnapshot, enemy.max_rounds || 15);
    
    const resultDiv = document.getElementById('llegada-combate-result');
    const resultTitle = document.getElementById('llegada-combate-titulo');
    const resultText = document.getElementById('llegada-combate-texto');
    
    if (resultado.winner === 'player') {
        const dañoTotalRecibido = totalEnemyHp - resultado.enemyHp;
        const guardianesMuertos = Math.min(numGuardianes, Math.floor(dañoTotalRecibido / enemyStats.maxHp));
        const guardianesRestantes = numGuardianes - guardianesMuertos;
        
        recursoLlegada.guardians_remaining = guardianesRestantes;
        
        await db
            .from('map_resources')
            .update({ guardians_remaining: guardianesRestantes })
            .eq('id', recursoLlegada.id);
        
        currentPlayer.gold += enemy.gold_reward * guardianesMuertos;
        currentPlayer.experience += enemy.xp_reward * guardianesMuertos;
        currentPlayer.current_health = Math.max(1, resultado.playerHp);
        
        await db.from('players').update({
            gold: currentPlayer.gold,
            experience: currentPlayer.experience,
            current_health: currentPlayer.current_health
        }).eq('id', currentPlayer.id);
        
        resultDiv.className = 'victoria';
        resultTitle.textContent = '🏆 Victoria';
        resultText.textContent = `Derrotaste a ${guardianesMuertos} ${enemy.name}. Quedan ${guardianesRestantes} guardianes. Ganaste ${enemy.gold_reward * guardianesMuertos} oro y ${enemy.xp_reward * guardianesMuertos} XP.`;
        
        await iniciarCooldownRegreso();
    } else if (resultado.winner === 'enemy') {
        currentPlayer.current_health = Math.floor(playerStats.maxHp * 0.3);
        await db.from('players').update({ current_health: currentPlayer.current_health }).eq('id', currentPlayer.id);
        
        resultDiv.className = 'derrota';
        resultTitle.textContent = '💀 Derrota';
        resultText.textContent = `Los ${numGuardianes} ${enemy.name} te vencieron. Todos los guardianes siguen en pie. Recuperaste algo de vida, volvé a intentar.`;
        
        await iniciarCooldownRegreso();
    } else {
        resultDiv.className = '';
        resultTitle.textContent = '⚖️ Empate';
        resultText.textContent = 'Ninguno cedió terreno. Los guardianes siguen en pie.';
        
        await iniciarCooldownRegreso();
    }
    
    resultDiv.classList.remove('hidden');
    
    const btnPelear = document.getElementById('btn-pelear');
    const btnFarmear = document.getElementById('btn-farmear');
    document.getElementById('llegada-guardianes').textContent = recursoLlegada.guardians_remaining;
    
    if (recursoLlegada.guardians_remaining > 0) {
        btnPelear.disabled = true;
        btnPelear.textContent = '⏳ Esperando regreso...';
        btnFarmear.disabled = true;
    } else {
        btnPelear.disabled = true;
        btnFarmear.disabled = false;
        btnFarmear.textContent = '🌾 Iniciar farmeo (5 min)';
        document.getElementById('llegada-destino').textContent = `El área está despejada. Podés iniciar el farmeo.`;
    }
    
    actualizarUI();
}

async function iniciarCooldownRegreso() {
    const distancia = Math.abs(currentPlayer.map_x - recursoLlegada.x) + Math.abs(currentPlayer.map_y - recursoLlegada.y);
    const tiempoRegreso = Math.max(30, distancia * 30);
    
    if (viajeIntervalo) {
        clearInterval(viajeIntervalo);
        viajeIntervalo = null;
    }
    
    document.getElementById('travel-counter').classList.remove('hidden');
    
    const inicio = Date.now();
    const fin = inicio + tiempoRegreso * 1000;
    
    viajeIntervalo = setInterval(() => {
        const ahora = Date.now();
        const restante = Math.max(0, Math.ceil((fin - ahora) / 1000));
        document.getElementById('travel-counter-time').textContent = `Regreso: ${formatTiempo(restante)}`;
        
        if (ahora >= fin) {
            clearInterval(viajeIntervalo);
            viajeIntervalo = null;
            document.getElementById('travel-counter').classList.add('hidden');
            alert('Regresaste. Podés atacar el spot nuevamente.');
        }
    }, 1000);
}

async function farmearRecurso() {
    if (!recursoLlegada || recursoLlegada.guardians_remaining > 0) return;
    
    const cantidad = Math.min(recursoLlegada.resource_amount, 100);
    if (cantidad <= 0) {
        alert('Este recurso está agotado. Vuelve más tarde.');
        return;
    }
    
    const tiempoFarmeo = 300;
    const recursosPorNivel = 50 + (currentPlayer.level * 10);
    const recursosTotales = Math.min(cantidad, recursosPorNivel);
    
    if (viajeIntervalo) {
        clearInterval(viajeIntervalo);
        viajeIntervalo = null;
    }
    
    document.getElementById('travel-counter').classList.remove('hidden');
    
    const inicio = Date.now();
    const fin = inicio + tiempoFarmeo * 1000;
    
    viajeIntervalo = setInterval(() => {
        const ahora = Date.now();
        const restante = Math.max(0, Math.ceil((fin - ahora) / 1000));
        document.getElementById('travel-counter-time').textContent = `Farmeando: ${formatTiempo(restante)}`;
        
        if (ahora >= fin) {
            clearInterval(viajeIntervalo);
            viajeIntervalo = null;
            document.getElementById('travel-counter').classList.add('hidden');
            completarFarmeo(recursosTotales);
        }
    }, 1000);
    
    const resultDiv = document.getElementById('llegada-combate-result');
    resultDiv.className = '';
    resultDiv.classList.remove('hidden');
    document.getElementById('llegada-combate-titulo').textContent = '🌾 Farmeando...';
    document.getElementById('llegada-combate-texto').textContent = `Tu personaje está recolectando recursos. Volverá en 5 minutos con ${recursosTotales} de ${recursoLlegada.resource_type}.`;
    
    const btnPelear = document.getElementById('btn-pelear');
    const btnFarmear = document.getElementById('btn-farmear');
    btnPelear.disabled = true;
    btnFarmear.disabled = true;
    btnFarmear.textContent = '⏳ Farmeando...';
}

async function completarFarmeo(cantidad) {
    await db
        .from('map_resources')
        .update({ 
            resource_amount: recursoLlegada.resource_amount - cantidad,
            last_harvested: new Date().toISOString()
        })
        .eq('id', recursoLlegada.id);
    
    const update = {};
    update[`resources_${recursoLlegada.resource_type}`] = (currentPlayer[`resources_${recursoLlegada.resource_type}`] || 0) + cantidad;
    await db.from('players').update(update).eq('id', currentPlayer.id);
    currentPlayer[`resources_${recursoLlegada.resource_type}`] = (currentPlayer[`resources_${recursoLlegada.resource_type}`] || 0) + cantidad;
    
    recursoLlegada.resource_amount -= cantidad;
    document.getElementById('llegada-recurso').textContent = `${recursoLlegada.resource_amount} / ${recursoLlegada.max_amount}`;
    
    const resultDiv = document.getElementById('llegada-combate-result');
    resultDiv.className = 'victoria';
    resultDiv.classList.remove('hidden');
    document.getElementById('llegada-combate-titulo').textContent = '🪵 Farmeo completado';
    document.getElementById('llegada-combate-texto').textContent = `Obtuviste ${cantidad} de ${recursoLlegada.resource_type}. Quedan ${recursoLlegada.resource_amount} disponibles.`;
    
    const btnFarmear = document.getElementById('btn-farmear');
    btnFarmear.disabled = false;
    btnFarmear.textContent = '🌾 Iniciar farmeo (5 min)';
    
    actualizarUI();
    actualizarRecursosUI();
}

function cerrarLlegada() {
    document.getElementById('modal-llegada').classList.add('hidden');
    recursoLlegada = null;
}

async function cancelarViaje() {
    if (!activeTravel) return;
    
    const ahora = Date.now();
    const tiempoTranscurrido = Math.floor((ahora - viajeInicio) / 1000);
    const tiempoRegreso = Math.max(30, tiempoTranscurrido);
    
    if (viajeIntervalo) {
        clearInterval(viajeIntervalo);
        viajeIntervalo = null;
    }
    
    await db.from('active_travels').delete().eq('id', activeTravel.id);
    activeTravel = null;
    viajeInicio = 0;
    viajeDestino = null;
    
    document.getElementById('travel-counter').classList.add('hidden');
    
    alert(`Viaje cancelado. Regresando en ${formatTiempo(tiempoRegreso)}...`);
    
    document.getElementById('travel-counter').classList.remove('hidden');
    
    const inicio = Date.now();
    const fin = inicio + tiempoRegreso * 1000;
    
    viajeIntervalo = setInterval(() => {
        const ahora = Date.now();
        const restante = Math.max(0, Math.ceil((fin - ahora) / 1000));
        document.getElementById('travel-counter-time').textContent = `Regreso: ${formatTiempo(restante)}`;
        
        if (ahora >= fin) {
            clearInterval(viajeIntervalo);
            viajeIntervalo = null;
            document.getElementById('travel-counter').classList.add('hidden');
            alert('Regresaste a tu posición original.');
        }
    }, 1000);
}

function formatTiempo(segundos) {
    const minutos = Math.floor(segundos / 60);
    const segs = segundos % 60;
    if (minutos > 0) return `${minutos}m ${segs}s`;
    return `${segs}s`;
}

function volverAlJuego() {
    mostrarSeccion('principal');
    actualizarUI();
    renderizarTienda();
    renderizarInventario();
}

// ===== MISIONES =====
async function renderizarMisiones() {
    if (!currentPlayer || quests.length === 0) return;
    
    const { data, error } = await db
        .from('player_quests')
        .select('*')
        .eq('player_id', currentPlayer.id);
    
    if (!error && data) {
        playerQuests = data;
    }
    
    misionActual = null;
    for (let quest of quests) {
        const progreso = playerQuests.find(pq => pq.quest_id === quest.id);
        if (!progreso || !progreso.completed) {
            misionActual = quest;
            break;
        }
    }
    
    if (misionActual) {
        const progreso = playerQuests.find(pq => pq.quest_id === misionActual.id);
        const progresoActual = progreso ? progreso.progress : 0;
        
        document.getElementById('mision-titulo').textContent = misionActual.title;
        document.getElementById('mision-descripcion').textContent = misionActual.description;
        document.getElementById('mision-progreso-texto').textContent = `${progresoActual}/${misionActual.requirement_value}`;
        
        const porcentaje = (progresoActual / misionActual.requirement_value) * 100;
        document.getElementById('barra-progreso-fill').style.width = `${porcentaje}%`;
        
        let recompensas = [];
        if (misionActual.reward_gold > 0) recompensas.push(`🪙 ${misionActual.reward_gold} oro`);
        if (misionActual.reward_xp > 0) recompensas.push(`⭐ ${misionActual.reward_xp} XP`);
        if (misionActual.reward_items) recompensas.push(`🎁 ${misionActual.reward_items}`);
        document.getElementById('mision-recompensas-texto').textContent = recompensas.join(' | ');
        
        const btn = document.getElementById('btn-accion-mision');
        if (misionActual.type === 'dialogo') {
            btn.textContent = 'Hablar con el Anciano';
            btn.disabled = false;
        } else if (progresoActual >= misionActual.requirement_value) {
            btn.textContent = 'Completar misión';
            btn.disabled = false;
        } else {
            btn.textContent = `Progreso: ${progresoActual}/${misionActual.requirement_value}`;
            btn.disabled = true;
        }
    } else {
        document.getElementById('mision-titulo').textContent = '¡Capítulo 1 completado!';
        document.getElementById('mision-descripcion').textContent = 'Has derrotado al Bandido del camino. El Capítulo 2 estará disponible próximamente.';
        document.getElementById('mision-progreso-texto').textContent = '5/5';
        document.getElementById('barra-progreso-fill').style.width = '100%';
        document.getElementById('mision-recompensas-texto').textContent = '🏆 Capítulo completado';
        document.getElementById('btn-accion-mision').disabled = true;
        document.getElementById('btn-accion-mision').textContent = 'Completado';
    }
    
    const lista = document.getElementById('lista-misiones');
    lista.innerHTML = '';
    quests.forEach(quest => {
        const progreso = playerQuests.find(pq => pq.quest_id === quest.id);
        const completada = progreso && progreso.completed;
        const progresoActual = progreso ? progreso.progress : 0;
        
        const div = document.createElement('div');
        div.className = `mision-item ${completada ? 'completada' : ''}`;
        div.innerHTML = `
            <div class="mision-item-info">
                <h4>${quest.title}</h4>
                <p>${progresoActual}/${quest.requirement_value}</p>
            </div>
            <div class="mision-item-estado ${completada ? 'completada' : ''}">
                ${completada ? '✅ Completada' : '⏳ En progreso'}
            </div>
        `;
        lista.appendChild(div);
    });
}

async function accionMision() {
    if (!misionActual) return;
    
    const msgEl = document.getElementById('mision-msg');
    
    if (misionActual.type === 'dialogo') {
        await completarMision(misionActual);
        msgEl.textContent = '¡El anciano te dio información valiosa! Misión completada.';
        msgEl.className = 'msg success';
    } else {
        const progreso = playerQuests.find(pq => pq.quest_id === misionActual.id);
        const progresoActual = progreso ? progreso.progress : 0;
        
        if (progresoActual >= misionActual.requirement_value) {
            await completarMision(misionActual);
            msgEl.textContent = '¡Misión completada! Recompensas recibidas.';
            msgEl.className = 'msg success';
        } else {
            msgEl.textContent = `Aún no completaste el objetivo. Progreso: ${progresoActual}/${misionActual.requirement_value}`;
            msgEl.className = 'msg error';
        }
    }
    
    setTimeout(() => {
        renderizarMisiones();
        actualizarUI();
    }, 1500);
}

async function completarMision(quest) {
    const progreso = playerQuests.find(pq => pq.quest_id === quest.id);
    
    if (progreso) {
        await db
            .from('player_quests')
            .update({ completed: true, completed_at: new Date().toISOString() })
            .eq('id', progreso.id);
    } else {
        await db
            .from('player_quests')
            .insert([{
                player_id: currentPlayer.id,
                quest_id: quest.id,
                progress: quest.requirement_value,
                completed: true,
                completed_at: new Date().toISOString()
            }]);
    }
    
    if (quest.reward_gold > 0) {
        currentPlayer.gold += quest.reward_gold;
    }
    if (quest.reward_xp > 0) {
        currentPlayer.experience += quest.reward_xp;
    }
    
    const xpNecesario = currentPlayer.level * 100;
    if (currentPlayer.experience >= xpNecesario) {
        currentPlayer.level += 1;
        currentPlayer.experience -= xpNecesario;
        currentPlayer.strength = (currentPlayer.strength || 5) + 1;
        currentPlayer.skill = (currentPlayer.skill || 5) + 1;
        currentPlayer.agility = (currentPlayer.agility || 5) + 1;
        currentPlayer.constitution = (currentPlayer.constitution || 5) + 1;
    }
    
    if (quest.reward_items) {
        const item = shopItems.find(i => i.name === quest.reward_items);
        if (item) {
            await db.from('inventory').insert([{ player_id: currentPlayer.id, item_id: item.id }]);
        }
    }
    
    await db
        .from('players')
        .update({
            gold: currentPlayer.gold,
            experience: currentPlayer.experience,
            level: currentPlayer.level,
            strength: currentPlayer.strength,
            skill: currentPlayer.skill,
            agility: currentPlayer.agility,
            constitution: currentPlayer.constitution
        })
        .eq('id', currentPlayer.id);
    
    await cargarInventario();
}

async function actualizarProgresoMision(tipo, valor) {
    const { data: questData } = await db
        .from('quests')
        .select('*')
        .eq('chapter', 1)
        .order('id');
    if (questData) quests = questData;
    
    const { data: progresoData } = await db
        .from('player_quests')
        .select('*')
        .eq('player_id', currentPlayer.id);
    if (progresoData) playerQuests = progresoData;
    
    let misionActiva = null;
    for (let quest of quests) {
        const progreso = playerQuests.find(pq => pq.quest_id === quest.id);
        if (!progreso || !progreso.completed) {
            if (quest.type === tipo) {
                misionActiva = quest;
                break;
            }
        }
    }
    
    if (!misionActiva) return;
    
    misionActual = misionActiva;
    
    const progreso = playerQuests.find(pq => pq.quest_id === misionActiva.id);
    const progresoActual = progreso ? progreso.progress : 0;
    
    if (progresoActual >= misionActiva.requirement_value) return;
    
    const nuevoProgreso = progresoActual + 1;
    
    if (progreso) {
        await db
            .from('player_quests')
            .update({ progress: nuevoProgreso })
            .eq('id', progreso.id);
    } else {
        await db
            .from('player_quests')
            .insert([{
                player_id: currentPlayer.id,
                quest_id: misionActiva.id,
                progress: nuevoProgreso,
                completed: false
            }]);
    }
}
async function cargarOtrosJugadores() {
    const { data, error } = await db
        .from('players')
        .select('username, level, map_x, map_y')
        .neq('id', currentPlayer.id);
    
    if (!error && data) {
        otrosJugadores = data;
    }
}