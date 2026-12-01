import XCTest
@testable import MenuStats

final class AppEnergyLogTests: XCTestCase {
    private let safari = AppEnergyLog.App(name: "Safari", iconPath: "/Applications/Safari.app")
    private let xcode = AppEnergyLog.App(name: "Xcode", iconPath: "/Applications/Xcode.app")
    /// A 60 Wh battery.
    private let capacity = 60.0 * 3600

    func testWindowsAndBatteryShare() {
        let log = AppEnergyLog(file: nil)
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        // 20 hours ago, on battery: Xcode used 6 Wh (10% of the battery).
        log.add(["/Applications/Xcode.app": (xcode, 6 * 3600)], minutes: 1, onBattery: true, batteryCapacity: capacity,
                at: now.addingTimeInterval(-20 * 3600))
        // 1 hour ago, on battery: Safari 3 Wh (5%); 30 minutes ago, plugged in: Safari 30 Wh (no battery).
        log.add(["/Applications/Safari.app": (safari, 3 * 3600)], minutes: 1, onBattery: true, batteryCapacity: capacity,
                at: now.addingTimeInterval(-3600))
        log.add(["/Applications/Safari.app": (safari, 30 * 3600)], minutes: 1, onBattery: false, batteryCapacity: capacity,
                at: now.addingTimeInterval(-1800))

        let five = log.summary(hours: 5, now: now)
        XCTAssertEqual(five.apps.map(\.name), ["Safari"])
        XCTAssertEqual(five.apps[0].battery, 0.05, accuracy: 1e-9, "only the energy used on battery counts as battery")
        XCTAssertEqual(five.apps[0].energy, 33 * 3600, accuracy: 1e-6)
        XCTAssertEqual(five.minutesOnBattery, 1)

        let day = log.summary(hours: 24, now: now)
        XCTAssertEqual(day.apps.map(\.name), ["Xcode", "Safari"], "ordered by the battery they used")
        XCTAssertEqual(day.apps[0].battery, 0.1, accuracy: 1e-9)
    }

    func testSameSlotAddsUpAndOldDataGoes() {
        let log = AppEnergyLog(file: nil)
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        log.add(["proc:node": (AppEnergyLog.App(name: "node", iconPath: ""), 100)], minutes: 1, onBattery: false,
                batteryCapacity: nil, at: now.addingTimeInterval(-30 * 3600))
        log.add(["proc:node": (AppEnergyLog.App(name: "node", iconPath: ""), 100)], minutes: 1, onBattery: false,
                batteryCapacity: nil, at: now)
        log.add(["proc:node": (AppEnergyLog.App(name: "node", iconPath: ""), 50)], minutes: 1, onBattery: false,
                batteryCapacity: nil, at: now.addingTimeInterval(60))
        XCTAssertEqual(log.slots.count, 1, "data older than 24 hours is dropped")
        XCTAssertEqual(log.summary(hours: 5, now: now.addingTimeInterval(60)).apps.first?.energy, 150)
    }

    func testSavedAndLoadedBack() throws {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("app-energy-\(UUID()).json")
        defer { try? FileManager.default.removeItem(at: file) }
        let log = AppEnergyLog(file: file)
        log.add(["/Applications/Safari.app": (safari, 7200)], minutes: 1, onBattery: true, batteryCapacity: capacity, at: Date())
        log.save()
        let expectation = expectation(description: "saved")
        DispatchQueue.global().asyncAfter(deadline: .now() + 0.5) { expectation.fulfill() }
        wait(for: [expectation], timeout: 2)
        let loaded = AppEnergyLog(file: file)
        XCTAssertEqual(loaded.summary(hours: 5).apps.first?.name, "Safari")
        XCTAssertEqual(loaded.summary(hours: 5).apps.first?.energy, 7200)
    }

    func testFormatting() {
        XCTAssertEqual(AppEnergyFormat.percent(0.042), "4,2%")
        XCTAssertEqual(AppEnergyFormat.percent(0.0004), "<0,1%")
        XCTAssertEqual(AppEnergyFormat.percent(0.25), "25%")
        XCTAssertEqual(AppEnergyFormat.energy(3600 * 1.3), "1,3 Wh")
        XCTAssertEqual(AppEnergyFormat.energy(162), "45 mWh")
        XCTAssertEqual(AppEnergyFormat.minutes(45), "45 min")
        XCTAssertEqual(AppEnergyFormat.minutes(125), "2 h 5 min")
        XCTAssertEqual(AppEnergyFormat.minutes(120), "2 h")
    }
}
