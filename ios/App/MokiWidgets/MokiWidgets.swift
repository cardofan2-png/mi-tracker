import WidgetKit
import SwiftUI
import AppIntents

// Widgets del iPhone (Calorías, Agua y Moki hoy). La app manda los datos ya calculados y traducidos;
// aquí solo se pintan. Mismos colores que la app: morado #5B3DF5 y naranja #FF8A5B.

let GRUPO = "group.com.ricardo.mitracker"
func hex(_ h: UInt32) -> Color { Color(red: Double(h >> 16 & 0xFF) / 255, green: Double(h >> 8 & 0xFF) / 255, blue: Double(h & 0xFF) / 255) }
let morado = hex(0x5B3DF5), naranja = hex(0xFF8A5B), tinta = hex(0x1C1830), gris = hex(0x6B6684)

// ---------- Datos compartidos ----------
func leer() -> [String: Any] {
    let s = UserDefaults(suiteName: GRUPO)?.string(forKey: "data") ?? "{}"
    return (try? JSONSerialization.jsonObject(with: Data(s.utf8))) as? [String: Any] ?? [:]
}
func hoy() -> String { let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; return f.string(from: Date()) }
func n(_ d: [String: Any], _ k: String, _ def: Int = 0) -> Int { (d[k] as? NSNumber)?.intValue ?? def }
func s(_ d: [String: Any], _ k: String, _ def: String = "") -> String { d[k] as? String ?? def }
func t(_ d: [String: Any], _ k: String, _ def: String) -> String { (d["t"] as? [String: Any])?[k] as? String ?? def }
// comidas y agua son del día en que la app los mandó; pasada la medianoche arrancan en cero
func esHoy(_ d: [String: Any]) -> Bool { s(d, "d") == hoy() }
func idioma() -> String { String((Locale.preferredLanguages.first ?? "es").prefix(2)) }
func tx(_ es: String, _ en: String, _ pt: String) -> String { idioma() == "en" ? en : idioma() == "pt" ? pt : es }

func pendiente() -> [[String: Any]] {
    guard let ud = UserDefaults(suiteName: GRUPO) else { return [] }
    return ud.dictionaryRepresentation().keys.filter { $0 == "pend" || $0.hasPrefix("pend.") }.flatMap { c -> [[String: Any]] in
        (try? JSONSerialization.jsonObject(with: Data((ud.string(forKey: c) ?? "[]").utf8))) as? [[String: Any]] ?? []
    }
}
func pendHoy() -> Int { pendiente().filter { $0["d"] as? String == hoy() }.reduce(0) { $0 + ((($1["ml"]) as? NSNumber)?.intValue ?? 0) } }

func miles(_ v: Int, _ d: [String: Any]) -> String {
    let f = NumberFormatter(); f.numberStyle = .decimal; f.locale = Locale(identifier: s(d, "lang") == "en" ? "en_US" : "es_CO")
    return f.string(from: NSNumber(value: v)) ?? "\(v)"
}
func litros(_ ml: Int, _ d: [String: Any]) -> String {
    var x = String(format: "%.2f", Double(ml) / 1000)
    while x.hasSuffix("0") { x.removeLast() }
    if x.hasSuffix(".") { x.removeLast() }
    return s(d, "lang") == "en" ? x : x.replacingOccurrences(of: ".", with: ",")
}
func imagen(_ archivo: String, _ respaldo: String) -> Image {
    // moki_ok.png: agua cumplida (Moki sin sed). Recién actualizada la app aún no existe: se usa moki.png
    if let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: GRUPO),
       let ui = UIImage(contentsOfFile: dir.appendingPathComponent(archivo).path) ?? (archivo == "moki_ok.png" ? UIImage(contentsOfFile: dir.appendingPathComponent("moki.png").path) : nil) { return Image(uiImage: ui) }
    return Image(uiImage: UIImage(named: respaldo) ?? UIImage())
}

// ---------- Agua con un toque (sin abrir la app) ----------
struct SumarAgua: AppIntent {
    static var title: LocalizedStringResource = "Sumar agua"
    @Parameter(title: "ml") var ml: Int
    init() { ml = 250 }
    init(ml: Int) { self.ml = ml }
    func perform() async throws -> some IntentResult {
        // un vaso por clave: la app y el widget pueden escribir a la vez sin pisarse
        if let j = try? JSONSerialization.data(withJSONObject: [["d": hoy(), "ml": ml]]) { UserDefaults(suiteName: GRUPO)?.set(String(data: j, encoding: .utf8), forKey: "pend." + UUID().uuidString) }
        return .result() // WidgetKit vuelve a pintar el widget; la app lo recoge al abrirse
    }
}

