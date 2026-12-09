# MokiFit – app Android

App personal de seguimiento de tratamiento, comidas y peso, conectada a **Health Connect** (báscula, reloj, Samsung Health).

## Instalar
MokiFit se instala desde **Google Play** (y App Store en iPhone). Ya no se publica un APK suelto: la llave con que se firmaba estuvo expuesta y se retiró.
- **Compilación:** al subir a `main`, GitHub Actions deja en *Releases → ultima* el `.aab` para Play Console (firmado con la llave de subida guardada en los secretos).
- **Manual:** con Android Studio, `npm install`, `npx cap sync android`, abre la carpeta `android/` y usa *Build → Build APK(s)*.

## Instalar en el teléfono
1. Instala MokiFit desde Google Play. Si tenías el APK viejo, desinstálalo antes (la firma es distinta).
3. Abre MokiFit → Mi plan → Conexiones → **Conectar** Health Connect y marca los permisos.
4. En Samsung Health: Ajustes → Health Connect → permite compartir peso, pasos, ejercicio y frecuencia cardiaca. Haz lo mismo en la app de tu báscula si tiene la opción.

## IA (Moki y cálculo automático de comidas)
La IA viene incluida: nadie tiene que poner su propia clave. Funciona con un servidor propio en Cloudflare que guarda la clave de Anthropic (ver `worker/LEEME.md`). Mientras no esté publicado, la app funciona igual y calcula las comidas con su tabla interna.
