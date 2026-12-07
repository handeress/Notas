# Notas — Android + PC (v1)

App de notas **local-first**, libre de servidor para su edición y lectura, con sincronización opcional en Supabase. Código Android nativo para mosaicos de Ajustes rápidos y widget de últimas notas. La interfaz se comparte con la app de PC (PWA web).

## Funciones implementadas
- Editor con guardado automático, título, texto, carpetas, etiquetas, destacados y búsqueda completa.
- Importación: Evernote ENEX (títulos, texto, etiquetas y fecha); múltiples TXT, MD, HTML; copia de seguridad JSON. Exportación JSON.
- **Android**: mosaicos «Nueva nota», «Mis notas» y «Buscar notas» (Android 8.0+); widget redimensionable con tres notas recientes (se actualiza cuando cambia la base local); importación desde selector de archivos y copiar al portapapeles.
- **PC**: app web instalable en Chrome, Edge o Vivaldi, con funcionamiento sin conexión luego de la primera apertura HTTPS.
- **Nube**: mismo usuario en celular y PC, sincronización manual y automática (conexión a Supabase). Notas locales no dependen de tener señal.

## Estado de la v1
- **No incluye aún** imágenes, adjuntos ENEX, notas manuscritas, exportación directa `.one` / `.onepkg` de OneNote, comentarios sobre PDFs, recordatorios ni sincronización en segundo plano con la app totalmente cerrada.
- El importador de OneNote admite páginas exportadas a HTML o texto, no el formato propietario de OneNote.
- Conflictos entre dispositivos: prevalece el registro con fecha `updated_at` más reciente. Evita editar simultáneamente la misma nota en ambos equipos.
- El botón Buscar del mosaico abre la app con el teclado para escribir: Android no admite una barra editable dentro del mosaico.
- El APK de depuración se compila en GitHub Actions; esta entrega incluye código, no APK precompilado. Para distribución final se requiere APK firmado de producción.
- La información local del navegador no está cifrada por la app. Usa bloqueo de pantalla y exporta copia de seguridad regularmente.

## Instalación sencilla (cuando el proyecto esté en GitHub)
1. Abrir el repositorio `handeress/Notas`; el contenido del proyecto debe estar en las carpetas `android`, `web`, `sql`, `.github`.
2. Abrir **Actions → Construir APK Android → Run workflow**. Cuando termine verde: abrir la ejecución → **Artifacts → Notas-Android-APK** → descomprimir ZIP → `app-debug.apk`.
3. En Android: abrir `app-debug.apk` y autorizar la instalación de aplicaciones de esa procedencia si el sistema lo solicita. La app se llama **Notas**.
4. En Android, desplegar dos veces Ajustes rápidos → editar botones (icono de lápiz o `+`) → añadir `Nueva nota`, `Mis notas`, `Buscar notas`. Es posible tener los tres mosaicos separados.
5. Añadir widget desde pantalla de inicio → mantener pulsado un espacio vacío → **Widgets** → **Notas** → **Últimas notas**.
6. Para usar en PC, en **Settings → Pages** del repositorio escoger **GitHub Actions** como origen. Abrir `https://<usuario>.github.io/Notas/`. Opcional: «Instalar aplicación» del navegador.
7. En ambas apps, **Configuración** → entrar con el mismo correo y contraseña del Supabase conectado → **Sincronizar ahora**. La URL y clave publicable están preconfiguradas y pueden editarse. Son las mismas credenciales de acceso usadas en la app Fichas de Obra si ya te registraste allí.

## Infraestructura
- La tabla `public.notes` está separada de `public.registros` (Fichas de Obra). Tiene Row Level Security: cada usuario autenticado solo puede leer y editar sus notas.
- `web/app.js` contiene **solo** el URL público y la clave publicable (`sb_publishable_…`). Nunca colocar `service_role` ni contraseñas de servidor en cliente.
- Si decides alojar la app en otro Supabase, ejecutar `sql/notes.sql` en el nuevo proyecto y configurar en las dos apps URL y clave publicable, y registrar el mismo usuario en ese nuevo proyecto.
- ChatGPT podrá trabajar sobre notas almacenadas en esa tabla a través de la conexión de Supabase que tú autorices; las notas que solo estén en un dispositivo no son accesibles desde este chat. Las sincronizadas permiten consultarlas, agruparlas y crear nuevas entradas en próximas conversaciones si das instrucciones.

## Organización del proyecto
```
web/                interfaz PWA de PC y Android
android/            shell Android WebView, 3 servicios TileService y widget
sql/notes.sql       tabla y políticas RLS
.github/workflows/  compilación APK y publicación web automáticas
```

## Desarrollo
- Abrir `android/` con Android Studio y compilar con Java 17, Gradle 8.11.1 y Android SDK 35. O usar GitHub Actions.
- Probar `web/` mediante un servidor HTTP local (por ejemplo, `python -m http.server 8080 -d web`) para que IndexedDB esté disponible.
- Para compilar manualmente, primero copiar `web/*` a `android/app/src/main/assets/`, luego `gradle :app:assembleDebug` desde `android/`.

## Verificaciones pendientes en un equipo real
La sintaxis JavaScript/XML fue verificada de forma estática. **No se ha compilado el APK ni probado en el Redmi Note 10, porque este entorno no tiene Android SDK ni acceso a descargarse Gradle.** Antes de considerarlo listo para uso diario, comprobar instalación, permiso del selector de archivos, persistencia al reiniciar, sincronización simultánea y apariencia del widget/teclado en MIUI.
