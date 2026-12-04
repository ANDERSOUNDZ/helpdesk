# API Gateway (HelpDesk)

> **Desarrollador Responsable:** **Dylan Miguel Vargas Onofa**
> **Puerto:** `8000` · **Rama asignada:** `feat/gateway`

Puerta de entrada única al backend (Spring Cloud Gateway). El frontend habla solo con el `8000`; el gateway busca
cada servicio **por su nombre en Eureka**, así que no hay puertos de servicios escritos en las rutas.

```
Frontend (4200) -> Gateway (8000) -> consulta Eureka (8081) -> servicio
```

## Rutas

| Ruta en el gateway | Servicio |
|---|---|
| `/api/tickets/**`, `/api/categorias/**` | `servicio-tickets` |
| `/api/auth/**`, `/api/usuarios/**` | `servicio-identidad` |
| `/api/comentarios/**`, `/api/notificaciones/**` | `servicio-comunicacion` |
| `/api/estadisticas/**`, `/api/resumen` | `servicio-estadisticas` |

El gateway quita el `/api` antes de reenviar. Lo que no está en la tabla responde 404.

- **Seguridad:** reenvía el encabezado `Authorization` sin tocarlo; cada servicio valida el token.
- **CORS:** permite `http://localhost:4200` y los túneles `https://*.trycloudflare.com`. Se cambia con `CORS_ORIGENES`.
- **Frontend:** `frontend/proxy.conf.json` envía todas las rutas al `8000`.

## Cómo ejecutarlo

```bash
docker compose up -d --build     # desde la raíz: levanta todo, gateway incluido
cd frontend && npm start         # interfaz en http://localhost:4200
```

Recién arrancado puede responder 503 durante unos segundos, hasta que los servicios aparecen en Eureka.

Pruebas del módulo: `cd gateway && ./mvnw test`
