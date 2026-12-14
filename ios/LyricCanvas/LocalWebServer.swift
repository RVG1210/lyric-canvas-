import Darwin
import Foundation

/// Lightweight embedded HTTP server serving the bundled web stage on 127.0.0.1:5173
/// so Spotify OAuth PKCE works with the exact http://127.0.0.1:5173/ redirect URI.
final class LocalWebServer {
  private let rootDir: URL
  private let port: UInt16
  private var serverSocket: Int32 = -1
  private var isRunning = false
  private let queue = DispatchQueue(label: "com.lyriccanvas.ios.http", attributes: .concurrent)

  init(rootDir: URL, port: UInt16 = 5173) {
    self.rootDir = rootDir
    self.port = port
  }

  @discardableResult
  func start() -> Bool {
    guard !isRunning else { return true }
    let sock = Darwin.socket(AF_INET, SOCK_STREAM, 0)
    guard sock >= 0 else { return false }

    var reuse: Int32 = 1
    setsockopt(sock, SOL_SOCKET, SO_REUSEADDR, &reuse, socklen_t(MemoryLayout<Int32>.size))
    setsockopt(sock, SOL_SOCKET, SO_REUSEPORT, &reuse, socklen_t(MemoryLayout<Int32>.size))

    var addr = sockaddr_in()
    addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
    addr.sin_family = sa_family_t(AF_INET)
    addr.sin_port = port.bigEndian
    addr.sin_addr.s_addr = inet_addr("127.0.0.1")

    let bindRes = withUnsafePointer(to: &addr) {
      $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
        Darwin.bind(sock, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
      }
    }
    guard bindRes == 0 else {
      Darwin.close(sock)
      return false
    }

    guard Darwin.listen(sock, 64) == 0 else {
      Darwin.close(sock)
      return false
    }

    self.serverSocket = sock
    self.isRunning = true

    DispatchQueue.global(qos: .userInitiated).async { [weak self] in
      self?.acceptLoop()
    }
    return true
  }

  func stop() {
    isRunning = false
    if serverSocket >= 0 {
      Darwin.close(serverSocket)
      serverSocket = -1
    }
  }

  private func acceptLoop() {
    while isRunning && serverSocket >= 0 {
      var clientAddr = sockaddr_in()
      var len = socklen_t(MemoryLayout<sockaddr_in>.size)
      let client = withUnsafeMutablePointer(to: &clientAddr) {
        $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
          Darwin.accept(serverSocket, $0, &len)
        }
      }
      if client < 0 {
        if !isRunning { break }
        continue
      }
      var noSigPipe: Int32 = 1
      setsockopt(client, SOL_SOCKET, SO_NOSIGPIPE, &noSigPipe, socklen_t(MemoryLayout<Int32>.size))
      queue.async { [weak self] in
        self?.handleClient(client)
      }
    }
  }

  private func handleClient(_ client: Int32) {
    defer { Darwin.close(client) }

    var buf = [UInt8](repeating: 0, count: 16384)
    let readLen = Darwin.recv(client, &buf, buf.count, 0)
    guard readLen > 0 else { return }

    let requestText = String(decoding: buf[0..<readLen], as: UTF8.self)
    let firstLine = requestText.components(separatedBy: "\r\n").first ?? ""
    let parts = firstLine.split(separator: " ")
    let rawTarget = parts.count >= 2 ? String(parts[1]) : "/"
    let pathOnly = rawTarget.split(separator: "?", maxSplits: 1).first.map(String.init) ?? "/"
    let cleanPath = (pathOnly.removingPercentEncoding ?? "/").trimmingCharacters(in: CharacterSet(charactersIn: "/"))

    var fileURL = rootDir.appendingPathComponent(cleanPath.isEmpty ? "index.html" : cleanPath)
    if !fileURL.standardizedFileURL.path.hasPrefix(rootDir.standardizedFileURL.path) {
      fileURL = rootDir.appendingPathComponent("index.html")
    }

    var isDir: ObjCBool = false
    if !FileManager.default.fileExists(atPath: fileURL.path, isDirectory: &isDir) || isDir.boolValue {
      fileURL = rootDir.appendingPathComponent("index.html")
    }

    guard let data = try? Data(contentsOf: fileURL) else {
      let notFound = "HTTP/1.1 404 Not Found\r\nContent-Length: 9\r\nConnection: close\r\n\r\nNot Found"
      _ = notFound.withCString { Darwin.send(client, $0, strlen($0), 0) }
      return
    }

    let mime = mimeType(for: fileURL.pathExtension.lowercased())
    let cacheHeader = fileURL.lastPathComponent == "index.html"
      ? "no-cache"
      : "public, max-age=31536000, immutable"

    let header =
      "HTTP/1.1 200 OK\r\n" +
      "Content-Type: \(mime)\r\n" +
      "Content-Length: \(data.count)\r\n" +
      "Cache-Control: \(cacheHeader)\r\n" +
      "Connection: close\r\n\r\n"

    var payload = Data(header.utf8)
    payload.append(data)
    payload.withUnsafeBytes { rawBuf in
      guard let base = rawBuf.baseAddress else { return }
      var total = 0
      while total < payload.count {
        let sent = Darwin.send(client, base.advanced(by: total), payload.count - total, 0)
        if sent <= 0 { break }
        total += sent
      }
    }
  }

  private func mimeType(for ext: String) -> String {
    switch ext {
    case "html": return "text/html; charset=utf-8"
    case "js", "mjs": return "application/javascript; charset=utf-8"
    case "css": return "text/css; charset=utf-8"
    case "svg": return "image/svg+xml"
    case "png": return "image/png"
    case "jpg", "jpeg": return "image/jpeg"
    case "json": return "application/json; charset=utf-8"
    case "woff2": return "font/woff2"
    default: return "application/octet-stream"
    }
  }
}
