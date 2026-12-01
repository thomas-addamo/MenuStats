import Foundation

/// How much energy each app used over the last hours, and how much of the battery that was.
///
/// Once a minute every process's energy counter (the one Activity Monitor uses, in nanojoules) is read. The counters
/// only grow, so the difference between two readings is exactly what the process used in that minute, however
/// briefly it worked. Energy used without the power adapter is also counted as a share of a full battery.
/// Kept in 5-minute slots for 24 hours, in ~/Library/Application Support/MenuStats/app-energy.json.
final class AppEnergyLog: ObservableObject {
    struct App: Codable, Equatable {
        var name: String
        var iconPath: String
    }

    /// One app in one 5-minute slot.
    struct Usage: Codable, Equatable {
        /// Joules, plugged in or not.
        var energy: Double = 0
        /// Fraction of a full battery used while on battery.
        var battery: Double = 0
    }

    struct Slot: Codable, Equatable {
        /// Start, in minutes since 1970.
        var minute: Int
        var apps: [String: Usage]
        /// Minutes recorded in this slot, and how many of them without the power adapter.
        var minutes: Int = 0
        var minutesOnBattery: Int = 0
    }

    /// One row of the list: an app's total over the chosen window.
    struct Total: Identifiable, Equatable {
        var id: String
        var name: String
        var iconPath: String
        var energy: Double
        var battery: Double
    }

    struct Summary: Equatable {
        var apps: [Total]
        /// When the recorded data in the window begins (later than the window's start if MenuStats wasn't running).
        var since: Date?
        var minutesOnBattery: Int
        var minutes: Int
    }

    static let slotMinutes = 5
    static let keepHours = 24
    /// Joules per minute below which a process isn't kept.
    static let minimumEnergy = 0.5

    @Published private(set) var slots: [Slot] = []
    private(set) var apps: [String: App] = [:]

    private let reader = ProcessReader()
    private let queue = DispatchQueue(label: "MenuStats.appEnergy", qos: .utility)
    private var lastRecord = -Double.infinity
    private var lastSave = Date.distantPast
    private let file: URL?

    init(file: URL? = AppEnergyLog.defaultFile) {
        self.file = file
        load()
    }

    static var defaultFile: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("MenuStats", isDirectory: true).appendingPathComponent("app-energy.json")
    }

    // MARK: Recording

    /// Called on every sample; reads the counters once a minute. `onBattery` and the battery's full energy (joules)
    /// come from the snapshot.
    func tick(onBattery: Bool, batteryCapacity: Double?) {
        let now = uptimeSeconds()
        guard now - lastRecord >= 59 else { return }
        let first = lastRecord == -Double.infinity
        lastRecord = now
        queue.async { [weak self] in
            guard let self else { return }
            // Power is the energy since the previous reading divided by the time: back to joules.
            let processes = reader.sample()
            let elapsed = reader.lastElapsed
            guard !first, elapsed > 0 else { return } // the first reading only sets the counters
            var used: [String: (App, Double)] = [:]
            for group in ProcessGrouping.groups(processes, byApp: true) where group.power > 0 {
                let key = Self.key(for: group)
                let energy = group.power * elapsed
                // Under ~8 mW: the dozens of idle daemons, which would only make the file big.
                guard energy >= Self.minimumEnergy * elapsed / 60 else { continue }
                used[key] = (App(name: group.name, iconPath: group.iconPath), (used[key]?.1 ?? 0) + energy)
            }
            DispatchQueue.main.async {
                self.add(used, minutes: max(Int((elapsed / 60).rounded()), 1), onBattery: onBattery,
                         batteryCapacity: batteryCapacity, at: Date())
            }
        }
    }

    /// The same app across restarts: its bundle, or the executable's name (process ids change).
    static func key(for group: ProcessGroup) -> String {
        group.id.hasPrefix("pid:") ? "proc:" + group.name : group.id
    }

    func add(_ used: [String: (App, Double)], minutes: Int, onBattery: Bool, batteryCapacity: Double?, at date: Date) {
        let minute = Int(date.timeIntervalSince1970 / 60) / Self.slotMinutes * Self.slotMinutes
        if slots.last?.minute != minute { slots.append(Slot(minute: minute, apps: [:])) }
        var slot = slots.removeLast()
        slot.minutes += minutes
        if onBattery { slot.minutesOnBattery += minutes }
        for (key, (app, energy)) in used {
            apps[key] = app
            var usage = slot.apps[key] ?? Usage()
            usage.energy += energy
            if onBattery, let batteryCapacity, batteryCapacity > 0 { usage.battery += energy / batteryCapacity }
            slot.apps[key] = usage
        }
        slots.append(slot)
        let oldest = minute - Self.keepHours * 60
        slots.removeAll { $0.minute < oldest }
        if date.timeIntervalSince(lastSave) >= 300 { save(); lastSave = date }
    }

    // MARK: Reading

    func summary(hours: Int, now: Date = Date()) -> Summary {
        let start = Int(now.timeIntervalSince1970 / 60) - hours * 60
        let window = slots.filter { $0.minute + Self.slotMinutes > start }
        var totals: [String: Usage] = [:]
        for slot in window {
            for (key, usage) in slot.apps {
                totals[key, default: Usage()].energy += usage.energy
                totals[key, default: Usage()].battery += usage.battery
            }
        }
        let rows = totals.map { key, usage in
            Total(id: key, name: apps[key]?.name ?? key, iconPath: apps[key]?.iconPath ?? "",
                  energy: usage.energy, battery: usage.battery)
        }
        // On battery the share of the battery decides the order; plugged in, the energy.
        .sorted { ($0.battery, $0.energy) > ($1.battery, $1.energy) }
        return Summary(apps: rows,
                       since: window.first.map { Date(timeIntervalSince1970: TimeInterval(max($0.minute, start) * 60)) },
                       minutesOnBattery: window.reduce(0) { $0 + $1.minutesOnBattery },
                       minutes: window.reduce(0) { $0 + $1.minutes })
    }

    // MARK: Storage

    private struct Stored: Codable {
        var slots: [Slot]
        var apps: [String: App]
    }

    private func load() {
        guard let file, let data = try? Data(contentsOf: file),
              let stored = try? JSONDecoder().decode(Stored.self, from: data) else { return }
        let oldest = Int(Date().timeIntervalSince1970 / 60) - Self.keepHours * 60
        slots = stored.slots.filter { $0.minute >= oldest }
        let used = Set(slots.flatMap(\.apps.keys))
        apps = stored.apps.filter { used.contains($0.key) }
    }

    func save() {
        guard let file else { return }
        let used = Set(slots.flatMap(\.apps.keys))
        let stored = Stored(slots: slots, apps: apps.filter { used.contains($0.key) })
        queue.async {
            guard let data = try? JSONEncoder().encode(stored) else { return }
            try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
            try? data.write(to: file, options: .atomic)
        }
    }
}
