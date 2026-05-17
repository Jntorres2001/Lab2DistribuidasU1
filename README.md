# 🔌 WebSocket Lab — Sistemas Distribuidos

Aplicación distribuida con comunicación WebSocket en tiempo real.  
Implementa los **9 retos** completos del laboratorio.

---

## 🚀 Instalación y ejecución

```bash
# 1. Instalar dependencias (solo la primera vez)
npm install

# 2. Iniciar el servidor
npm start
# o: node server.js

# 3. Abrir en el navegador
# http://localhost:3000
```

---

## ✅ Retos implementados

| # | Reto | Descripción |
|---|------|-------------|
| 1 | Envío de imágenes | Selección y transmisión de imágenes en base64 por WebSocket |
| 2 | Envío de archivos | Transferencia de archivos pequeños con descarga desde el cliente receptor |
| 3 | Usuarios conectados | Lista en tiempo real de clientes conectados (sidebar izquierdo) |
| 4 | Notificación de conexión | Mensajes de sistema cuando un usuario entra o sale |
| 5 | Historial temporal | Últimos 100 mensajes; enviados al unirse a una sala |
| 6 | Salas o canales | general, tecnología, random + creación de salas personalizadas |
| 7 | Indicador de escritura | "X está escribiendo..." con animación de puntos rebotantes |
| 8 | Reconexión automática | Backoff exponencial: 1s, 2s, 4s, 8s... hasta 30s |
| 9 | Pizarra colaborativa | Canvas HTML5 compartido en tiempo real entre todos los clientes |

---

## 📁 Estructura del proyecto

```
websocket-app/
├── server.js          ← Servidor Node.js + WebSocket (ws)
├── package.json       ← Dependencias
├── README.md
└── public/
    └── index.html     ← Cliente completo (HTML + CSS + JS)
```

---

## 🧪 Prueba multi-usuario

1. Abre `http://localhost:3000` en **dos pestañas o navegadores distintos**
2. Envía mensajes desde una y verifica que se reciben en la otra
3. Prueba las salas, la pizarra colaborativa y el envío de archivos
4. Desconecta internet temporalmente para ver la reconexión automática

---

## 🌐 Endpoints

| Endpoint | Descripción |
|----------|-------------|
| `http://localhost:3000` | Interfaz de usuario |
| `ws://localhost:3000` | Conexión WebSocket |
| `http://localhost:3000/api/status` | Estado del servidor (JSON) |

---

## ⚙️ Tecnologías

- **Backend**: Node.js, Express, `ws` (WebSocket)
- **Frontend**: HTML5, CSS3, JavaScript vanilla
- **Protocolo**: WebSocket (RFC 6455)
- **Persistencia**: En memoria (historial, salas, usuarios)
