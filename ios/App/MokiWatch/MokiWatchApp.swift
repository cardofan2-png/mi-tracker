import SwiftUI
import CoreMotion
import WatchConnectivity
import HealthKit

// App del Apple Watch: Moki, calorías que quedan, pasos y agua de hoy, y botón para sumar un vaso.
// Muestra lo mismo que los widgets del iPhone (el iPhone lo manda ya calculado y traducido).
// Colores de la marca: morado #5B3DF5, lila #CFC6FF, naranja #FF8A5B.

func hex(_ h: UInt32) -> Color { Color(red: Double(h >> 16 & 0xFF) / 255, green: Double(h >> 8 & 0xFF) / 255, blue: Double(h & 0xFF) / 255) }
let morado = hex(0x5B3DF5), lila = hex(0xCFC6FF), naranja = hex(0xFF8A5B)

@main
struct MokiWatchApp: App {
    @WKApplicationDelegateAdaptor(Delegado.self) var delegado
    @StateObject private var m = Modelo.shared
    @StateObject private var ej = Ejercicio.shared
    var body: some Scene { WindowGroup { if ej.visible { VistaEjercicio().environmentObject(m).environmentObject(ej) } else { Vista().environmentObject(m) } } }
}

struct Vista: View {
    @EnvironmentObject var m: Modelo
    @Environment(\.scenePhase) var fase
    var body: some View {
        ScrollView {
            VStack(spacing: 4) {
                Group { if let i = m.moki { Image(uiImage: i).resizable() } else { Image("moki").resizable() } }
                    .scaledToFit().frame(width: 64, height: 64).accessibilityLabel("Moki")
                if m.listo {
                    VStack(spacing: 0) {
                        Text(m.num(abs(m.quedan))).font(.system(.largeTitle, design: .rounded).bold()).lineLimit(1).minimumScaleFactor(0.5)
                        Text(m.etiquetaKcal).font(.footnote).foregroundStyle(lila)
                    }.accessibilityElement(children: .combine)
                } else {
                    Text("MokiFit").font(.title3.bold()).foregroundStyle(naranja)
                }
                // los pasos salen del sensor del reloj y del iPhone: se ve el mayor, nunca la suma
                Text(m.lineaPasos("—")).font(.body.bold()).padding(.top, 6)
                    .accessibilityLabel(m.lineaPasos(m.tx("sin datos", "no data", "sem dados")))
                if m.pasosSinPedir {
                    Button(m.tx("Ver pasos", "Show steps", "Ver passos")) { m.contarPasos(pide: true) }
                        .buttonStyle(.bordered).controlSize(.small).tint(lila)
                        .accessibilityHint(m.tx("Pide permiso para contar los pasos con el reloj", "Asks for permission to count steps with the watch", "Pede permissão para contar os passos com o relógio"))
                } else if m.pasosNegados {
                    Text(m.tx("Para contar con el reloj: Ajustes › Privacidad › Movimiento", "To count with the watch: Settings › Privacy › Motion", "Para contar com o relógio: Ajustes › Privacidade › Movimento"))
                        .font(.caption2).foregroundStyle(lila).multilineTextAlignment(.center)
                }
                // el agua funciona siempre, aunque el iPhone no haya mandado datos ni se haya hecho la bienvenida
                Text("\(m.t("agua", m.tx("Agua", "Water", "Água")))  \(m.litros(m.agua)) / \(m.litros(m.metaAgua)) L")
                    .font(.body.bold()).padding(.top, 6)
                Button("+\(m.vaso) ml") { m.sumarAgua() }
                    .buttonStyle(.borderedProminent).tint(morado).padding(.top, 4)
                    .accessibilityLabel(m.tx("Sumar \(m.vaso) ml de agua", "Add \(m.vaso) ml of water", "Adicionar \(m.vaso) ml de água"))
                if !m.listo {
                    Text(m.tx("Completa tu perfil en el iPhone para ver tus calorías", "Finish your profile on your iPhone to see your calories", "Complete seu perfil no iPhone para ver suas calorias"))
                        .font(.caption2).foregroundStyle(lila).multilineTextAlignment(.center).padding(.top, 6)
                }
            }
            .multilineTextAlignment(.center) // con letra grande las líneas se parten: siguen centradas
        }
        // al volver a la app (o pasada la medianoche) se repinta y se piden datos frescos
        .onChange(of: fase, initial: true) { _, f in
            if f == .active { m.pedir(); m.contarPasos(); m.objectWillChange.send() } else if f == .background { m.pararPasos() }
        }
    }
}

