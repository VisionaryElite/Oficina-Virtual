# Oficina virtual · Visionary Elite

La oficina compartida del equipo. Cada agente entra con su correo, aparece como avatar y Visionario responde con la base de conocimiento. Si no sabe, la pregunta llega al tablero.

La primera versión trae **solo dos cuentas**: la tuya y un agente de prueba. El resto del equipo se agrega desde el tablero, cuando ya la hayas probado.

## Probarla en tu computadora

No hace falta Vercel ni una base en internet. Todo queda en un archivo de tu máquina.

1. Instala Node.js desde [nodejs.org](https://nodejs.org). Elige el botón **LTS**. En Windows, deja marcada la casilla de agregar Node al PATH.
2. Descarga esta carpeta (o clónala) y ábrela.
3. Arranca:
   - **Windows:** doble clic en `arrancar.bat`.
   - **Mac:** abre Terminal, escribe `cd ` (con espacio), arrastra la carpeta a la ventana, pulsa Enter y luego `bash arrancar.sh`.
4. Espera. La primera vez tarda unos minutos. Se abre el navegador en `http://localhost:3000`.
5. Entra con la cuenta de administración:

| Quién | Correo | Contraseña |
| --- | --- | --- |
| Tú (administración) | `admin@visionaryelite.com` | `Admin1234!` |
| Agente de prueba | `agente@visionaryelite.com` | `Agente1234!` |

Para ver **dos avatares a la vez**, deja tu sesión abierta y entra con el agente de prueba en una ventana de incógnito.

## Prueba guiada

Haz esto en orden, con el agente de prueba. Así se ve el recorrido completo.

1. Entra con `agente@visionaryelite.com` / `Agente1234!`. Se abre la oficina. Pulsa **Visionario**.
2. Escribe `cómo someto una póliza en Americo` y pulsa **Enviar**.
3. En ese instante el avatar se levanta y camina a **Aseguradores**. Al mismo tiempo Visionario muestra «está escribiendo…». Las dos cosas pasan juntas.
4. La respuesta llega en una ficha: un resumen, los pasos, un enlace marcado como ejemplo y quién lo atiende (Aseguradores).
5. Pulsa **Volver a mi escritorio**, o espera unos segundos: el avatar regresa solo a su puesto.
6. Sal y entra como administrador (`admin@visionaryelite.com` / `Admin1234!`). Abre **Tablero**. Ahí está el movimiento, el tiempo en Aseguradores, la pregunta y la línea de actividad.

Las guías dicen «ejemplo – reemplazar». Las reales se pegan en **Tablero → Conocimiento**, con sus enlaces. Los porcentajes de comisión no se responden: quedan en Preguntas pendientes.

Para apagarla, cierra la ventana negra o pulsa Ctrl+C. La próxima vez vuelve a hacer doble clic: no borra las cuentas que hayas creado.

## Qué probar, en este orden

1. Entra como administrador. La oficina abre en 3D: arrastra para girar y usa la rueda para acercarte. Tu avatar está en la **Sala de vendedores**. El botón **Plano** vuelve al mapa 2D.
2. Pulsa **Ver recorrido**. El mensajero camina entre las salas y el aviso verde dice cuándo llega.
3. Pulsa una sala del plano, o en 3D el piso de un departamento, o **Registrar actividad**, y mira caminar a tu avatar.
4. Pulsa **Registrar una venta**. Hay una celebración en la sala. No pidas primas ni comisiones: el registro no las usa.
5. Abre **Visionario** y pregunta, por ejemplo: «¿Cómo funciona la licencia?». Responde con la guía y el avatar va a Universidad Visionary. Si preguntas un porcentaje de comisión, no responde: la deja en Preguntas pendientes para que tú contestes. Las guías nuevas dicen «ejemplo – reemplazar»; se pegan de una vez en **Tablero → Conocimiento**.
6. Pregunta algo que no está en las guías, por ejemplo: «¿El recordatorio de citas ya está activo?». Visionario dice que la escaló.
7. Entra al **Tablero → Preguntas**, responde y, si quieres, márcala para guardarla en la base. Vuelve al chat del agente: la respuesta ya está.
8. Pregunta «¿Cuál es el porcentaje de comisión?». Visionario se niega. Esa regla se edita en **Tablero → Reglas**.
9. En **Tablero → Resumen** ves la venta, la pregunta y el tiempo en línea. Arriba a la derecha puedes cambiar las fechas.

## Cuando quieras dar acceso al equipo

1. Entra como administrador.
2. Abre **Tablero → Agentes**.
3. Escribe nombre, correo y una contraseña temporal. Pulsa **Crear cuenta**.
4. Pásale esos datos a la persona. Cuando entre, su avatar aparece en la sala.
5. En **Departamentos** elige quién es responsable de cada sala. Visionario usa ese nombre si le preguntan «¿quién lleva finanzas?».
6. Cambia tu contraseña de prueba en **Agentes → Editar** (la fila de Administrador, campo de contraseña nueva).

Las guías y las reglas ya vienen cargadas, en español y sin cifras de la empresa. Puedes corregirlas en **Conocimiento** y **Reglas**.

## Publicarla para que entren desde cualquier lugar

Hazlo cuando la prueba local te convenza. Hacen falta dos cosas gratis: una base en [Neon](https://neon.tech) y un proyecto en [Vercel](https://vercel.com).

1. En Neon, crea un proyecto y copia la cadena de conexión. Empieza por `postgresql://`.
2. En tu computadora, genera una frase secreta. En Terminal o PowerShell:

   ```bash
   openssl rand -base64 32
   ```

   Si no tienes `openssl`, inventa una frase larga, de más de 20 caracteres, que no vayas a usar en otro sitio.
3. Pulsa este botón e importa el repositorio:

   [![Desplegar en Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FVisionaryElite%2FOficina-Virtual&env=DATABASE_URL,SESSION_SECRET,DEMO_HINTS&envDescription=Pega%20la%20cadena%20de%20Neon%20en%20DATABASE_URL.%20SESSION_SECRET%20es%20la%20frase%20larga.%20DEMO_HINTS%20debe%20ser%20false.&project-name=oficina-virtual&demo-title=Oficina%20Virtual&demo-description=Oficina%20virtual%20de%20Visionary%20Elite)

4. En las variables de entorno, antes de desplegar, escribe exactamente esto:

   | Nombre | Valor |
   | --- | --- |
   | `DATABASE_URL` | la cadena de Neon |
   | `SESSION_SECRET` | la frase larga |
   | `DEMO_HINTS` | `false` |

5. Despliega. El primer arranque crea las tablas, las dos cuentas y las guías de Visionario.
6. Abre la dirección que te da Vercel y entra con `admin@visionaryelite.com` / `Admin1234!`.
7. Cambia esa contraseña en **Agentes** antes de pasar el enlace al equipo.

No subas el archivo `.env` a GitHub. Este repositorio es público.

### Si quieres que Visionario use un modelo

Sin clave, Visionario busca en las guías por palabras. Si pegas una clave, redacta la respuesta con esas guías y, si no están, escala igual.

| Nombre | Para qué |
| --- | --- |
| `OPENAI_API_KEY` | clave de OpenAI |
| `OPENAI_MODEL` | opcional, por defecto `gpt-4o-mini` |
| `LLM_BASE_URL` | opcional, otro servicio compatible con la API de chat de OpenAI |
| `LLM_API_KEY` | si la usas, tiene prioridad sobre `OPENAI_API_KEY` |
| `LLM_MODEL` | modelo de ese servicio |

La presencia en vivo no necesita Pusher ni Ably: el mapa pregunta al servidor cada 2 segundos. En Vercel eso funciona sin servicios extra. El intervalo se puede cambiar con `NEXT_PUBLIC_PRESENCE_POLL_MS`.

## Equipo de ejemplo (opcional, no lo uses al empezar)

Si más adelante quieres ver la oficina llena de avatares de muestra, y **todavía no has cargado agentes reales**:

```bash
npm run db:seed:demo
```

Agrega unos 30 agentes de muestra. Al entrar, la sala de vendedores muestra un escritorio por persona (los que no han iniciado sesión se ven sentados, atenuados). Su contraseña es `Agente1234!`. No borra tu cuenta ni la del agente de prueba.

## La oficina en 3D

La vista principal es un plano isométrico en el navegador (three.js), en negro, con salas de vidrio y luces del azul de Visionario. La luz general alcanza para ver escritorios y caras; el azul queda en los bordes y en las pantallas. Los escritorios de la sala crecen con el número de agentes. En el centro de la sala hay una figura de Visionario: saluda y, si alguien camina por una consulta, el visor pulsa. **Mascota** acerca la cámara. **Calidad baja** apaga el brillo extra si el equipo va justo. **Plano** deja el mapa 2D anterior. El cambio de vista está en `src/components/office/OfficeMap.tsx`.

Las personas son modelos CC0 de Quaternius (Animated Men y Animated Women, variantes suaves): cabeza, manos, ropa de oficina y clips de espera, sentado, caminar y aplauso. El mismo archivo se clona por agente y solo cambia el color de piel, pelo y ropa, así la sala aguanta unas 50 personas. Licencia y archivos: `public/models/people/LICENSE.txt`.

## Si algo falla

- «Falta Node.js»: instálalo y cierra y vuelve a abrir la ventana antes de repetir el arranque.
- La página no abre: espera a que la ventana negra diga que está lista y entra a `http://localhost:3000`.
- Olvidaste la contraseña de un agente: **Tablero → Agentes → Editar** y escribe una nueva.
- Para volver a dejar solo las dos cuentas de prueba hay que borrar el archivo `prisma/dev.db` y ejecutar otra vez `arrancar.bat`. Eso elimina también a las personas que hayas agregado.
