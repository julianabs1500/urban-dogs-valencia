# Urban Dogs Valencia

Web de reservas de paseos (`urban-dogs`) y panel de administración aparte (`urban-dogs-admin`).

- **Web (Next.js):** portada, reservas por pasos en `/reservar` (servicio → día y hora → perro → datos y recogida → pago) y textos legales.
- **Funciones (`functions/`):** dan las horas libres, crean la reserva sin que dos personas cojan la misma hora y cobran con Stripe. Pago con tarjeta o en efectivo el día del paseo.
- **Panel (`../urban-dogs-admin`):** reservas, calendario con bloqueos, servicios y precios, horario y datos de contacto.

## Cómo se guardan los datos (Firestore)

| Colección | Qué es | Quién la ve |
|---|---|---|
| `services` | Servicios con precio y duración | Todos; la cambia el panel |
| `settings/agenda` | Horario, perros a la vez, antelación, efectivo sí/no | Todos; la cambia el panel |
| `settings/contacto` | WhatsApp, teléfono, correo, horario y barrios | Todos; la cambia el panel |
| `bloqueos/{fecha}` | Días u horas cerrados | Solo el panel |
| `reservas` | Reservas con datos del cliente y del perro | Solo el panel. Las crea la función |
| `admins/{uid}` | Quién es administrador | Se crea a mano en la consola |

Cómo funciona una reserva:

- Cada servicio tiene **precio por hora** (en grupo y solo) y una duración mínima y máxima. El cliente elige la duración y paga la parte proporcional.
- Los perros nerviosos o reactivos van siempre solos. En grupo, cada paseador lleva hasta `perrosPorGrupo` perros; un paseo solo ocupa al paseador entero.
- El cliente puede marcar varios días y horas y repetirlos cada semana. Cada paseo se guarda como una reserva aparte (`UD-1001-1`, `UD-1001-2`…) y **se paga por separado**: en efectivo ese día o con un enlace de pago que creas desde el panel. Con un solo paseo también puede pagar con tarjeta al momento.
- Una reserva con tarjeta guarda la hora 31 minutos mientras se paga. Si el cliente vuelve atrás desde Stripe, la hora se libera al momento.
- "Reservar por WhatsApp" usa el número de **Ajustes** del panel (o `NEXT_PUBLIC_WHATSAPP` mientras tanto).

## Puesta en marcha

### 1. Firebase

1. Entra en https://console.firebase.google.com con `urbandogsvalencia@gmail.com` y crea un proyecto (por ejemplo `urban-dogs-valencia`). Si el nombre está cogido, Firebase te dará otro: cámbialo en `.firebaserc` (en las dos carpetas) y en los `.env.local`.
2. Pásalo al plan **Blaze** (hace falta para las funciones; con poco uso no cuesta nada o casi nada).
3. **Firestore Database** → Crear base de datos → ubicación `europe-west1` (o `eur3`).
4. **Authentication** → Método de acceso → activa **Correo electrónico/contraseña**. En **Usuarios**, añade tu correo y una contraseña, y copia el **UID**.
5. En **Firestore**, crea la colección `admins` con un documento cuyo ID sea ese UID (un campo cualquiera, por ejemplo `nombre: "Santiago"`).
6. **Configuración del proyecto** → Tus apps → añade una app web y copia `apiKey`.

### 2. Instalar

```
cd ~/Documents/urban-dogs
npm install
cd functions
npm install
cd ..
firebase login:add
```

Entra con `urbandogsvalencia@gmail.com` y luego:

```
firebase login:use urbandogsvalencia@gmail.com
```

### 3. Stripe

1. En Stripe, crea una cuenta nueva para Urban Dogs (menú de la cuenta → **Nueva cuenta**). Empieza en **modo de prueba**.
2. **Webhooks** → Añadir destino → eventos:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`
   → dirección `https://europe-west1-TU-PROYECTO.cloudfunctions.net/stripeWebhook`. Copia el **secreto de firma** (`whsec_...`).
3. Guarda las dos claves (te las pide; pégalas ahí, no en ningún archivo):

```
firebase functions:secrets:set STRIPE_KEY --project TU-PROYECTO
firebase functions:secrets:set STRIPE_WEBHOOK --project TU-PROYECTO
```

### 4. Publicar reglas y funciones

```
firebase deploy --only firestore,functions:reservas --project TU-PROYECTO
```

Si pregunta si quieres borrar funciones, responde `N`.

### 5. Probar en tu Mac

Copia `.env.example` a `.env.local` y rellénalo. Después `npm run dev` y abre http://localhost:3000.

Tarjeta de prueba: `4242 4242 4242 4242`, cualquier fecha futura y cualquier CVC.

### 6. Panel

```
cd ~/Documents/urban-dogs-admin
npm install
```

Copia `.env.example` a `.env.local`, rellénalo y ejecuta `npm run dev` → http://localhost:3001.

1. **Servicios** → "Crear los 4 servicios de la web", ponles precio y duración y actívalos.
2. **Ajustes** → tu horario, perros a la vez, WhatsApp y correo.

### 7. Publicar

- **Web:** súbela a un repositorio de GitHub y crea un backend de **App Hosting** en `europe-west4` con ese repositorio. Añade las variables de `.env.example`.
- **Panel:** créale un sitio de Hosting y publícalo:

```
firebase hosting:sites:create urban-dogs-admin --project TU-PROYECTO
npm run deploy -- --project TU-PROYECTO
```

### 8. Antes de abrir al público

- Rellena `LEGAL` en `src/lib/site.ts` (titular, NIF y domicilio) y revisa `/condiciones`.
- Cambia las fotos de Unsplash por las tuyas (en `public/images`) y el emblema por tu logo.
- Clave de Google Maps (opcional): sin ella, la dirección se escribe a mano.
- Cambia en Stripe a modo real: nuevas claves `sk_live_` y nuevo webhook en modo real, y vuelve a guardar los dos secretos y a publicar las funciones.

## Comprobar

```
npm run lint
npx tsc --noEmit
npm test
```

`npm test` prueba los horarios (hora de verano, solapes, plazas, bloqueos) y la validación de las reservas.
