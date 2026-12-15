// macOS: swift CacheProbe.swift
// 只验证磁盘文件和版本切换。所有内容均为测试数据，不执行 JS，不下载资源。
import Foundation
import CryptoKit

let fm = FileManager.default
let root = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
try fm.createDirectory(at: root, withIntermediateDirectories: true)
defer { try? fm.removeItem(at: root) }

let entry = "main.jsbundle"
let icon = "back.png"

func digest(_ data: Data) -> String {
    Data(SHA256.hash(data: data)).base64EncodedString()
}

// 示例中的字节和预期摘要都来自同一组测试数据，生产环境必须另行验证清单来源。
struct Release {
    let id: String
    let files: [String: Data]
    let hashes: [String: String]

    init(_ id: String) {
        self.id = id
        let files = [entry: Data("bundle-\(id)".utf8), icon: Data("image-\(id)".utf8)]
        self.files = files
        self.hashes = files.mapValues(digest)
    }
}

func write(_ release: Release, to dir: URL, omitIcon: Bool = false) throws {
    try fm.createDirectory(at: dir, withIntermediateDirectories: true)
    for (name, bytes) in release.files where !omitIcon || name != icon {
        try bytes.write(to: dir.appendingPathComponent(name), options: .atomic)
    }
}

func allPresent(_ release: Release, in dir: URL) -> Bool {
    release.hashes.keys.allSatisfy { fm.fileExists(atPath: dir.appendingPathComponent($0).path) }
}

func matches(_ release: Release, in dir: URL) -> Bool {
    release.hashes.allSatisfy { name, expected in
        guard let data = try? Data(contentsOf: dir.appendingPathComponent(name)) else { return false }
        return digest(data) == expected
    }
}

let a = Release("A")
let b = Release("B")

// 方案一：复用同一目录，先覆盖入口文件，再写资源。
let shared = root.appendingPathComponent("shared")
try write(a, to: shared)
try write(b, to: shared, omitIcon: true) // 模拟新入口写完后，图片下载中断
let present = allPresent(a, in: shared)
let intact = matches(a, in: shared)
print("shared: filesPresent=\(present), matchesA=\(intact)")
precondition(present && !intact)

// 方案二：每个版本使用独立目录，串行写入。当前版本只由一个小文件决定。
let current = root.appendingPathComponent("current")
func directory(_ release: Release) -> URL { root.appendingPathComponent(release.id) }

func activate(_ release: Release) throws -> Bool {
    guard matches(release, in: directory(release)) else { return false }
    try Data(release.id.utf8).write(to: current, options: .atomic)
    return true
}

func readCurrent() throws -> String { try String(contentsOf: current, encoding: .utf8) }

try write(a, to: directory(a))
let first = try activate(a)
precondition(first)
try write(b, to: directory(b), omitIcon: true)
let partial = try activate(b)
let afterFailure = try readCurrent()
print("interrupted: activated=\(partial), current=\(afterFailure)")
precondition(!partial && afterFailure == a.id && matches(a, in: directory(a)))

try write(b, to: directory(b))
let complete = try activate(b)
let afterSuccess = try readCurrent()
print("complete: activated=\(complete), current=\(afterSuccess)")
precondition(complete && afterSuccess == b.id && matches(a, in: directory(a)))
