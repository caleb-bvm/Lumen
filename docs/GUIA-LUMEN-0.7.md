# Guía de Lumen Church 0.7 (para quien no es programador)

Esta guía explica, paso a paso, cómo poner en marcha las **cuentas con correo y contraseña** y las **presentaciones de PowerPoint para la Web**. No necesitas instalar nada en tu computadora: todo se configura en páginas web.

Necesitarás unos 40 minutos la primera vez.

---

## Parte A. Cuentas (Supabase)

Supabase es el servicio que guarda las cuentas, los cultos y las alabanzas en la nube. El plan gratuito es suficiente para empezar.

### A1. Crear el proyecto

1. Entra en https://supabase.com y pulsa **Start your project**. Inicia sesión (por ejemplo con tu cuenta de GitHub o tu correo).
2. Pulsa **New project**.
3. Escribe un nombre, por ejemplo `lumen-church`.
4. En **Database Password** pulsa **Generate a password** y guárdala en un lugar seguro (no la necesitarás en Lumen).
5. Elige la región más cercana a tu iglesia y pulsa **Create new project**. Espera uno o dos minutos.

### A2. Preparar la base de datos

1. En el menú de la izquierda abre **SQL Editor**.
2. Pulsa **New query**.
3. Abre el archivo `docs/supabase.sql` (viene en el código fuente) con el Bloc de notas, copia **todo** su contenido y pégalo en Supabase.
4. Pulsa **Run**. Debe aparecer «Success. No rows returned».

Esto crea un espacio privado por cuenta: nadie puede leer los datos de otro correo.

### A3. Exigir correos reales y contraseñas de 8 caracteres

1. Menú **Authentication** → **Sign In / Providers** (en algunas versiones: **Providers → Email**).
2. Comprueba que **Email** esté activado.
3. Activa **Confirm email**. Así nadie entra hasta pulsar el enlace que llega a su correo.
4. En **Minimum password length** escribe `8`.
5. Pulsa **Save**.

### A4. Dirección de tu sitio (para los enlaces del correo)

1. **Authentication** → **URL Configuration**.
2. En **Site URL** escribe la dirección de tu sitio de Netlify, por ejemplo `https://lumen-church-283052.netlify.app`.
3. En **Redirect URLs** pulsa **Add URL** y añade `https://lumen-church-283052.netlify.app/**` (con tu dirección).
4. Pulsa **Save**.

### A5. Enviar correos a cualquier persona (muy importante)

El servidor de correo que trae Supabase de serie **solo envía mensajes a los miembros de tu equipo de Supabase** y muy pocos por hora. Para que cualquier persona reciba el correo de confirmación y el de recuperar contraseña, conecta un servicio de correo:

1. Crea una cuenta gratuita en un servicio de envío de correo (por ejemplo **Resend** o **Brevo**) y sigue sus pasos para obtener los datos «SMTP» (servidor, puerto, usuario y contraseña).
2. En Supabase: **Authentication** → **Emails** → **SMTP Settings** → activa **Enable Custom SMTP** y pega esos datos. Pon como remitente un correo de tu iglesia.
3. Pulsa **Save**.

(Opcional) En **Authentication → Emails → Templates** puedes traducir al español los textos de «Confirm signup» y «Reset password».

### A6. Copiar las dos claves públicas

1. Menú **Project Settings** (engranaje) → **API Keys** (o **Data API**).
2. Copia la **Project URL** (algo como `https://abcd1234.supabase.co`).
3. Copia la **Publishable key** (empieza por `sb_publishable_`) o, si no aparece, la clave **anon public**.
4. **Nunca** copies la clave **secret** ni **service_role**: Lumen la rechaza porque daría acceso a todo.

---

## Parte B. PowerPoint para la Web (Microsoft Entra) — opcional

Solo es necesario para la opción **«Elegir desde mi OneDrive»**. La opción **«Pegar el código Insertar»** funciona sin hacer nada de esto.

1. Entra en https://entra.microsoft.com con tu cuenta de Microsoft. (Si es una cuenta personal y no te deja entrar, crea una cuenta gratuita de Azure en https://azure.microsoft.com/free; no hace falta pagar nada para registrar una aplicación).
2. Menú **Entra ID** (o **Identidad**) → **Registros de aplicaciones** (*App registrations*) → **Nuevo registro** (*New registration*).
3. **Nombre:** `Lumen Church`.
4. **Tipos de cuenta admitidos:** elige **«Cualquier inquilino de Entra ID + cuentas personales de Microsoft»** (en inglés: *Any Entra ID Tenant + Personal Microsoft accounts*; en versiones anteriores: *Accounts in any organizational directory and personal Microsoft accounts*).
5. **URI de redirección:** en la lista elige **Aplicación de página única (SPA)** y escribe `https://TU-SITIO.netlify.app/ms-redirect.html` (con tu dirección real). Pulsa **Registrar**.
6. En la página que aparece, copia el **Id. de aplicación (cliente)** (*Application (client) ID*). Tiene esta forma: `12345678-abcd-...`.
7. Menú **Permisos de API** (*API permissions*):
   - Pulsa **Agregar un permiso → Microsoft Graph → Permisos delegados** y marca **Files.Read**.
   - Si usarás cuentas **personales** de OneDrive, marca también **Files.ReadWrite** (solo se pide cuando alguien elige crear el enlace para insertar; la persona lo aprueba en ese momento).
   - Puedes quitar **User.Read** (Lumen no lo usa): pulsa los tres puntos junto a él → **Quitar permiso**.
