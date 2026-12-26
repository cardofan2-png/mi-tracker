import Foundation
import Capacitor
import WidgetKit
import WatchConnectivity
import HealthKit
import UserNotifications
import AudioToolbox

/// Puente con los widgets del iPhone: la app guarda los datos (ya calculados y traducidos) en el grupo
/// compartido y el widget solo los pinta. El agua sumada desde el widget queda pendiente hasta que la app la recoge.
@objc(MokiWidgetsPlugin)
public class MokiWidgetsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MokiWidgetsPlugin"
    public let jsName = "MokiWidgets"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeWater", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "vibrar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "mover", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pantalla", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ejReloj", returnType: CAPPluginReturnPromise),
    ]
    static let group = "group.com.ricardo.mitracker"

    /// data: JSON con los valores del día; moki / mokiSed: PNG en base64 (solo cuando cambian)
    @objc func update(_ call: CAPPluginCall) {
        guard let ud = UserDefaults(suiteName: Self.group),
              let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Self.group) else {
            call.reject("Sin grupo compartido"); return
        }
        ud.set(call.getString("data") ?? "{}", forKey: "data")
        for (k, f) in [("moki", "moki.png"), ("mokiSed", "moki_sed.png"), ("mokiOk", "moki_ok.png")] {
            if let s = call.getString(k), let i = s.firstIndex(of: ","),
               let d = Data(base64Encoded: String(s[s.index(after: i)...])) { try? d.write(to: dir.appendingPathComponent(f)) }
        }
        WidgetCenter.shared.reloadAllTimelines()
        RelojPuente.shared.enviar() // la app del Apple Watch muestra lo mismo que los widgets
        call.resolve()
    }

    /// Entrega el agua sumada desde el widget y la borra: [{d:'2026-11-28', ml:250}, …]
    @objc func takeWater(_ call: CAPPluginCall) {
        DispatchQueue.main.async { // misma cola que sumarPendiente
            let ud = UserDefaults(suiteName: Self.group)
            let claves = (ud?.dictionaryRepresentation().keys.filter { $0 == "pend" || $0.hasPrefix("pend.") }) ?? []
            let a = Self.pendiente(claves)
            claves.forEach { ud?.removeObject(forKey: $0) } // solo lo leído: un toque que llegue ahora queda para la próxima
            let j = (try? JSONSerialization.data(withJSONObject: a)) ?? Data("[]".utf8)
            call.resolve(["items": String(data: j, encoding: .utf8) ?? "[]"])
        }
    }

    /// Patrón en ms (vibra, pausa, vibra…). iOS no deja elegir la duración: una vibración por cada tramo
    @objc func vibrar(_ call: CAPPluginCall) {
        let p = (call.getArray("patron") ?? []).compactMap { ($0 as? NSNumber)?.doubleValue }
        for i in 0..<min(5, (p.count + 1) / 2) {
            DispatchQueue.main.asyncAfter(deadline: .now() + Double(i) * 0.6) { AudioServicesPlaySystemSound(kSystemSoundID_Vibrate) }
        }
        call.resolve()
    }

    /// Pantalla encendida mientras corre el cronómetro: {on}
    @objc func pantalla(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = on; call.resolve() }
    }

    /// Alerta de movimiento: {on, desde, hasta, pausa, titulo, cuerpo, pedir}. Responde {ok}
    @objc func mover(_ call: CAPPluginCall) {
        guard call.getBool("on") == true else { DispatchQueue.main.async { Mover.shared.apagar(); call.resolve(["ok": true]) }; return }
        guard HKHealthStore.isHealthDataAvailable() else { call.resolve(["ok": false]); return }
        let cfg: [String: Any] = ["min": call.getInt("min") ?? 75, "desde": call.getInt("desde") ?? 480, "hasta": call.getInt("hasta") ?? 1260, "pausa": call.getDouble("pausa") ?? 0,
                                  "titulo": call.getString("titulo") ?? "", "cuerpo": call.getString("cuerpo") ?? ""]
        let seguir = { Mover.shared.encender(cfg) { call.resolve(["ok": $0]) } }
        if call.getBool("pedir") == true { Mover.shared.hs.requestAuthorization(toShare: [], read: [Mover.shared.pasos]) { _, _ in DispatchQueue.main.async(execute: seguir) } } else { DispatchQueue.main.async(execute: seguir) }
    }

    override public func load() { RelojPuente.shared.plugin = self; RelojPuente.shared.activar() }

    static func hoy() -> String { let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; return f.string(from: Date()) }

    /// Un vaso por clave («pend.<id>»): la app, el widget y el reloj escriben a la vez sin pisarse. «pend» es la cola de versiones anteriores.
    static func pendiente(_ claves: [String]? = nil) -> [[String: Any]] {
        guard let ud = UserDefaults(suiteName: group) else { return [] }
        let k = claves ?? ud.dictionaryRepresentation().keys.filter { $0 == "pend" || $0.hasPrefix("pend.") }
        return k.flatMap { c -> [[String: Any]] in
            (try? JSONSerialization.jsonObject(with: Data((ud.string(forKey: c) ?? "[]").utf8))) as? [[String: Any]] ?? []
        }
    }

    /// Agua sumada fuera de la app (widget o reloj) que la app aún no recoge, de hoy
    static func pendHoy() -> Int { pendiente().filter { $0["d"] as? String == hoy() }.reduce(0) { $0 + (($1["ml"] as? NSNumber)?.intValue ?? 0) } }

    /// Misma cola que el botón de agua del widget: la app la recoge al abrirse (takeWater)
    static func sumarPendiente(_ d: String, _ ml: Int) {
        if let j = try? JSONSerialization.data(withJSONObject: [["d": d, "ml": ml]]) { UserDefaults(suiteName: group)?.set(String(data: j, encoding: .utf8), forKey: "pend." + UUID().uuidString) }
    }

    /// Ejercicio medido por el Apple Watch: {op: ini|pau|seg|fin, a: actividad}. Responde {relojes}; los datos llegan con el evento «vivo»
    @objc func ejReloj(_ call: CAPPluginCall) {
        let op = call.getString("op") ?? "", w = WCSession.default
        guard WCSession.isSupported(), w.activationState == .activated, w.isPaired, w.isWatchAppInstalled else { call.resolve(["relojes": 0]); return }
        guard op == "ini" else {
            w.sendMessage(["ej": op], replyHandler: nil, errorHandler: nil)
            call.resolve(["relojes": 1]); return
        }
        let c = HKWorkoutConfiguration()
        c.activityType = ["trotar": .running, "bici": .cycling, "fuerza": .traditionalStrengthTraining][call.getString("a") ?? ""] ?? HKWorkoutActivityType.walking
        Mover.shared.hs.startWatchApp(with: c) { ok, _ in call.resolve(["relojes": ok ? 1 : 0]) } // abre MokiFit en el reloj
    }
    func avisarVivo(_ j: String) { notifyListeners("vivo", data: ["j": j]) }

    func avisarAgua() { notifyListeners("agua", data: [:]) }
}