final class Modelo: NSObject, ObservableObject, WCSessionDelegate {
    static let shared = Modelo()
    @Published var d: [String: Any] = [:]
    @Published var moki: UIImage?
    let ud = UserDefaults.standard
    var archivo: URL { FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("moki.png") }

    override init() {
        super.init()
        cargar(ud.string(forKey: "data") ?? "{}")
        moki = UIImage(contentsOfFile: archivo.path)
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
        // cambió el día con la app abierta: los pasos arrancan otra vez desde la medianoche
        NotificationCenter.default.addObserver(forName: .NSCalendarDayChanged, object: nil, queue: .main) { _ in
            if self.ped != nil { self.contarPasos() }
            self.objectWillChange.send()
        }
    }

    func cargar(_ s: String) { d = (try? JSONSerialization.jsonObject(with: Data(s.utf8))) as? [String: Any] ?? [:] }

    // ---------- Datos del día (mismas reglas que los widgets) ----------
    func n(_ k: String, _ def: Int = 0) -> Int { (d[k] as? NSNumber)?.intValue ?? def }
    var lang: String { d["lang"] as? String ?? String((Locale.preferredLanguages.first ?? "es").prefix(2)) }
    func tx(_ es: String, _ en: String, _ pt: String) -> String { lang == "en" ? en : lang == "pt" ? pt : es }
    func t(_ k: String, _ def: String) -> String { (d["t"] as? [String: Any])?[k] as? String ?? def }
    func hoy() -> String { let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; return f.string(from: Date()) }
    // comidas y agua son del día en que el iPhone los mandó; pasada la medianoche arrancan en cero
    var esHoy: Bool { d["d"] as? String == hoy() }
    var listo: Bool { d["onb"] as? Bool ?? false }
    var quedan: Int { n("kcalGoal") - (esHoy ? n("kcal") : 0) }
    var etiquetaKcal: String { quedan < 0 ? t("over", tx("kcal de más", "kcal over", "kcal a mais")) : t("left", tx("kcal restantes", "kcal left", "kcal restantes")) }
    /// agua sumada en el reloj que aún va en camino al iPhone (al llegar, el iPhone la incluye en "pend")
    var extra: Int {
        guard WCSession.isSupported() else { return 0 }
        return WCSession.default.outstandingUserInfoTransfers.reduce(0) { a, t in
            t.userInfo["d"] as? String == hoy() ? a + ((t.userInfo["agua"] as? NSNumber)?.intValue ?? 0) : a }
    }
    /// agua del iPhone + la sumada en widgets/reloj que la app aún no recoge + la del reloj aún sin confirmar
    var agua: Int { (esHoy ? n("water") + n("pend") : 0) + extra }
    var metaAgua: Int { n("waterGoal", 2000) }
    var vaso: Int { n("w1", 250) }

    func num(_ v: Int) -> String {
        let f = NumberFormatter(); f.numberStyle = .decimal; f.locale = Locale(identifier: lang == "en" ? "en_US" : "es_CO")
        return f.string(from: NSNumber(value: v)) ?? "\(v)"
    }
    func litros(_ ml: Int) -> String {
        var x = String(format: "%.2f", Double(ml) / 1000)
        while x.hasSuffix("0") { x.removeLast() }
        if x.hasSuffix(".") { x.removeLast() }
        return lang == "en" ? x : x.replacingOccurrences(of: ".", with: ",")
    }

    // ---------- Pasos de hoy (sensor del reloj; no se guardan ni se envían) ----------
    private var ped: CMPedometer? // solo se toca en el hilo principal
    private var diaPed = Date.distantPast
    @Published var pasosReloj: (dia: Date, n: Int)?
    var pasosSinPedir: Bool { CMPedometer.isStepCountingAvailable() && CMPedometer.authorizationStatus() == .notDetermined }
    var pasosNegados: Bool { CMPedometer.isStepCountingAvailable() && [.denied, .restricted].contains(CMPedometer.authorizationStatus()) }
    /// El mayor entre el reloj y lo que muestra el iPhone (Salud ya une los dos: sumarlos contaría doble). nil = aún sin datos de hoy
    var pasos: Int? {
        let r = pasosReloj.flatMap { $0.dia == Calendar.current.startOfDay(for: Date()) ? $0.n : nil }
        let i = esHoy ? (d["steps"] as? NSNumber)?.intValue : nil
        return [r, i].compactMap { $0 }.max()
    }
    func lineaPasos(_ vacio: String) -> String {
        let e = t("pasos", tx("Pasos", "Steps", "Passos")) // el iPhone la manda en minúscula
        return e.prefix(1).uppercased() + String(e.dropFirst()) + "  " + (pasos.map { num($0) } ?? vacio)
    }