// ---------- Línea de tiempo ----------
struct Entrada: TimelineEntry { let date: Date; let d: [String: Any] }
struct Prov: TimelineProvider {
    func placeholder(in context: Context) -> Entrada { Entrada(date: Date(), d: [:]) }
    func getSnapshot(in context: Context, completion: @escaping (Entrada) -> Void) { completion(Entrada(date: Date(), d: leer())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entrada>) -> Void) {
        // se repinta a la medianoche (día nuevo) o cada 30 min, lo que llegue primero
        let cal = Calendar.current, hoy0 = cal.startOfDay(for: Date())
        let manana = cal.startOfDay(for: cal.date(byAdding: .day, value: 1, to: hoy0) ?? hoy0.addingTimeInterval(90000)) // un día de calendario, no 24 h: con cambio de horario el día dura 23 o 25
        // la entrada de medianoche ya va en cero: iOS no garantiza recargar justo a las 00:00
        var cero = leer()
        cero["d"] = ""; cero["manana"] = true
        completion(Timeline(entries: [Entrada(date: Date(), d: leer()), Entrada(date: manana, d: cero)], policy: .after(min(manana, Date().addingTimeInterval(1800)))))
    }
}

// ---------- Piezas ----------
struct MF: View {
    var fondo: Color = morado
    var body: some View {
        HStack(spacing: 0) { Text("M").foregroundColor(.white); Text("F").foregroundColor(hex(0xFFB26B)) }
            .font(.system(size: 10, weight: .black)).frame(width: 22, height: 22).background(fondo).clipShape(RoundedRectangle(cornerRadius: 7))
    }
}
struct Barra: View {
    let f: Double, color: Color, fondo: Color; var alto: CGFloat = 6
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(fondo)
                Capsule().fill(color).frame(width: g.size.width * max(0, min(1, f)))
            }
        }.frame(height: alto)
    }
}

// ---------- Calorías y macros (mediano) ----------
struct CaloriasView: View {
    let e: Entrada
    var body: some View {
        let d = e.d, onb = d["onb"] as? Bool ?? false, h = esHoy(d)
        let goal = n(d, "kcalGoal"), eaten = h ? n(d, "kcal") : 0, left = goal - eaten
        let f = goal > 0 ? min(1, Double(eaten) / Double(goal)) : 0
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 8) { MF(); Text(t(d, "hoy", tx("Hoy", "Today", "Hoje"))).font(.system(size: 13, weight: .black)).foregroundColor(tinta) }
            HStack(spacing: 14) {
                ZStack {
                    Circle().stroke(hex(0xECE7FD), lineWidth: 11)
                    Circle().trim(from: 0, to: f).stroke(left < 0 ? hex(0xE5484D) : morado, style: StrokeStyle(lineWidth: 11, lineCap: .round)).rotationEffect(.degrees(-90))
                    VStack(spacing: 0) {
                        Text(onb ? miles(abs(left), d) : "—").font(.system(size: 21, weight: .black)).foregroundColor(tinta).minimumScaleFactor(0.6).lineLimit(1)
                        Text(onb ? t(d, left < 0 ? "over" : "left", "kcal") : tx("Abre MokiFit", "Open MokiFit", "Abra o MokiFit")).font(.system(size: 10, weight: .medium)).foregroundColor(gris).multilineTextAlignment(.center)
                    }.padding(12)
                }.frame(width: 104, height: 104)
                VStack(spacing: 5) {
                    macro(d, h, "p", "Proteína", morado, hex(0xEFEBFF))
                    macro(d, h, "c", "Carbohidratos", naranja, hex(0xFFF1EA))
                    macro(d, h, "f", "Grasas", hex(0xF59E0B), hex(0xFFF6E0))
                    Link(destination: URL(string: "mokifit://foto")!) {
                        HStack(spacing: 6) { Image(systemName: "camera.fill").font(.system(size: 12, weight: .bold)); Text(t(d, "foto", tx("Foto de comida", "Meal photo", "Foto da refeição"))).font(.system(size: 12, weight: .black)) }
                            .foregroundColor(hex(0x2A1306)).frame(maxWidth: .infinity).frame(height: 32).background(naranja).clipShape(RoundedRectangle(cornerRadius: 12))
                    }.padding(.top, 2)
                }
            }
        }
        .widgetURL(URL(string: "mokifit://inicio"))
        .containerBackground(for: .widget) { Color.white }
    }
    func macro(_ d: [String: Any], _ h: Bool, _ k: String, _ def: String, _ c: Color, _ bg: Color) -> some View {
        let x = h ? n(d, k) : 0, g = max(1, n(d, k + "Goal", 1))
        return VStack(spacing: 3) {
            HStack { Text(t(d, k, def)).font(.system(size: 11, weight: .bold)).foregroundColor(tinta).lineLimit(1); Spacer(minLength: 4); Text("\(x) / \(g) g").font(.system(size: 11, weight: .medium)).foregroundColor(gris) }
            Barra(f: Double(x) / Double(g), color: c, fondo: bg)
        }
    }
}

