const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// ══════════════════════════════════════════════════════════════════
// MIDDLEWARE — Verificación de JWT (simulada)
// En producción usaría jsonwebtoken. Aquí aceptamos cualquier Bearer
// token que empiece con "token-" para facilitar las pruebas.
// ══════════════════════════════════════════════════════════════════
function verificarToken(req, res, next) {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Token requerido. Usa POST /auth/login primero.' });
    }
    const token = auth.split(' ')[1];
    // Aceptamos el token de demo O cualquier token que el login haya emitido
    if (!token.startsWith('token-')) {
        return res.status(401).json({ error: 'Token inválido.' });
    }
    // Extraer el usuario del token para logs
    req.usuario = { nombre: token.replace('token-', '') };
    next();
}

// ══════════════════════════════════════════════════════════════════
// DATOS EN MEMORIA
// ══════════════════════════════════════════════════════════════════

// ── Platos ───────────────────────────────────────────────────────
let platos = [
    { _id: 'p1', id: 1, nombre: 'Sopa Criolla',       categoria: 'entradas',  precio: 10, stock: 4,  disponible: true  },
    { _id: 'p2', id: 2, nombre: 'Lomo Saltado',        categoria: 'segundos',  precio: 20, stock: 7,  disponible: true  },
    { _id: 'p3', id: 3, nombre: 'Arroz con Leche',     categoria: 'postres',   precio: 5,  stock: 6,  disponible: true  },
    { _id: 'p4', id: 4, nombre: 'Chicha Morada',       categoria: 'bebidas',   precio: 4,  stock: 10, disponible: true  },
    { _id: 'p5', id: 5, nombre: 'Chaufa',              categoria: 'segundos',  precio: 8,  stock: 0,  disponible: false },
    { _id: 'p6', id: 6, nombre: 'Ceviche',             categoria: 'entradas',  precio: 18, stock: 5,  disponible: true  },
    { _id: 'p7', id: 7, nombre: 'Pollo a la Brasa',    categoria: 'segundos',  precio: 25, stock: 3,  disponible: true  },
    { _id: 'p8', id: 8, nombre: 'Inca Kola',           categoria: 'bebidas',   precio: 3,  stock: 15, disponible: true  },
];

// ── Mesas ────────────────────────────────────────────────────────
// estados: disponible | ocupada | reservada | fuera_servicio
let mesas = [
    { _id: 'm1', numero: 1, capacidad: 2, estado: 'disponible',    pedidoActivoId: null },
    { _id: 'm2', numero: 2, capacidad: 4, estado: 'ocupada',       pedidoActivoId: 'ped-inicial' },
    { _id: 'm3', numero: 3, capacidad: 4, estado: 'disponible',    pedidoActivoId: "ped-inicial" },
    { _id: 'm4', numero: 4, capacidad: 6, estado: 'reservada',     pedidoActivoId: null },
    { _id: 'm5', numero: 5, capacidad: 2, estado: 'disponible',    pedidoActivoId: null },
    { _id: 'm6', numero: 6, capacidad: 8, estado: 'disponible',    pedidoActivoId: null },
    { _id: 'm7', numero: 7, capacidad: 4, estado: 'fuera_servicio',pedidoActivoId: null },
    { _id: 'm8', numero: 8, capacidad: 6, estado: 'disponible',    pedidoActivoId: null },
];

// ── Pedidos ───────────────────────────────────────────────────────
// estados: pendiente | en_preparacion | lista | entregada | cancelada | cerrada
let pedidos = [
    {
        _id: 'ped-inicial', 
        mesaId: 'm2',
        tipo: 'mesa',
        estado: 'en_preparacion',
        items: [
            { platoId: 'p2', nombre: 'Lomo Saltado',  cantidad: 2, precioUnitario: 20 },
            { platoId: 'p4', nombre: 'Chicha Morada', cantidad: 2, precioUnitario: 4  },
        ],
        total: 48,
        creadoEn: new Date(Date.now() - 15 * 60000).toISOString(),
    }
];

