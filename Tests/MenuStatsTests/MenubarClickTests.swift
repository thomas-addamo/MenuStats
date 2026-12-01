import XCTest
@testable import MenuStats

final class MenubarClickTests: XCTestCase {
    /// The combined item: a click opens the module under the pointer, the padding goes to the nearest one.
    func testClickPicksTheModuleUnderThePointer() {
        let ranges: [(ModuleID, ClosedRange<CGFloat>)] = [(.memory, -3...70), (.disk, 70...140), (.cpu, 140...210), (.battery, 330...401)]
        XCTAssertEqual(StatusBarController.segment(at: 8, in: ranges)?.0, .memory)
        XCTAssertEqual(StatusBarController.segment(at: 93, in: ranges)?.0, .disk)
        XCTAssertEqual(StatusBarController.segment(at: 388, in: ranges)?.0, .battery)
        XCTAssertEqual(StatusBarController.segment(at: 420, in: ranges)?.0, .battery, "the padding after the last module")
        XCTAssertEqual(StatusBarController.segment(at: -10, in: ranges)?.0, .memory)
        XCTAssertNil(StatusBarController.segment(at: 10, in: []))
    }
}