// ---------- Agua (pequeño) ----------
struct AguaView: View {
    let e: Entrada
    var body: some View {
        let d = e.d, ml = (esHoy(d) ? n(d, "water") : 0) + (d["manana"] == nil ? pendHoy() : 0), goal = n(d, "waterGoal", 2000)
        let a1 = n(d, "w1", 250), a2 = n(d, "w2", 500)
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 2) {
                (ml >= goal ? imagen("moki_ok.png", "moki_widget") : imagen("moki_sed.png", "moki_sed_widget")).resizable().scaledToFit().frame(width: 56, height: 56)
                VStack(alignment: .leading, spacing: 0) {
                    Text(t(d, "agua", tx("Agua de hoy", "Today's water", "Água de hoje"))).font(.system(size: 11, weight: .bold)).foregroundColor(morado).lineLimit(1).minimumScaleFactor(0.7)
                    Text("\(litros(ml, d)) L").font(.system(size: 22, weight: .black)).foregroundColor(tinta).lineLimit(1).minimumScaleFactor(0.7)
                    Text(t(d, "de", "de {0}").replacingOccurrences(of: "{0}", with: "\(litros(goal, d)) L")).font(.system(size: 10, weight: .medium)).foregroundColor(gris).lineLimit(1)
                }
            }
            Barra(f: Double(ml) / Double(max(1, goal)), color: hex(0x5B9BFF), fondo: hex(0xD9D2FB), alto: 10)
            Spacer(minLength: 0)
            HStack(spacing: 6) {
                Button(intent: SumarAgua(ml: a1)) { Text("+\(a1) ml").font(.system(size: 13, weight: .black)).foregroundColor(.white).frame(maxWidth: .infinity).frame(height: 38).background(morado).clipShape(RoundedRectangle(cornerRadius: 12)) }.buttonStyle(.plain)
                Button(intent: SumarAgua(ml: a2)) { Text("+\(a2)").font(.system(size: 11, weight: .black)).foregroundColor(morado).frame(width: 46, height: 38).background(Color.white).clipShape(RoundedRectangle(cornerRadius: 12)) }.buttonStyle(.plain).accessibilityLabel("+\(a2) ml")
            }
        }
        .widgetURL(URL(string: "mokifit://inicio"))
        .containerBackground(for: .widget) { hex(0xEFEBFF) }
    }
}

// ---------- Moki hoy (pequeño) ----------
struct MokiView: View {
    let e: Entrada
    var body: some View {
        let d = e.d, onb = d["onb"] as? Bool ?? false
        VStack(alignment: .leading, spacing: 4) {
            HStack { MF(fondo: Color.white.opacity(0.18)); Spacer(); if onb { Text(t(d, "lvl", "")).font(.system(size: 11, weight: .bold)).foregroundColor(.white).padding(.horizontal, 8).padding(.vertical, 2).background(Color.white.opacity(0.18)).clipShape(Capsule()) } }
            imagen("moki.png", "moki_widget").resizable().scaledToFit().frame(maxWidth: .infinity, maxHeight: .infinity).accessibilityLabel("Moki")
            HStack(alignment: .lastTextBaseline) {
                Text(onb ? s(d, "big") : "MokiFit").font(.system(size: 19, weight: .black)).foregroundColor(.white).lineLimit(1).minimumScaleFactor(0.7)
                Spacer(minLength: 2)
                Text(s(d, "sub")).font(.system(size: 10, weight: .medium)).foregroundColor(hex(0xE4DEFE)).lineLimit(1)
            }
            Barra(f: Double(n(d, "pct")) / 100, color: naranja, fondo: Color.white.opacity(0.22), alto: 6)
            Text(onb ? s(d, "foot") : tx("Abre MokiFit para empezar", "Open MokiFit to get started", "Abra o MokiFit para começar")).font(.system(size: 10, weight: .medium)).foregroundColor(hex(0xE4DEFE)).lineLimit(2)
        }
        .widgetURL(URL(string: "mokifit://progreso"))
        .containerBackground(for: .widget) { morado }
    }
}

// ---------- Registro ----------
struct CaloriasWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Calorias", provider: Prov()) { CaloriasView(e: $0) }
            .configurationDisplayName(tx("Calorías y macros", "Calories & macros", "Calorias e macros"))
            .description(tx("Calorías que te quedan, macros y foto rápida de comida", "Calories left, macros and a quick meal photo", "Calorias restantes, macros e foto rápida da refeição"))
            .supportedFamilies([.systemMedium])
    }
}
struct AguaWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Agua", provider: Prov()) { AguaView(e: $0) }
            .configurationDisplayName(tx("Agua de hoy", "Today's water", "Água de hoje"))
            .description(tx("Suma agua con un toque, sin abrir la app", "Add water with one tap, without opening the app", "Adicione água com um toque, sem abrir o app"))
            .supportedFamilies([.systemSmall])
    }
}
struct MokiWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "Moki", provider: Prov()) { MokiView(e: $0) }
            .configurationDisplayName(tx("Moki hoy", "Moki today", "Moki hoje"))
            .description(tx("Moki crece contigo a medida que avanzas hacia tu meta", "Moki grows with you as you move toward your goal", "Moki cresce com você enquanto avança rumo à meta"))
            .supportedFamilies([.systemSmall])
    }
}

@main
struct MokiWidgetsBundle: WidgetBundle {
    var body: some Widget { CaloriasWidget(); AguaWidget(); MokiWidget() }
}