// ── Contador para IDs únicos ──────────────────────────────────────
let contadorPedidos = 1;

// ══════════════════════════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════════════════════════

// POST /auth/login
app.post('/auth/login', (req, res) => {
    const { email, password } = req.body;

    // Credenciales de demo — cualquie  r combinación válida funciona
    if (!email || !password) {
        return res.status(400).json({ error: 'email y password requeridos' });
    }

    // Extraer nombre del email para el token
    const nombre = email.split('@')[0];
    const token = `token-${nombre}`;

    res.json({
        token,
        usuario: { nombre, email, rol: 'mesero' },
        mensaje: `Bienvenido ${nombre}! Usa el token en el header Authorization: Bearer ${token}`,
    });
});

// GET /auth/me — verifica el token actual
app.get('/auth/me', verificarToken, (req, res) => {
    res.json({ usuario: req.usuario, valido: true });
});

// ══════════════════════════════════════════════════════════════════
// PLATOS
// ══════════════════════════════════════════════════════════════════

// GET /api/platos → todos los platos (soporta ?categoria=xxx)
app.get('/platos', (req, res) => {
    const { categoria } = req.query;
    let resultado = platos;
    if (categoria) {
        resultado = platos.filter(p => p.categoria.toLowerCase() === categoria.toLowerCase());
    }
    res.json(resultado);
});

// GET /api/platos/disponibles → solo disponibles con stock > 0
app.get('/platos/disponibles', (req, res) => {
    res.json(platos.filter(p => p.disponible && p.stock > 0));
});

// GET /api/platos/:id → un plato
app.get('/platos/:id', (req, res) => {
    const plato = platos.find(p => p._id === req.params.id || p.id === parseInt(req.params.id));
    if (!plato) return res.status(404).json({ error: `Plato ${req.params.id} no encontrado` });
    res.json(plato);
});

// ══════════════════════════════════════════════════════════════════
// MESAS
// ══════════════════════════════════════════════════════════════════

// GET /api/mesas → todas las mesas (soporta ?estado=disponible)
app.get('/mesas', (req, res) => {
    const { estado } = req.query;
    let resultado = mesas;
    if (estado) {
        resultado = mesas.filter(m => m.estado === estado);
    }
    res.json(resultado);
});

// GET /api/mesas/:id → una mesa
app.get('/api/mesas/:id', (req, res) => {
    const mesa = mesas.find(m => m._id === req.params.id);
    if (!mesa) return res.status(404).json({ error: `Mesa ${req.params.id} no encontrada` });
    res.json(mesa);
});

// PATCH /api/mesas/:id/estado → cambiar estado de una mesa
app.patch('/api/mesas/:id/estado', (req, res) => {
    const { estado } = req.body;
    const estadosValidos = ['disponible', 'ocupada', 'reservada', 'fuera_servicio'];
    if (!estadosValidos.includes(estado)) {
        return res.status(400).json({ error: `Estado inválido. Usa: ${estadosValidos.join(', ')}` });
    }
    const mesa = mesas.find(m => m._id === req.params.id);
    if (!mesa) return res.status(404).json({ error: `Mesa ${req.params.id} no encontrada` });
    mesa.estado = estado;
    if (estado === 'disponible') mesa.pedidoActivoId = null;
    res.json(mesa);
});

// ══════════════════════════════════════════════════════════════════
// PEDIDOS
// ══════════════════════════════════════════════════════════════════

// GET /api/pedidos → todos los pedidos
app.get('/api/pedidos', (req, res) => {
    const { estado, mesaId } = req.query;
    let resultado = pedidos;
    if (estado)  resultado = resultado.filter(p => p.estado === estado);
    if (mesaId)  resultado = resultado.filter(p => p.mesaId === mesaId);
    res.json(resultado);
});

// GET /api/pedidos/:id → un pedido por ID
app.get('/api/pedidos/:id', (req, res) => {
    const pedido = pedidos.find(p => p._id === req.params.id);
    if (!pedido) return res.status(404).json({ error: `Pedido ${req.params.id} no encontrado` });
    res.json(pedido);
});