/// Puente con la app del Apple Watch: le manda los datos de los widgets (y la imagen de Moki cuando cambia)
/// y recibe el agua que se suma en el reloj, que entra a la misma cola del widget de agua.
final class RelojPuente: NSObject, WCSessionDelegate {
    static let shared = RelojPuente()
    weak var plugin: MokiWidgetsPlugin?

    func activar() {
        guard WCSession.isSupported(), WCSession.default.delegate == nil else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    /// Datos para el reloj. Sin bienvenida terminada van valores por defecto: el reloj muestra el agua y el botón igual
    func contexto() -> String {
        let ud = UserDefaults(suiteName: MokiWidgetsPlugin.group)
        var d = (try? JSONSerialization.jsonObject(with: Data((ud?.string(forKey: "data") ?? "{}").utf8))) as? [String: Any] ?? [:]
        d["pend"] = MokiWidgetsPlugin.pendHoy()
        if d["d"] as? String != MokiWidgetsPlugin.hoy() { d["d"] = MokiWidgetsPlugin.hoy(); d["kcal"] = 0; d["water"] = 0; d["steps"] = nil } // la app no se ha abierto hoy: día nuevo en cero
        if d["waterGoal"] == nil { d["waterGoal"] = 2000 }
        if d["w1"] == nil { d["w1"] = 250 }
        d["ts"] = Date().timeIntervalSince1970 // siempre distinto: el sistema no descarta un contexto repetido
        let j = (try? JSONSerialization.data(withJSONObject: d)) ?? Data("{}".utf8)
        return String(data: j, encoding: .utf8) ?? "{}"
    }

    func enviar() {
        guard WCSession.isSupported() else { return }
        let w = WCSession.default
        guard w.activationState == .activated else { activar(); return }
        // reloj sin la app: al reinstalarla se vuelve a mandar la imagen de Moki
        guard w.isPaired, w.isWatchAppInstalled else { UserDefaults.standard.removeObject(forKey: "mokiReloj"); return }
        try? w.updateApplicationContext(["data": contexto()])
        // Moki: solo cuando la imagen cambió (o el reloj aún no la tiene)
        guard let dir = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: MokiWidgetsPlugin.group) else { return }
        let f = dir.appendingPathComponent("moki.png")
        guard let fecha = (try? FileManager.default.attributesOfItem(atPath: f.path))?[.modificationDate] as? Date else { return }
        let marca = "\(fecha.timeIntervalSince1970)"
        if UserDefaults.standard.string(forKey: "mokiReloj") == marca { return }
        let copia = FileManager.default.temporaryDirectory.appendingPathComponent("moki-\(marca).png")
        try? FileManager.default.copyItem(at: f, to: copia)
        w.outstandingFileTransfers.forEach { $0.cancel() }
        w.transferFile(copia, metadata: nil)
        UserDefaults.standard.set(marca, forKey: "mokiReloj")
    }

