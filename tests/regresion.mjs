// Candado de regresión: cada mejora ya aprobada deja aquí una marca que debe seguir existiendo.
// Si una versión nueva borra alguna, la compilación del APK se detiene antes de publicarse.
// Al aprobar una mejora nueva, agrega su marca a la lista.
import { readFileSync } from 'node:fs';
const f = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = f('www/index.html'), main = f('android/app/src/main/java/com/ricardo/mitracker/MainActivity.java'),
  man = f('android/app/src/main/AndroidManifest.xml'), pkg = f('package.json'), wk = f('worker/worker.js'), wt = f('worker/wrangler.toml');
const marcas = [
  ['✕ en todas las ventanas', app, 'class="mx" data-close="1"'],
  ['Guía de medidas con Moki', app, 'function measGuide'],
  ['Medidas con ícono propio (cinta)', app, "['meas','Medidas','Medidas']"],
  ['Emojis → íconos propios en toda la app', app, 'function emIcons(root)'],
  ['Báscula de baño en Peso (ícono propio)', app, "['weight','Peso','Peso']"],
  ['Íconos propios de MokiFit en barra y menú', app, "function ico(n,sz,col,mode)"],
  ['Tema oscuro con tarjetas de color', app, "Parte 4: tema oscuro con tarjetas de color"],
  ['Horas en un renglón (solo horarios)', app, '.hor .ht{flex:0 0 auto'],
  ['Diseño adaptable', app, 'Adaptable'],
  ['Tope de letra grande 115%', main, 'setTextZoom(115)'],
  ['Dictado por voz', pkg, 'capacitor-speech-recognition'],
  ['Botón Hablar', app, 'data-voz'],
  ['Cámara nativa', pkg, '"@capacitor/camera"'],
  ['Cámara/galería con pick()', app, 'function pick(id)'],
  ['Foto: estado que sobrevive al redibujo', app, 'function phShow'],
  ['Foto: tiempo límite', app, 'La foto está tardando demasiado'],
  ['Autorizar Health Connect siempre visible', app, "'Autorizar y traer mis datos'"],
  ['Volver a autorizar con datos importados', app, "'Volver a autorizar y actualizar'"],
  ['Conectar dispositivos (sueño)', app, "'Conectar mis dispositivos'"],
  ['Nota de Google Fit', app, '¿Usas Google Fit?'],
  ['Aviso fuera de Android', app, 'solo funciona en la app instalada en Android'],
  ['Objetivo bajar/ganar/mantener', app, "['keep','↔️','Mantener mi peso'"],
  ['Ganar: superávit máximo 500 kcal', app, 'Math.min(pr.rate*1100,500)'],
  ['Mantener ±2 kg', app, 'var KEEPB=2'],
  ['Peso sano según estatura al mantener', app, 'function keepCheck'],
  ['Pasar a mantenimiento al llegar a la meta', app, 'data-act="tokeep"'],
  ['Tarjeta de mantenimiento', app, 'function keepCard'],
  ['IA gratis: aviso de fotos agotadas', app, 'LIMIT_FOTO'],
  ['Tabla Gratis vs Premium', app, 'class="pwt"'],
  ['Fotos restantes junto a la cámara', app, 'fotos gratis hoy'],
  ['Servidor: 2 fotos gratis', wt, 'FREE_PHOTOS = "2"'],
  ['Servidor: contador de fotos aparte', wk, "':foto'"],
  ['Servidor de IA conectado', app, "MS_AI='https://michi-salud-ia.cardofan2.workers.dev/'"],
  ['iPhone: pantalla de inicio', app, 'apple-mobile-web-app-capable'],
  ['Android: cámara y voz visibles', man, 'android.media.action.IMAGE_CAPTURE'],
  ['Lector tolerante de la IA', app, 'function aiObj(t)'],
  ['Nutrientes con nombres en ES/EN y listas', app, 'function normMeal(o)'],
  ['Instrucción de solo JSON a la IA', app, 'Respondes ÚNICAMENTE con un objeto JSON válido'],
  ['Versión visible en Perfil', app, '<span>Versión</span> __VERSION__'],
  ['Video de bienvenida de Moki', app, 'function intro()'],
  ['Video de inicio siempre al abrir la app', app, 'intro(); // video de inicio: SIEMPRE al abrir la app'],
  ['Video al rehacer el plan', app, "S.onb=false;render();intro();"],
  ['Intro = solo el video subido, sin textos ni animación de respaldo', app, 'Solo el video que subió Ricardo (bienvenida.mp4)'],
  ['Video cargado en memoria (blob) para reproducir en cualquier celular', app, "fetch(INTRO_VID,{cache:'no-cache'})"],
  ['Video sin caché vieja (cambia con cada versión)', app, "var INTRO_VID='bienvenida.mp4?v=__VERSION__'"],
  ['Play: solo permisos de salud usados', man, 'android.permission.health.READ_BLOOD_GLUCOSE" tools:node="remove"'],
  ['Play: sin alarmas exactas', man, 'android.permission.SCHEDULE_EXACT_ALARM" tools:node="remove"'],
  ['Play: se compila el AAB', f('.github/workflows/build.yml'), 'bundleRelease'],
  ['Video de bienvenida con halo multilingüe y MF (sin marcas de terceros)', app, 'con el halo "Nuevo cuerpo en construcción" en varios idiomas'],
  ['Play: eliminar cuenta y datos desde la app', app, "a==='delacc'"],
  ['Play: borrar datos en la nube antes que la cuenta', app, "accounts:delete?key="],
  ['Play: política de privacidad publicada', f('www/privacidad.html'), 'Health Connect'],
  ['Play: página web para eliminar la cuenta', f('www/eliminar-cuenta.html'), 'cardofan2@gmail.com'],
  ['Servidor: borrar contadores de la IA', wk, "op: 'borrar'"],
  ['IA: vocabulario del país del usuario', app, "' El usuario vive en '+pais().n"],
  ['IA: comidas por ingredientes, sin regionalismos', app, 'no «huevos pericos»'],
  ['IA: advertencia médica al final si hay síntomas', app, 'function cierreMedico(q,t)'],
  ['IA: sin «perico» ni palabras de doble sentido (filtro)', app, 'function limpio(t)'],
  ['IA: lista de palabras prohibidas en el prompt', app, 'Nunca escribas, en ningún país, palabras con doble sentido'],
  ['Recordatorios sin alarma exacta (no abre Alarmas y recordatorios)', app, 'n.isExactNotification=false'],
  ['IA: nunca mostrar una frase cortada', app, "j.stop_reason==='max_tokens'"],
];
marcas.push(
  ['iPhone: textos de Apple Salud en vez de Health Connect', app, 'function iosx(h)'],
  ['iPhone: permiso de Salud en Info.plist', f('ios/App/App/Info.plist'), 'NSHealthShareUsageDescription'],
  ['iPhone: capacidad HealthKit', f('ios/App/App/App.entitlements'), 'com.apple.developer.healthkit'],
  ['iPhone: compila con Xcode 26', f('.github/workflows/ios.yml'), "xcode-version: '26'"],
);
marcas.push(
  ['Nombre de la app: MokiFit', app, '<title>MokiFit</title>'],
  ['Moki para todos: la mascota se llama Moki en hombres y mujeres', app, "T('Moki dice')"],
  ['Moki para todos: la IA se presenta como Moki', app, "'Eres Moki, un gato simpático y el asistente"],
);
marcas.push(
  ['Navegación Mi día: 5 pestañas con ＋ central', app, "var NAV=[['inicio','home','Hoy'],['plan','syr','Plan'],null,['progreso','chart','Progreso'],['perfil','user','Perfil']]"],
  ['Plan junta Tratamiento y Ayuno', app, 'function vPlan()'],
  ['Burbuja de Moki abre el chat', app, 'class="mokib" data-tab="ia"'],
  ['Enlaces viejos a Tratamiento/Ayuno abren Plan', app, "var PSUB={tratamiento:'trat',ayuno:'ayuno'}"],
);
marcas.push(
  ['Parte 3: Progreso y Perfil con tarjetas', app, '/* Parte 3: Progreso y Perfil */'],
  ['Progreso: tarjeta verde «Cambio total» con gráfica y meta', app, 'function progHero(P,st,cw)'],
  ['Progreso: cuadrícula IMC/Medidas/Sueño/Informe', app, 'function progTiles(P)'],
  ['Progreso: informe desde la tarjeta azul', app, 'data-act="report" style="color:#1b3f9e"'],
  ['Perfil: ajustes en lista con íconos propios', app, 'function srow(n,t,sub,right,extra,attr)'],
  ['Perfil: tarjeta Premium solo si no es Premium', app, "(MS_AI&&!prem?'<div class=\"card ctile pfpr\""],
);
marcas.push(
  ['Plan › Menú: tercer segmento con ícono propio', app, "['menu','menu','Menú','Comida']"],
  ['Plan › Menú: enlace #menu', app, "PSUB.menu='menu'"],
  ['Menú: recetario aparte, cargado solo al abrir', app, "fetch('recetas.json')"],
  ['Menú: recetario reducido en www/', f('www/recetas.json'), '"id":"P20"'],
  ['Menú: script que regenera el recetario', f('scripts/recetas.py'), 'traducciones.json'],
  ['Menú: semana determinista (semana del año + preferencias)', app, 'function mList(ty,mon)'],
  ['Menú: «Cambiar» guardado por fecha y comida', app, 'S.menuSwap=S.menuSwap||{}'],
  ['Menú: «Lo comí» registra la porción del plan', app, "a==='recomi'"],
  ['Menú: postre premio (3 comidas sin pasar la meta)', app, 'function mPremio()'],
  ['Menú: detalle de receta con dónde comprar', app, 'function recModal()'],
  ['Menú: fallo de carga sin bucle de reintentos', app, 'function recLoad(){if(REC||RECE)return;'],
);
marcas.push(
  ['Gesto Atrás: cierra ventana, vuelve a Hoy o sale', app, "AppP.addListener('backButton'"],
  ['Widgets: la app manda datos y Moki a los widgets', app, 'function wgSend()'],
  ['Widgets: agua sumada desde el widget entra al historial', app, 'function wgWater()'],
  ['Widgets: enlace mokifit://foto abre la cámara', app, "if(p==='foto')"],
  ['Widgets Android: puente registrado', main, 'registerPlugin(Widgets.Bridge.class)'],
  ['Widgets Android: 3 widgets en el manifiesto', man, '.Widgets$Moki'],
  ['Widgets Android: enlace mokifit://', man, 'android:scheme="mokifit"'],
  ['Widgets iPhone: extensión con los 3 widgets', f('ios/App/MokiWidgets/MokiWidgets.swift'), 'CaloriasWidget(); AguaWidget(); MokiWidget()'],
  ['Widgets iPhone: puente registrado', f('ios/App/App/MokiWidgetsPlugin.swift'), 'registerPluginInstance(MokiWidgetsPlugin())'],
  ['Widgets iPhone: extensión incrustada en la app', f('ios/App/App.xcodeproj/project.pbxproj'), 'MokiWidgets.appex in Embed Foundation Extensions'],
);
const faltan = marcas.filter(([, src, m]) => !src.includes(m));
if (/Michi/.test(app) || /Michi/.test(wk)) { console.error('✘ Moki para todos: volvió a aparecer el nombre «Michi» en la app o en la IA'); process.exit(1); }
if (faltan.length) { console.error('✘ Se perdieron mejoras ya aprobadas:\n' + faltan.map(x => '  - ' + x[0]).join('\n')); process.exit(1); }
console.log('✔ Regresión: las ' + marcas.length + ' mejoras aprobadas siguen en su lugar.');