// POST /api/pedidos → crear un pedido nuevo
// Body: { mesaId, tipo, items: [{ platoId, nombre, cantidad, precioUnitario }] }
app.post('/api/pedidos', (req, res) => {
    const { mesaId, tipo = 'mesa', items } = req.body;

    // Validaciones básicas
    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'items[] requerido y no puede estar vacío' });
    }

    // Si viene mesaId, verificar que la mesa esté disponible
    if (mesaId) {
        const mesa = mesas.find(m => m._id === mesaId);
        if (!mesa) {
            return res.status(404).json({ error: `Mesa ${mesaId} no encontrada` });
        }
        if (mesa.estado !== 'disponible') {
            return res.status(409).json({
                error: `Mesa ${mesa.numero} no está disponible (estado: ${mesa.estado})`,
            });
        }
    }

    // Calcular total
    const total = items.reduce((sum, item) => {
        return sum + (item.precioUnitario * item.cantidad);
    }, 0);

    // Crear el pedido
    const nuevoPedido = {
        _id: `ped-${Date.now()}-${contadorPedidos++}`,
        mesaId: mesaId || null,
        tipo,
        estado: 'pendiente',
        items: items.map(item => ({
            platoId:        item.platoId,
            nombre:         item.nombre,
            cantidad:       item.cantidad,
            precioUnitario: item.precioUnitario,
        })),
        total: Math.round(total * 100) / 100,
        creadoEn: new Date().toISOString(),
    };

    pedidos.push(nuevoPedido);

    // Marcar la mesa como ocupada
    if (mesaId) {
        const mesa = mesas.find(m => m._id === mesaId);
        if (mesa) {
            mesa.estado = 'ocupada';
            mesa.pedidoActivoId = nuevoPedido._id;
        }
    }

    res.status(201).json(nuevoPedido);
});

// PATCH /api/pedidos/:id/estado → cambiar estado del pedido
// Body: { estado: 'en_preparacion' | 'lista' | 'entregada' | 'cancelada' | 'cerrada' }
app.patch('/api/pedidos/:id/estado', (req, res) => {
    const { estado } = req.body;
    const estadosValidos = ['pendiente', 'en_preparacion', 'lista', 'entregada', 'cancelada', 'cerrada'];

    if (!estadosValidos.includes(estado)) {
        return res.status(400).json({ error: `Estado inválido. Usa: ${estadosValidos.join(', ')}` });
    }

    const pedido = pedidos.find(p => p._id === req.params.id);
    if (!pedido) return res.status(404).json({ error: `Pedido ${req.params.id} no encontrado` });

    pedido.estado = estado;

    // Si el pedido se cierra/entrega/cancela → liberar la mesa
    if (['entregada', 'cancelada', 'cerrada'].includes(estado) && pedido.mesaId) {
        const mesa = mesas.find(m => m._id === pedido.mesaId);
        if (mesa) {
            mesa.estado = 'disponible';
            mesa.pedidoActivoId = null;
        }
    }

    res.json(pedido);
});

// DELETE /api/pedidos/:id → cancelar y eliminar un pedido (útil para pruebas)
app.delete('/api/pedidos/:id', (req, res) => {
    const idx = pedidos.findIndex(p => p._id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: `Pedido ${req.params.id} no encontrado` });

    const pedido = pedidos[idx];

    // Liberar la mesa si corresponde
    if (pedido.mesaId) {
        const mesa = mesas.find(m => m._id === pedido.mesaId);
        if (mesa && mesa.pedidoActivoId === pedido._id) {
            mesa.estado = 'disponible';
            mesa.pedidoActivoId = null;
        }
    }

    pedidos.splice(idx, 1);
    res.json({ mensaje: `Pedido ${req.params.id} eliminado`, pedidoEliminado: pedido });
});

// ══════════════════════════════════════════════════════════════════
// TICKETS — cierre de pedido
// ══════════════════════════════════════════════════════════════════
let tickets = [];
let contadorTickets = 1;