    /// Cuenta desde la medianoche. El permiso solo se pide con el botón (pide); al abrir la app nunca se pide solo
    func contarPasos(pide: Bool = false) {
        guard CMPedometer.isStepCountingAvailable(), pide || CMPedometer.authorizationStatus() == .authorized else { return }
        let dia = Calendar.current.startOfDay(for: Date())
        if ped != nil && diaPed == dia { return } // ya está contando
        ped?.stopUpdates()
        let p = CMPedometer()
        ped = p; diaPed = dia
        // la consulta da el total al instante (y la primera vez lanza la ventana de permiso); luego llegan los pasos en vivo
        p.queryPedometerData(from: dia, to: Date()) { r, _ in
            let n = r?.numberOfSteps.intValue
            DispatchQueue.main.async {
                guard self.ped === p else { return } // se paró o cambió el día mientras tanto
                guard CMPedometer.authorizationStatus() == .authorized else { self.ped = nil; self.objectWillChange.send(); return }
                if let n = n { self.pasosReloj = (dia, n) } else { self.objectWillChange.send() }
                p.startUpdates(from: dia) { r, _ in
                    guard let n = r?.numberOfSteps.intValue else { return }
                    DispatchQueue.main.async { if self.ped === p { self.pasosReloj = (dia, n) } }
                }
            }
        }
    }

    func pararPasos() { ped?.stopUpdates(); ped = nil }

    // ---------- Agua desde el reloj ----------
    /// Se ve de inmediato y viaja al iPhone en cola (llega aunque el iPhone esté lejos o la app cerrada).
    func sumarAgua() {
        let ml = vaso
        if WCSession.isSupported() { WCSession.default.transferUserInfo(["agua": ml, "d": hoy()]) }
        objectWillChange.send()
    }

    // ---------- Conexión con el iPhone ----------
    func session(_ s: WCSession, activationDidCompleteWith st: WCSessionActivationState, error: Error?) {
        if let c = s.receivedApplicationContext["data"] as? String { DispatchQueue.main.async { self.nuevo(c) } }
        if st == .activated { DispatchQueue.main.async { self.pedir() } }
    }

    /// Órdenes del iPhone sobre el ejercicio: pau, seg o fin
    func session(_ s: WCSession, didReceiveMessage m: [String: Any]) {
        guard let op = m["ej"] as? String else { return }
        DispatchQueue.main.async { Ejercicio.shared.orden(op) }
    }

    func sessionReachabilityDidChange(_ s: WCSession) { if s.isReachable { DispatchQueue.main.async { self.pedir() } } }

    /// Pide los datos al iPhone si está a mano; la respuesta trae el mismo JSON que el contexto
    func pedir() {
        guard WCSession.isSupported() else { return }
        let s = WCSession.default
        guard s.activationState == .activated, s.isReachable else { return }
        s.sendMessage(["pedir": 1], replyHandler: { r in
            if let c = r["data"] as? String { DispatchQueue.main.async { self.nuevo(c) } }
        }, errorHandler: nil)
    }

    /// Un vaso terminó de llegar al iPhone: se repinta (deja de contar como pendiente)
    func session(_ s: WCSession, didFinish t: WCSessionUserInfoTransfer, error: Error?) { DispatchQueue.main.async { self.objectWillChange.send() } }

    func session(_ s: WCSession, didReceiveApplicationContext ctx: [String: Any]) {
        guard let c = ctx["data"] as? String else { return }
        DispatchQueue.main.async { self.nuevo(c) }
    }

    /// Datos nuevos del iPhone: ya incluyen el agua que el reloj le mandó (si no queda nada en cola).
    func nuevo(_ c: String) {
        ud.set(c, forKey: "data")
        cargar(c)
    }

    func session(_ s: WCSession, didReceive file: WCSessionFile) {
        // el archivo se borra al salir de este método: se copia ya
        try? FileManager.default.removeItem(at: archivo)
        try? FileManager.default.copyItem(at: file.fileURL, to: archivo)
        let img = UIImage(contentsOfFile: archivo.path)
        DispatchQueue.main.async { self.moki = img }
    }
}