    func session(_ s: WCSession, activationDidCompleteWith st: WCSessionActivationState, error: Error?) {
        if st == .activated { DispatchQueue.main.async { self.enviar() } }
    }
    func sessionDidBecomeInactive(_ s: WCSession) {}
    func sessionDidDeactivate(_ s: WCSession) { s.activate() } // cambió de reloj
    func sessionWatchStateDidChange(_ s: WCSession) { DispatchQueue.main.async { self.enviar() } } // recién instalada en el reloj
    /// Imagen de Moki enviada: se borra la copia temporal; si falló, se reintenta en el próximo envío
    func session(_ s: WCSession, didFinish f: WCSessionFileTransfer, error: Error?) {
        try? FileManager.default.removeItem(at: f.file.fileURL)
        if error != nil { UserDefaults.standard.removeObject(forKey: "mokiReloj") }
    }
    func sessionReachabilityDidChange(_ s: WCSession) { if s.isReachable { DispatchQueue.main.async { self.enviar() } } }
    /// El reloj pide los datos al abrirse (despierta al iPhone en segundo plano) y los recibe en la respuesta
    func session(_ s: WCSession, didReceiveMessage m: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
        DispatchQueue.main.async { replyHandler(["data": self.contexto()]); self.enviar() }
    }

    /// Pulso y calorías del ejercicio en curso: van directo a la pantalla, no se guardan aquí
    func session(_ s: WCSession, didReceiveMessage m: [String: Any]) {
        guard let j = m["vivo"] as? String, j.count < 500 else { return }
        DispatchQueue.main.async { self.plugin?.avisarVivo(j) }
    }

    func session(_ s: WCSession, didReceiveUserInfo info: [String: Any] = [:]) {
        guard let ml = (info["agua"] as? NSNumber)?.intValue, ml > 0, ml <= 5000 else { return }
        DispatchQueue.main.async {
            MokiWidgetsPlugin.sumarPendiente(info["d"] as? String ?? MokiWidgetsPlugin.hoy(), ml)
            WidgetCenter.shared.reloadAllTimelines()
            self.enviar()
            self.plugin?.avisarAgua() // si la app está abierta la recoge al instante
        }
    }
}

/// Alerta de movimiento en iPhone. iOS no deja vigilar al usuario sin parar: Apple Salud despierta la app cuando hay pasos nuevos (máximo una vez por hora)
/// y cada vez se corre el aviso al tiempo elegido (45, 60 o 75 min) después del último movimiento (1 h de entrega + margen). Si no llegan pasos, el aviso suena.
/// Máximo 3 avisos seguidos sin moverse, solo dentro del horario despierto. Las siestas no se pueden detectar: se pausan desde la app.
final class Mover {
    static let shared = Mover()
    let hs = HKHealthStore(), pasos = HKQuantityType.quantityType(forIdentifier: .stepCount)!
    private let ids = ["500", "501", "502"]
    private var obs: HKObserverQuery?
    private var cfg: [String: Any]? { UserDefaults.standard.dictionary(forKey: "mokiMover") }

    private var primera = true

    /// Sin la entrega en segundo plano los avisos serían falsos (nadie los correría al caminar): en ese caso no se enciende
    func encender(_ c: [String: Any], _ hecho: @escaping (Bool) -> Void) {
        hs.enableBackgroundDelivery(for: pasos, frequency: .hourly) { ok, _ in
            DispatchQueue.main.async {
                guard ok else { self.apagar(); hecho(false); return }
                UserDefaults.standard.set(c, forKey: "mokiMover")
                if self.obs == nil { self.arrancar() } else { self.programar(false) {} }
                hecho(true)
            }
        }
    }