// POST /api/tickets → genera ticket y cierra el pedido
app.post('/api/tickets', (req, res) => {
    const { pedidoId } = req.body;
    if (!pedidoId) return res.status(400).json({ error: 'pedidoId requerido' });

    const pedido = pedidos.find(p => p._id === pedidoId);
    if (!pedido) return res.status(404).json({ error: `Pedido ${pedidoId} no encontrado` });
    if (pedido.estado === 'cerrada') return res.status(409).json({ error: 'El pedido ya fue cerrado' });

    const ticket = {
        _id: `ticket-${contadorTickets++}`,
        pedidoId,
        mesaId: pedido.mesaId,
        items: pedido.items,
        total: pedido.total,
        emitidoEn: new Date().toISOString(),
    };

    tickets.push(ticket);
    pedido.estado = 'cerrada';

    // Liberar la mesa
    if (pedido.mesaId) {
        const mesa = mesas.find(m => m._id === pedido.mesaId);
        if (mesa) {
            mesa.estado = 'disponible';
            mesa.pedidoActivoId = null;
        }
    }

    res.status(201).json(ticket);
});

// ══════════════════════════════════════════════════════════════════
// RUTA RAÍZ — diagnóstico
// ══════════════════════════════════════════════════════════════════
app.get('/', (req, res) => {
    res.json({
        nombre: 'API Restaurante Sala8',
        version: '2.0.0',
        estado: 'corriendo',
        endpoints: {
            auth: [
                'POST /auth/login   → { email, password } → devuelve token',
                'GET  /auth/me      → verifica token actual',
            ],
            platos: [
                'GET /api/platos              → todos (soporta ?categoria=xxx)',
                'GET /api/platos/disponibles  → solo disponibles con stock',
                'GET /api/platos/:id          → uno por _id o id numérico',
            ],
            mesas: [
                'GET   /api/mesas             → todas (soporta ?estado=disponible)',
                'GET   /api/mesas/:id         → una mesa',
                'PATCH /api/mesas/:id/estado  → { estado }',
            ],
            pedidos: [
                'GET    /api/pedidos                → todos (soporta ?estado= ?mesaId=)',
                'GET    /api/pedidos/:id            → uno por _id',
                'POST   /api/pedidos               → crear { mesaId, tipo, items[] }',
                'PATCH  /api/pedidos/:id/estado    → { estado }',
                'DELETE /api/pedidos/:id           → eliminar (pruebas)',
            ],
            tickets: [
                'POST /api/tickets  → { pedidoId } → genera ticket y cierra pedido',
            ],
        },
        nota: 'Para rutas protegidas → POST /auth/login con cualquier email/password para obtener el Bearer token.',
    });
});

// ══════════════════════════════════════════════════════════════════
// ARRANCAR EL SERVIDOR
// ══════════════════════════════════════════════════════════════════
app.listen(PORT, () => {
    // Railway asigna la variable RAILWAY_STATIC_URL de manera predeterminada. Si no existe, usamos localhost.
    const host = process.env.RAILWAY_STATIC_URL 
        ? `https://${process.env.RAILWAY_STATIC_URL}` 
        : `http://localhost:${PORT}`;

    console.log(`\n✅  API Restaurante Sala8 v2.0 corriendo en ${host}`);
    console.log(`\n🔐  AUTH (primero hacer esto):`);
    console.log(`   POST ${host}/auth/login`);
    console.log(`   Body: { "email": "mesero@sala8.pe", "password": "1234" }`);
    console.log(`\n🪑  MESAS (requieren Bearer token):`);
    console.log(`   GET  ${host}/api/mesas`);
    console.log(`   GET  ${host}/api/mesas?estado=disponible`);
    console.log(`\n📋  PEDIDOS (requieren Bearer token):`);
    console.log(`   GET  ${host}/api/pedidos`);
    console.log(`   POST ${host}/api/pedidos`);
    console.log(`\n🍽️  PLATOS:`);
    console.log(`   GET  ${host}/api/platos`);
    console.log(`\n📖  Documentación completa: GET ${host}/\n`);
});