// ---------- Ejercicio en vivo ----------
/// El iPhone abre esta app al empezar un ejercicio (HKHealthStore.startWatchApp)
final class Delegado: NSObject, WKApplicationDelegate {
    func handle(_ c: HKWorkoutConfiguration) { DispatchQueue.main.async { Ejercicio.shared.empezar(c) } }
    /// La app se cerró a mitad de un ejercicio: se retoma donde iba
    func handleActiveWorkoutRecovery() { DispatchQueue.main.async { Ejercicio.shared.retomar() } }
}

/// Mide pulso y calorías activas con HealthKit y los manda al iPhone cada 2 segundos. El iPhone lleva el registro en MokiFit;
/// el entrenamiento queda también en Salud (para los anillos) y MokiFit no lo cuenta dos veces.
final class Ejercicio: NSObject, ObservableObject, HKWorkoutSessionDelegate, HKLiveWorkoutBuilderDelegate {
    static let shared = Ejercicio()
    static let limite: TimeInterval = 4 * 3600 // igual que el cronómetro del iPhone: un ejercicio olvidado no gasta la batería
    @Published var visible = false
    @Published var pausa = false
    @Published var fallo = false
    @Published var pulso = 0
    @Published var kcal = 0.0
    @Published var segundos: TimeInterval = 0
    private let hs = HKHealthStore()
    private let fc = HKQuantityType(.heartRate), en = HKQuantityType(.activeEnergyBurned)
    private var ses: HKWorkoutSession?, con: HKLiveWorkoutBuilder?, reloj: Timer?
    private var id = "", inicio = Date(), pulsoT = Date.distantPast, pidiendo = false, hayKcal = false

    func empezar(_ c: HKWorkoutConfiguration) {
        guard HKHealthStore.isHealthDataAvailable(), ses == nil, !pidiendo else { return }
        visible = true; fallo = false; pidiendo = true
        hs.requestAuthorization(toShare: [.workoutType()], read: [fc, en]) { ok, _ in
            DispatchQueue.main.async {
                guard self.pidiendo else { return } // «Terminar» llegó antes
                self.pidiendo = false
                guard ok, self.hs.authorizationStatus(for: .workoutType()) == .sharingAuthorized, let s = try? HKWorkoutSession(healthStore: self.hs, configuration: c) else { self.fallo = true; return }
                let ya = Date()
                self.enganchar(s, c, ya)
                s.startActivity(with: ya)
                self.con?.beginCollection(withStart: ya) { _, _ in }
            }
        }
    }

    private func enganchar(_ s: HKWorkoutSession, _ c: HKWorkoutConfiguration, _ desde: Date) {
        let b = s.associatedWorkoutBuilder()
        b.dataSource = HKLiveWorkoutDataSource(healthStore: hs, workoutConfiguration: c)
        s.delegate = self; b.delegate = self
        ses = s; con = b; inicio = desde; id = "a\(Int(desde.timeIntervalSince1970))"
        pulso = 0; kcal = 0; hayKcal = false; segundos = 0; pausa = s.state == .paused
        reloj?.invalidate()
        reloj = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { _ in self.latido() }
    }

    func retomar() {
        guard ses == nil else { return }
        hs.recoverActiveWorkoutSession { s, _ in
            DispatchQueue.main.async {
                guard let s = s, self.ses == nil else { return }
                self.visible = true; self.fallo = false
                self.enganchar(s, s.workoutConfiguration, s.startDate ?? Date())
            }
        }
    }

    func orden(_ op: String) {
        if op == "fin" { terminar() } else if op == "pau" { ses?.pause() } else if op == "seg" { ses?.resume() }
    }

    func terminar() {
        pidiendo = false
        guard let s = ses else { visible = false; return }
        s.end() // lo demás, al confirmarlo el sistema
    }

    private func latido() {
        guard let b = con else { return }
        segundos = b.elapsedTime
        if Date().timeIntervalSince(inicio) > Self.limite { terminar(); return }
        if Date().timeIntervalSince(pulsoT) > 15 { pulso = 0 } // un pulso viejo no se muestra como actual
        enviar(false)
    }

    private func enviar(_ fin: Bool) {
        var d: [String: Any] = ["i": id, "h": pulso, "b": 0, "s": Int(segundos), "p": pausa]
        if hayKcal { d["k"] = (kcal * 10).rounded() / 10 }
        if fin { d["fin"] = 1 }
        guard WCSession.isSupported(), WCSession.default.isReachable, let j = try? JSONSerialization.data(withJSONObject: d), let t = String(data: j, encoding: .utf8) else { return }
        WCSession.default.sendMessage(["vivo": t], replyHandler: nil, errorHandler: nil)
    }