    func apagar() {
        UserDefaults.standard.removeObject(forKey: "mokiMover")
        if let q = obs { hs.stop(q); obs = nil }
        hs.disableBackgroundDelivery(for: pasos) { _, _ in }
        UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: ids)
    }

    /// Se llama también al abrir la app en segundo plano (AppDelegate): sin el observador, Salud deja de avisar
    func arrancar() {
        guard cfg != nil, obs == nil, HKHealthStore.isHealthDataAvailable() else { return }
        let q = HKObserverQuery(sampleType: pasos, predicate: nil) { [weak self] consulta, listo, error in
            DispatchQueue.main.async {
                guard let self = self else { listo(); return }
                guard error == nil else { if self.obs === consulta { self.obs = nil }; listo(); return } // se vuelve a crear al abrir la app
                // la primera llamada es del arranque, no de pasos nuevos; salvo en segundo plano: ahí fue Salud quien abrió la app por pasos nuevos
                let nuevos = !self.primera || UIApplication.shared.applicationState == .background
                self.primera = false
                self.programar(nuevos, listo)
            }
        }
        primera = true
        obs = q
        hs.execute(q)
    }

    private func programar(_ nuevos: Bool, _ listo: @escaping () -> Void) {
        guard let c = cfg else { listo(); return }
        // 20 pasos o más: levantarse de verdad, no acomodarse en la silla
        let p = HKQuery.predicateForQuantitySamples(with: .greaterThanOrEqualTo, quantity: HKQuantity(unit: .count(), doubleValue: 20))
        let q = HKSampleQuery(sampleType: pasos, predicate: p, limit: 1, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)]) { _, r, error in
          DispatchQueue.main.async {
            guard self.cfg != nil else { listo(); return } // la apagaron mientras se consultaba
            // Con el iPhone bloqueado Salud no se puede leer: si despertó la app por pasos nuevos, el movimiento es de ahora
            let bloqueado = (error as? HKError)?.code == .errorDatabaseInaccessible
            if bloqueado && !nuevos { listo(); return } // sin datos nuevos, los avisos quedan como estaban
            let centro = UNUserNotificationCenter.current()
            centro.removePendingNotificationRequests(withIdentifiers: self.ids)
            guard let ultimo = r?.first?.endDate ?? (bloqueado ? Date() : nil) else { listo(); return }
            let desde = c["desde"] as? Int ?? 480, hasta = c["hasta"] as? Int ?? 1260, pausa = Date(timeIntervalSince1970: (c["pausa"] as? Double ?? 0) / 1000)
            guard let inicio = Self.inicioVentana(desde, hasta) else { listo(); return }
            let base = max(ultimo, inicio, pausa), espera = TimeInterval(max(c["min"] as? Int ?? 75, 45) * 60) // Salud entrega los pasos hasta 1 h tarde: menos de 45 min daría avisos falsos
            for (i, id) in self.ids.enumerated() {
                let t = base.addingTimeInterval(espera * Double(i + 1))
                guard t.timeIntervalSinceNow > 30, Self.enVentana(t, desde, hasta) else { continue }
                let n = UNMutableNotificationContent()
                n.title = c["titulo"] as? String ?? ""; n.body = c["cuerpo"] as? String ?? ""; n.sound = .default // sin sonido, iOS no vibra
                centro.add(UNNotificationRequest(identifier: id, content: n, trigger: UNTimeIntervalNotificationTrigger(timeInterval: t.timeIntervalSinceNow, repeats: false)))
            }
            listo()
          }
        }
        hs.execute(q)
    }

    static func enVentana(_ d: Date, _ a: Int, _ b: Int) -> Bool {
        let k = Calendar.current.dateComponents([.hour, .minute], from: d), m = (k.hour ?? 0) * 60 + (k.minute ?? 0)
        return a <= b ? m >= a && m < b : m >= a || m < b
    }

    /// Inicio de la jornada en curso, o el próximo si falta menos de 2 h (ya se levantó); nil en horario de sueño
    static func inicioVentana(_ a: Int, _ b: Int) -> Date? {
        let h = Date(), c = Calendar.current
        guard let i = c.date(bySettingHour: a / 60, minute: a % 60, second: 0, of: h) else { return nil }
        if !enVentana(h, a, b) { let f = i.timeIntervalSince(h); return f > 0 && f < 7200 ? i : nil }
        return i <= h ? i : c.date(byAdding: .day, value: -1, to: i)
    }
}

/// Registra el puente al arrancar (los plugins propios de la app no se descubren solos)
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MokiWidgetsPlugin())
        bridge?.registerPluginInstance(MokiPasosPlugin())
    }
}