8. **No crees ningún «secreto de cliente»**: Lumen no lo necesita y no debe tenerlo.
9. (Opcional, para probar en tu computadora) En **Autenticación**, añade otro URI SPA: `http://localhost:4173/ms-redirect.html`.

Nota: las cuentas de trabajo o escuela pueden tener reglas de su organización que impidan aprobar aplicaciones nuevas. En ese caso, su administrador debe aprobar «Lumen Church», o usa la opción «Pegar el código Insertar».

---

## Parte C. Poner las claves y publicar en Netlify

1. Abre la carpeta **dist** (ya compilada).
2. Abre el archivo **lumen-config.json** con el Bloc de notas. Verás:

   ```json
   {
     "supabaseUrl": "",
     "supabaseAnonKey": "",
     "microsoftClientId": "",
     "maxCloudFileMB": 50
   }
   ```

3. Pega entre las comillas:
   - en `supabaseUrl`, la **Project URL** (paso A6);
   - en `supabaseAnonKey`, la **Publishable key** o **anon** (paso A6);
   - en `microsoftClientId`, el **Id. de aplicación** (paso B6), o déjalo vacío si no usarás OneDrive.
   - `maxCloudFileMB` es el tamaño máximo de cada imagen o video que se sube a la nube (50 en el plan gratuito de Supabase). Los archivos más grandes se quedan solo en el equipo donde se importaron.
4. Guarda el archivo. Cuida que las comillas y las comas queden igual.
5. Entra en https://app.netlify.com, abre tu sitio → **Deploys** → arrastra la carpeta **dist** completa al recuadro.
6. Abre el sitio. Debe aparecer la pantalla **Entrar**. Si ves «Las cuentas aún no están configuradas», revisa el paso 3.

Cada vez que vuelvas a compilar, revisa que `dist/lumen-config.json` siga teniendo tus datos (al compilar se reemplaza por uno vacío; guarda una copia de tu archivo).

---

## Parte D. Uso diario

- **Crear la cuenta de la iglesia:** en la pantalla Entrar pulsa **Crear una cuenta**, escribe el correo de la iglesia y una contraseña de 8 caracteres o más. Abre el correo que llega y pulsa el enlace. Vuelve a Lumen y entra.
- **Varias personas, la misma cuenta:** quien tenga el correo y la contraseña puede entrar desde otro equipo y verá los mismos cultos y alabanzas. Los cambios se envían solos en pocos segundos (el botón de la cuenta, arriba a la derecha, muestra «Guardado en la nube»). Si dos personas cambian la misma alabanza a la vez, se queda el último cambio que se envía.
- **Otro correo = otro espacio vacío.**
- **Cultos por fecha:** pulsa el nombre del culto → **Tus cultos** → crea uno nuevo con **Hoy**, **Mañana** o **Próximo domingo**, y cambia entre ellos desde la misma lista.
- **Contraseña:** se pide cada vez que se abre Lumen en una pestaña nueva. Si la olvidas, pulsa **Olvidé mi contraseña** y sigue el enlace del correo.
- **Invitado:** **Entrar como invitado** permite usar Lumen sin cuenta. Nada se guarda: al pulsar **Salir y borrar** se borra al instante; si solo cierras la pestaña, se borra la próxima vez que alguien abra Lumen en ese navegador.
- **Datos de la versión anterior:** la primera vez que entres con tu cuenta en un navegador que ya tenía alabanzas o cultos, Lumen ofrece **Copiar a mi cuenta**. El original no se borra. También está en el menú de la cuenta → **Copiar datos de este navegador**.

### PowerPoint con animaciones

1. Menú **Presentaciones** → sección **PowerPoint para la Web**.
2. Elige una de las dos formas:
   - **Pegar el código «Insertar»:** en PowerPoint para la Web (OneDrive) → Archivo → Compartir → **Insertar esta presentación** → copia el código → pégalo en Lumen → **Añadir al culto**.
   - **Elegir desde mi OneDrive:** lee la explicación de permisos, pulsa **Conectar con Microsoft**, busca la presentación y elígela.
3. Abre la proyección y proyecta ese momento del culto. Aparece un panel abajo a la derecha con dos modos:
   - **Controlar en el proyector:** haz un clic dentro de la ventana del proyector y avanza con clic, flechas o el control remoto.
   - **Reflejar desde aquí** (Chrome o Edge): la presentación se muestra en el panel; pulsa **Reflejar en el proyector**, elige **Esta pestaña** en la ventana de permiso, y el proyector mostrará en vivo lo que ves.
4. **Los botones y flechas de Lumen no avanzan la presentación de PowerPoint** (Microsoft no lo permite). Úsalos para pasar al siguiente momento del culto.
5. Necesita Internet durante el culto. Si no hay Internet, usa **Importar PDF** (las diapositivas como imágenes, sin animaciones).