    func workoutBuilder(_ b: HKLiveWorkoutBuilder, didCollectDataOf tipos: Set<HKSampleType>) {
        let p = b.statistics(for: fc)?.mostRecentQuantity()?.doubleValue(for: HKUnit.count().unitDivided(by: .minute()))
        let k = b.statistics(for: en)?.sumQuantity()?.doubleValue(for: .kilocalorie())
        DispatchQueue.main.async {
            if tipos.contains(self.fc), let p = p, p > 30, p < 240 { self.pulso = Int(p.rounded()); self.pulsoT = Date() }
            if let k = k { self.kcal = k; self.hayKcal = true }
        }
    }
    func workoutBuilderDidCollectEvent(_ b: HKLiveWorkoutBuilder) {}

    func workoutSession(_ s: HKWorkoutSession, didChangeTo a: HKWorkoutSessionState, from: HKWorkoutSessionState, date: Date) {
        DispatchQueue.main.async {
            guard s === self.ses else { return }
            self.pausa = a == .paused
            if a == .ended { self.cerrar(date) }
        }
    }
    func workoutSession(_ s: HKWorkoutSession, didFailWithError e: Error) {
        DispatchQueue.main.async { if s === self.ses { self.cerrar(Date()); self.fallo = true; self.visible = true } }
    }

    private func cerrar(_ fin: Date) {
        reloj?.invalidate(); reloj = nil
        enviar(true)
        let b = con, corto = segundos < 60 || Date().timeIntervalSince(inicio) > Self.limite // menos de un minuto, u olvidado más de 4 h: no se guarda en Salud
        ses = nil; con = nil; visible = false; pausa = false
        b?.endCollection(withEnd: fin) { _, _ in if corto { b?.discardWorkout() } else { b?.finishWorkout { _, _ in } } }
    }
}

struct VistaEjercicio: View {
    @EnvironmentObject var m: Modelo
    @EnvironmentObject var e: Ejercicio
    @State private var baila = false
    var body: some View {
        ScrollView {
            VStack(spacing: 4) {
                // Moki siempre en movimiento; quieto solo en pausa
                Group { if let i = m.moki { Image(uiImage: i).resizable() } else { Image("moki").resizable() } }
                    .scaledToFit().frame(width: 56, height: 56).accessibilityLabel("Moki")
                    .rotationEffect(.degrees(e.pausa ? 0 : baila ? 7 : -7))
                    .animation(e.pausa ? .default : .easeInOut(duration: 0.42).repeatForever(autoreverses: true), value: baila)
                    .id(e.pausa)
                    .onAppear { baila.toggle() }
                if e.fallo {
                    Text(m.tx("Este reloj no pudo medir. Revisa los permisos de MokiFit en Salud.", "This watch couldn’t measure. Check MokiFit’s permissions in Health.", "Este relógio não conseguiu medir. Verifique as permissões do MokiFit em Saúde."))
                        .font(.footnote).foregroundStyle(lila).multilineTextAlignment(.center)
                    Button(m.tx("Cerrar", "Close", "Fechar")) { e.visible = false; e.fallo = false }
                } else {
                    Text(e.pulso > 0 ? "♥ \(e.pulso)" : "♥ —").font(.system(.largeTitle, design: .rounded).bold()).lineLimit(1).minimumScaleFactor(0.5)
                        .accessibilityLabel(m.tx("Pulso", "Heart rate", "Pulso") + (e.pulso > 0 ? " \(e.pulso)" : ""))
                    Text(String(format: "%d:%02d", Int(e.segundos) / 60, Int(e.segundos) % 60) + "  ·  \(Int(e.kcal.rounded())) kcal").font(.body.bold())
                    Text(e.pausa ? m.tx("En pausa", "Paused", "Em pausa") : e.pulso > 0 ? m.tx("Midiendo tu ejercicio", "Measuring your workout", "Medindo seu exercício") : m.tx("Buscando tu pulso…", "Finding your heart rate…", "Procurando seu pulso…"))
                        .font(.footnote).foregroundStyle(lila)
                    Button(m.tx("Dejar de medir", "Stop measuring", "Parar de medir")) { e.terminar() }
                        .buttonStyle(.borderedProminent).tint(morado).padding(.top, 4)
                }
            }
            .multilineTextAlignment(.center) // con letra grande las líneas se parten: siguen centradas
        }
    }
}
