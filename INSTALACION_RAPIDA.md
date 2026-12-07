# Instalar Notas (Android Redmi Note 10 y PC)

## Compilar y usar

El repositorio es `https://github.com/handeress/Notas`. Cuando el código esté publicado:

1. Entrar en **Actions → Construir APK Android → Run workflow**. Abrir la ejecución verde → **Artifacts** → `Notas-Android-APK`.
2. Descomprimir el ZIP que descarga GitHub. Abrir `app-debug.apk` en tu Redmi Note 10 e instalar. Android puede pedir autorización para instalar una APK descargada.
3. En Ajustes rápidos del celular → editar mosaicos → añadir **Nueva nota**, **Mis notas** y **Buscar notas**. Para el widget, mantener pulsada la pantalla de inicio → Widgets → Notas.
4. En GitHub → **Settings → Pages → Build and deployment: GitHub Actions**. La app de PC estará en `https://handeress.github.io/Notas/` después del despliegue; abrir en Vivaldi o Chrome y usar la opción de instalar la página como app.
5. En ambas apps → Configuración → iniciar sesión con **el mismo correo y contraseña** de tu cuenta del proyecto Supabase que también usa Fichas → Sincronizar.

**Atención:** instalar solo APK creado por tu propio repositorio. El archivo entregado ahora es el código fuente, no un APK compilado. No borres una instalación anterior sin exportar antes tus notas desde Configuración → Exportar notas.
