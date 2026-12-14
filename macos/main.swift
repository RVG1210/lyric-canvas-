import AVFoundation
import Cocoa
import CoreMedia
import Darwin
import QuartzCore
import ScreenCaptureKit
import WebKit

// MARK: - Live VJ Room SSE Relay Hub
final class VJRelayHub {
  private let lock = NSLock()
  private var clients: [Int32] = []
  private var latestPayload: Data?

  func addSSEClient(_ fd: Int32) {
    // Ignore SIGPIPE on disconnected mobile sockets
    var yes: Int32 = 1
    setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &yes, socklen_t(MemoryLayout<Int32>.size))

    let header =
      "HTTP/1.1 200 OK\r\n" +
      "Content-Type: text/event-stream\r\n" +
      "Cache-Control: no-cache\r\n" +
      "Connection: keep-alive\r\n" +
      "Access-Control-Allow-Origin: *\r\n\r\n"
    _ = header.withCString { Darwin.send(fd, $0, strlen($0), 0) }

    lock.lock()
    clients.append(fd)
    let snapshot = latestPayload
    lock.unlock()

    if let snap = snapshot {
      sendEvent(snap, to: fd)
    }
  }

  func publish(_ jsonData: Data) {
    lock.lock()
    latestPayload = jsonData
    let current = clients
    lock.unlock()

    var dead: [Int32] = []
    for fd in current {
      if !sendEvent(jsonData, to: fd) {
        dead.append(fd)
      }
    }

    if !dead.isEmpty {
      lock.lock()
      clients.removeAll { dead.contains($0) }
      lock.unlock()
      for fd in dead { Darwin.close(fd) }
    }
  }

  func closeAll() {
    lock.lock()
    let all = clients
    clients.removeAll()
    lock.unlock()
    for fd in all { Darwin.close(fd) }
  }

  @discardableResult
  private func sendEvent(_ jsonData: Data, to fd: Int32) -> Bool {
    var packet = Data("data: ".utf8)
    packet.append(jsonData)
    packet.append(Data("\n\n".utf8))
    return packet.withUnsafeBytes { rawBuf in
      guard let base = rawBuf.baseAddress else { return false }
      var total = 0
      while total < packet.count {
        let sent = Darwin.send(fd, base.advanced(by: total), packet.count - total, 0)
        if sent <= 0 { return false }
        total += sent
      }
      return true
    }
  }
}

func getLocalWiFiIPv4() -> String? {
  var ifaddr: UnsafeMutablePointer<ifaddrs>?
  guard getifaddrs(&ifaddr) == 0, let first = ifaddr else { return nil }
  defer { freeifaddrs(ifaddr) }

  var ptr: UnsafeMutablePointer<ifaddrs>? = first
  var fallbackIP: String?
  while let cur = ptr {
    let iface = cur.pointee
    if let addr = iface.ifa_addr, addr.pointee.sa_family == UInt8(AF_INET) {
      let name = String(cString: iface.ifa_name)
      if name == "en0" || name == "en1" || name.hasPrefix("en") || name.hasPrefix("bridge") {
        var hostname = [CChar](repeating: 0, count: Int(NI_MAXHOST))
        getnameinfo(addr, socklen_t(addr.pointee.sa_len), &hostname, socklen_t(hostname.count), nil, 0, NI_NUMERICHOST)
        let ip = String(cString: hostname)
        if !ip.hasPrefix("127.") && !ip.hasPrefix("169.254.") {
          if name == "en0" || ip.hasPrefix("192.168.") || ip.hasPrefix("10.") {
            return ip
          }
          if fallbackIP == nil { fallbackIP = ip }
        }
      }
    }
    ptr = iface.ifa_next
  }
  return fallbackIP
}

// MARK: - Embedded HTTP Static + Live VJ Server
final class LocalWebServer {
  private let rootDir: URL
  private let port: UInt16
  private let bindAnyAddress: Bool
  private let vjHub: VJRelayHub
  private var serverSocket: Int32 = -1
  private var isRunning = false
  private let queue = DispatchQueue(label: "com.lyriccanvas.httpserver", attributes: .concurrent)

  init(rootDir: URL, port: UInt16 = 5173, bindAnyAddress: Bool = false, vjHub: VJRelayHub = VJRelayHub()) {
    self.rootDir = rootDir
    self.port = port
    self.bindAnyAddress = bindAnyAddress
    self.vjHub = vjHub
  }

  @discardableResult
  func start() -> Bool {
    let sock = Darwin.socket(AF_INET, SOCK_STREAM, 0)
    guard sock >= 0 else { return false }

    var reuse: Int32 = 1
    setsockopt(sock, SOL_SOCKET, SO_REUSEADDR, &reuse, socklen_t(MemoryLayout<Int32>.size))
    setsockopt(sock, SOL_SOCKET, SO_REUSEPORT, &reuse, socklen_t(MemoryLayout<Int32>.size))

    var addr = sockaddr_in()
    addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
    addr.sin_family = sa_family_t(AF_INET)
    addr.sin_port = port.bigEndian
    addr.sin_addr.s_addr = bindAnyAddress ? INADDR_ANY.bigEndian : inet_addr("127.0.0.1")

    let bindResult = withUnsafePointer(to: &addr) {
      $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
        Darwin.bind(sock, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
      }
    }

    guard bindResult == 0 else {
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
    var shouldClose = true
    defer { if shouldClose { Darwin.close(client) } }

    var initialBuf = [UInt8](repeating: 0, count: 16384)
    let firstRead = Darwin.recv(client, &initialBuf, initialBuf.count, 0)
    guard firstRead > 0 else { return }

    let requestData = Data(initialBuf[0..<firstRead])
    let sep = Data("\r\n\r\n".utf8)
    guard let headerRange = requestData.range(of: sep) else { return }

    let headerText = String(decoding: requestData[..<headerRange.lowerBound], as: UTF8.self)
    let headerLines = headerText.components(separatedBy: "\r\n")
    let firstLine = headerLines.first ?? ""
    let parts = firstLine.split(separator: " ")
    let method = parts.count >= 1 ? String(parts[0]) : "GET"
    let rawTarget = parts.count >= 2 ? String(parts[1]) : "/"
    let pathOnly = rawTarget.split(separator: "?", maxSplits: 1).first.map(String.init) ?? "/"

    var contentLength = 0
    for line in headerLines.dropFirst() {
      let lower = line.lowercased()
      if lower.hasPrefix("content-length:") {
        contentLength = Int(lower.replacingOccurrences(of: "content-length:", with: "").trimmingCharacters(in: .whitespaces)) ?? 0
      }
    }

    var bodyData = Data(requestData[headerRange.upperBound...])
    while bodyData.count < contentLength {
      var chunk = [UInt8](repeating: 0, count: 8192)
      let n = Darwin.recv(client, &chunk, chunk.count, 0)
      if n <= 0 { break }
      bodyData.append(contentsOf: chunk[0..<n])
    }

    // Live VJ SSE stream
    if pathOnly == "/api/vj/events" {
      shouldClose = false
      vjHub.addSSEClient(client)
      return
    }

    // Live VJ publish endpoint
    if method == "POST" && pathOnly == "/api/vj/publish" {
      vjHub.publish(bodyData)
      sendJSON(client, json: "{\"ok\":true}")
      return
    }

    // Live VJ LAN info endpoint
    if pathOnly == "/api/vj/info" {
      let ip = getLocalWiFiIPv4() ?? "127.0.0.1"
      sendJSON(client, json: "{\"lanUrl\":\"http://\(ip):\(port)/?vj=1\"}")
      return
    }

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

    var responseData = Data(header.utf8)
    responseData.append(data)
    sendAll(responseData, to: client)
  }

  private func sendJSON(_ client: Int32, json: String) {
    let body = Data(json.utf8)
    let header =
      "HTTP/1.1 200 OK\r\n" +
      "Content-Type: application/json\r\n" +
      "Content-Length: \(body.count)\r\n" +
      "Access-Control-Allow-Origin: *\r\n" +
      "Connection: close\r\n\r\n"
    var resp = Data(header.utf8)
    resp.append(body)
    sendAll(resp, to: client)
  }

  private func sendAll(_ data: Data, to client: Int32) {
    data.withUnsafeBytes { rawBuf in
      guard let base = rawBuf.baseAddress else { return }
      var totalSent = 0
      while totalSent < data.count {
        let sent = Darwin.send(client, base.advanced(by: totalSent), data.count - totalSent, 0)
        if sent <= 0 { break }
        totalSent += sent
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
    case "ico": return "image/x-icon"
    default: return "application/octet-stream"
    }
  }
}

// MARK: - Silent Internal Spotify Audio Tap via ScreenCaptureKit
@available(macOS 13.0, *)
final class SystemAudioTapController: NSObject, SCStreamOutput {
  private var stream: SCStream?
  private let audioQueue = DispatchQueue(label: "com.lyriccanvas.systemaudio")
  private var isRunning = false
  private var lastEmitTime: CFTimeInterval = 0
  private var lowpassState: Float = 0
  var onAudioSample: ((Double, Double) -> Void)?
  var onStatusChanged: ((Bool, String?) -> Void)?

  func isActive() -> Bool { return isRunning }

  func start() {
    guard !isRunning else { return }
    Task {
      do {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
        guard let display = content.displays.first else {
          await MainActor.run { self.onStatusChanged?(false, "No display found for ScreenCaptureKit.") }
          return
        }

        let spotifyApps = content.applications.filter { $0.bundleIdentifier == "com.spotify.client" }
        let filter: SCContentFilter
        if !spotifyApps.isEmpty {
          filter = SCContentFilter(display: display, including: spotifyApps, exceptingWindows: [])
        } else {
          filter = SCContentFilter(display: display, excludingApplications: [], exceptingWindows: [])
        }

        let cfg = SCStreamConfiguration()
        cfg.capturesAudio = true
        cfg.excludesCurrentProcessAudio = true
        cfg.sampleRate = 48000
        cfg.channelCount = 2
        cfg.width = 2
        cfg.height = 2
        cfg.minimumFrameInterval = CMTime(value: 1, timescale: 2)

        let scStream = SCStream(filter: filter, configuration: cfg, delegate: nil)
        try scStream.addStreamOutput(self, type: .audio, sampleHandlerQueue: audioQueue)
        try await scStream.startCapture()

        self.stream = scStream
        self.isRunning = true
        await MainActor.run { self.onStatusChanged?(true, nil) }
      } catch {
        await MainActor.run { self.onStatusChanged?(false, error.localizedDescription) }
      }
    }
  }

  func stop() {
    guard isRunning else { return }
    isRunning = false
    let sc = stream
    stream = nil
    Task {
      try? await sc?.stopCapture()
      await MainActor.run { self.onStatusChanged?(false, nil) }
    }
  }

  func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of type: SCStreamOutputType) {
    guard type == .audio, CMSampleBufferDataIsReady(sampleBuffer) else { return }

    var blockBuffer: CMBlockBuffer?
    var audioBufferList = AudioBufferList(
      mNumberBuffers: 1,
      mBuffers: AudioBuffer(mNumberChannels: 0, mDataByteSize: 0, mData: nil)
    )
    let status = CMSampleBufferGetAudioBufferListWithRetainedBlockBuffer(
      sampleBuffer,
      bufferListSizeNeededOut: nil,
      bufferListOut: &audioBufferList,
      bufferListSize: MemoryLayout<AudioBufferList>.size,
      blockBufferAllocator: nil,
      blockBufferMemoryAllocator: nil,
      flags: kCMSampleBufferFlag_AudioBufferList_Assure16ByteAlignment,
      blockBufferOut: &blockBuffer
    )
    guard status == noErr else { return }

    let buf = audioBufferList.mBuffers
    guard let mData = buf.mData, buf.mDataByteSize > 0 else { return }
    let sampleCount = Int(buf.mDataByteSize) / MemoryLayout<Float>.size
    guard sampleCount > 0 else { return }

    let ptr = mData.assumingMemoryBound(to: Float.self)
    var sumSq: Float = 0
    var bassSq: Float = 0
    let step = max(1, sampleCount / 256)
    var used = 0

    for i in stride(from: 0, to: sampleCount, by: step) {
      let s = ptr[i]
      sumSq += s * s
      lowpassState = lowpassState * 0.88 + s * 0.12
      bassSq += lowpassState * lowpassState
      used += 1
    }

    guard used > 0 else { return }
    let rms = min(1.0, Double(sqrt(sumSq / Float(used))) * 3.4)
    let bass = min(1.0, Double(sqrt(bassSq / Float(used))) * 5.2)

    let now = CACurrentMediaTime()
    if now - lastEmitTime >= 0.03 {
      lastEmitTime = now
      DispatchQueue.main.async { [weak self] in
        self?.onAudioSample?(rms, bass)
      }
    }
  }
}

// MARK: - Native Mac 4-Quadrant Ambilight Screen-Edge Glow Overlay
final class ScreenEdgeGlowController {
  private var overlayWindow: NSWindow?
  private let rootLayer = CALayer()
  private let rimLayer = CALayer()
  private let topGrad = CAGradientLayer()
  private let bottomGrad = CAGradientLayer()
  private let leftGrad = CAGradientLayer()
  private let rightGrad = CAGradientLayer()
  private let tlCorner = CAGradientLayer()
  private let trCorner = CAGradientLayer()
  private let brCorner = CAGradientLayer()
  private let blCorner = CAGradientLayer()

  init() {
    setupWindow()
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(screensChanged),
      name: NSApplication.didChangeScreenParametersNotification,
      object: nil
    )
  }

  deinit {
    NotificationCenter.default.removeObserver(self)
  }

  private func setupWindow() {
    guard let screen = NSScreen.main ?? NSScreen.screens.first else { return }
    let frame = screen.frame

    let win = NSWindow(
      contentRect: frame,
      styleMask: [.borderless],
      backing: .buffered,
      defer: false
    )
    win.isOpaque = false
    win.backgroundColor = .clear
    win.hasShadow = false
    win.ignoresMouseEvents = true
    win.level = .statusBar
    win.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle, .stationary]

    let hostView = NSView(frame: NSRect(origin: .zero, size: frame.size))
    hostView.layer = rootLayer
    hostView.wantsLayer = true
    rootLayer.frame = hostView.bounds
    rootLayer.opacity = 0.0

    topGrad.startPoint = CGPoint(x: 0.5, y: 1.0)
    topGrad.endPoint = CGPoint(x: 0.5, y: 0.0)
    topGrad.locations = [0.0, 0.38, 1.0]

    bottomGrad.startPoint = CGPoint(x: 0.5, y: 0.0)
    bottomGrad.endPoint = CGPoint(x: 0.5, y: 1.0)
    bottomGrad.locations = [0.0, 0.38, 1.0]

    leftGrad.startPoint = CGPoint(x: 0.0, y: 0.5)
    leftGrad.endPoint = CGPoint(x: 1.0, y: 0.5)
    leftGrad.locations = [0.0, 0.42, 1.0]

    rightGrad.startPoint = CGPoint(x: 1.0, y: 0.5)
    rightGrad.endPoint = CGPoint(x: 0.0, y: 0.5)
    rightGrad.locations = [0.0, 0.42, 1.0]

    rimLayer.borderWidth = 2.0

    for corner in [tlCorner, trCorner, brCorner, blCorner] {
      corner.type = .radial
      corner.startPoint = CGPoint(x: 0.5, y: 0.5)
      corner.endPoint = CGPoint(x: 1.0, y: 1.0)
      corner.locations = [0.0, 0.55, 1.0]
    }

    rootLayer.addSublayer(topGrad)
    rootLayer.addSublayer(bottomGrad)
    rootLayer.addSublayer(leftGrad)
    rootLayer.addSublayer(rightGrad)
    rootLayer.addSublayer(tlCorner)
    rootLayer.addSublayer(trCorner)
    rootLayer.addSublayer(brCorner)
    rootLayer.addSublayer(blCorner)
    rootLayer.addSublayer(rimLayer)

    win.contentView = hostView
    win.orderFrontRegardless()
    self.overlayWindow = win

    layoutSublayers(for: frame.size)
    let defA = NSColor(calibratedRed: 0.72, green: 1.0, blue: 0.0, alpha: 1.0)
    let defB = NSColor(calibratedRed: 0.0, green: 0.94, blue: 1.0, alpha: 1.0)
    applyQuadrantColors(tl: defA, tr: defB, br: defA, bl: defB)
  }

  @objc private func screensChanged() {
    guard let screen = NSScreen.main ?? NSScreen.screens.first, let win = overlayWindow else { return }
    win.setFrame(screen.frame, display: true)
    layoutSublayers(for: screen.frame.size)
  }

  private func layoutSublayers(for size: CGSize) {
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    rootLayer.frame = CGRect(origin: .zero, size: size)
    rimLayer.frame = rootLayer.bounds

    let hEdge: CGFloat = 48
    let vEdge: CGFloat = 42
    let cornerSize: CGFloat = 240
    topGrad.frame = CGRect(x: 0, y: size.height - hEdge, width: size.width, height: hEdge)
    bottomGrad.frame = CGRect(x: 0, y: 0, width: size.width, height: hEdge)
    leftGrad.frame = CGRect(x: 0, y: 0, width: vEdge, height: size.height)
    rightGrad.frame = CGRect(x: size.width - vEdge, y: 0, width: vEdge, height: size.height)

    tlCorner.frame = CGRect(x: -cornerSize * 0.45, y: size.height - cornerSize * 0.55, width: cornerSize, height: cornerSize)
    trCorner.frame = CGRect(x: size.width - cornerSize * 0.55, y: size.height - cornerSize * 0.55, width: cornerSize, height: cornerSize)
    brCorner.frame = CGRect(x: size.width - cornerSize * 0.55, y: -cornerSize * 0.45, width: cornerSize, height: cornerSize)
    blCorner.frame = CGRect(x: -cornerSize * 0.45, y: -cornerSize * 0.45, width: cornerSize, height: cornerSize)
    CATransaction.commit()
  }

  private func applyQuadrantColors(tl: NSColor, tr: NSColor, br: NSColor, bl: NSColor) {
    let clear = NSColor.clear.cgColor

    topGrad.colors = [tl.blended(withFraction: 0.5, of: tr)?.withAlphaComponent(0.68).cgColor ?? tl.withAlphaComponent(0.68).cgColor, tr.withAlphaComponent(0.2).cgColor, clear]
    bottomGrad.colors = [bl.blended(withFraction: 0.5, of: br)?.withAlphaComponent(0.68).cgColor ?? br.withAlphaComponent(0.68).cgColor, br.withAlphaComponent(0.2).cgColor, clear]
    leftGrad.colors = [tl.blended(withFraction: 0.5, of: bl)?.withAlphaComponent(0.64).cgColor ?? tl.withAlphaComponent(0.64).cgColor, bl.withAlphaComponent(0.18).cgColor, clear]
    rightGrad.colors = [tr.blended(withFraction: 0.5, of: br)?.withAlphaComponent(0.64).cgColor ?? br.withAlphaComponent(0.64).cgColor, br.withAlphaComponent(0.18).cgColor, clear]

    tlCorner.colors = [tl.withAlphaComponent(0.65).cgColor, tl.withAlphaComponent(0.18).cgColor, clear]
    trCorner.colors = [tr.withAlphaComponent(0.65).cgColor, tr.withAlphaComponent(0.18).cgColor, clear]
    brCorner.colors = [br.withAlphaComponent(0.65).cgColor, br.withAlphaComponent(0.18).cgColor, clear]
    blCorner.colors = [bl.withAlphaComponent(0.65).cgColor, bl.withAlphaComponent(0.18).cgColor, clear]

    rimLayer.borderColor = tl.withAlphaComponent(0.55).cgColor
  }

  func pulse(
    primaryHex: String,
    secondaryHex: String,
    tlHex: String?,
    trHex: String?,
    brHex: String?,
    blHex: String?,
    durationMs: Double,
    intensity: Double,
    isPlaying: Bool
  ) {
    let primary = colorFromHex(primaryHex) ?? NSColor(calibratedRed: 0.72, green: 1.0, blue: 0.0, alpha: 1.0)
    let secondary = colorFromHex(secondaryHex) ?? NSColor(calibratedRed: 0.0, green: 0.94, blue: 1.0, alpha: 1.0)
    let tl = tlHex.flatMap(colorFromHex) ?? primary
    let tr = trHex.flatMap(colorFromHex) ?? secondary
    let br = brHex.flatMap(colorFromHex) ?? primary
    let bl = blHex.flatMap(colorFromHex) ?? secondary

    CATransaction.begin()
    CATransaction.setAnimationDuration(0.32)
    applyQuadrantColors(tl: tl, tr: tr, br: br, bl: bl)
    CATransaction.commit()

    if !isPlaying {
      rootLayer.removeAnimation(forKey: "wordPulse")
      CATransaction.begin()
      CATransaction.setAnimationDuration(0.35)
      rootLayer.opacity = 0.16
      CATransaction.commit()
      return
    }

    let peak = Float(min(1.0, max(0.35, 0.78 * intensity)))
    let rest: Float = 0.26
    let anim = CABasicAnimation(keyPath: "opacity")
    anim.fromValue = peak
    anim.toValue = rest
    anim.duration = max(0.18, min(1.8, durationMs / 1000.0))
    anim.timingFunction = CAMediaTimingFunction(name: .easeOut)

    rootLayer.removeAnimation(forKey: "wordPulse")
    rootLayer.opacity = rest
    rootLayer.add(anim, forKey: "wordPulse")
  }

  func turnOff() {
    rootLayer.removeAnimation(forKey: "wordPulse")
    CATransaction.begin()
    CATransaction.setAnimationDuration(0.3)
    rootLayer.opacity = 0.0
    CATransaction.commit()
  }

  private func colorFromHex(_ hex: String) -> NSColor? {
    var cleaned = hex.trimmingCharacters(in: .whitespacesAndNewlines)
    if cleaned.hasPrefix("#") { cleaned.removeFirst() }
    guard cleaned.count == 6, let rgb = UInt32(cleaned, radix: 16) else { return nil }
    let r = CGFloat((rgb >> 16) & 0xFF) / 255.0
    let g = CGFloat((rgb >> 8) & 0xFF) / 255.0
    let b = CGFloat(rgb & 0xFF) / 255.0
    return NSColor(calibratedRed: r, green: g, blue: b, alpha: 1.0)
  }
}

enum StageWindowMode: String {
  case normal
  case wallpaper
  case floating
}

// MARK: - Native App Delegate & Fullscreen WebView Stage
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
  private var window: NSWindow!
  private var wallpaperWindow: NSWindow!
  private var floatingWindow: NSWindow!
  private var webView: WKWebView!
  private var server: LocalWebServer?
  private var lanServer: LocalWebServer?
  private var lanPort: UInt16 = 5174
  private let vjHub = VJRelayHub()
  private var sysAudioTapStorage: AnyObject?
  private var edgeGlow: ScreenEdgeGlowController?
  private var currentMode: StageWindowMode = .normal

  // Menu Bar Live Lyric Ticker + Play-to-Wake + Mode Switcher
  private var statusItem: NSStatusItem?
  private var trackMenuItem: NSMenuItem?
  private var playToWakeItem: NSMenuItem?
  private var sysAudioMenuItem: NSMenuItem?
  private var modeNormalItem: NSMenuItem?
  private var modeWallpaperItem: NSMenuItem?
  private var modeFloatingItem: NSMenuItem?
  private var styleMenuItems: [String: NSMenuItem] = [:]
  private var playToWakeEnabled: Bool = UserDefaults.standard.bool(forKey: "lyric_canvas_play_to_wake")
  private var autoHideWorkItem: DispatchWorkItem?

  func applicationDidFinishLaunching(_ notification: Notification) {
    signal(SIGPIPE, SIG_IGN)
    setupMenus()
    setupStatusItem()

    if let webDir = Bundle.main.resourceURL?.appendingPathComponent("web"),
       FileManager.default.fileExists(atPath: webDir.path) {
      let srv = LocalWebServer(rootDir: webDir, port: 5173, bindAnyAddress: false, vjHub: vjHub)
      srv.start()
      self.server = srv
    }

    let config = WKWebViewConfiguration()
    config.websiteDataStore = .default()
    config.preferences.isElementFullscreenEnabled = true
    config.userContentController.add(self, name: "lyricCanvas")

    let contentRect = NSRect(x: 0, y: 0, width: 1360, height: 840)
    window = NSWindow(
      contentRect: contentRect,
      styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
      backing: .buffered,
      defer: false
    )
    window.title = "Lyric Canvas"
    window.titleVisibility = .hidden
    window.titlebarAppearsTransparent = true
    window.backgroundColor = NSColor(calibratedRed: 0.027, green: 0.027, blue: 0.035, alpha: 1.0)
    window.collectionBehavior = [.fullScreenPrimary]
    window.minSize = NSSize(width: 780, height: 520)
    window.delegate = self
    window.center()

    // Desktop Wallpaper Window (sits behind desktop icons, ignores clicks)
    let screenFrame = NSScreen.main?.frame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    wallpaperWindow = NSWindow(
      contentRect: screenFrame,
      styleMask: [.borderless],
      backing: .buffered,
      defer: false
    )
    wallpaperWindow.isOpaque = true
    wallpaperWindow.backgroundColor = NSColor(calibratedRed: 0.027, green: 0.027, blue: 0.035, alpha: 1.0)
    wallpaperWindow.hasShadow = false
    wallpaperWindow.ignoresMouseEvents = true
    wallpaperWindow.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) - 1)
    wallpaperWindow.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]

    // Floating Mini-Lyrics Pill Window (always-on-top, draggable by background)
    let visible = NSScreen.main?.visibleFrame ?? screenFrame
    let pillWidth: CGFloat = 580
    let pillHeight: CGFloat = 136
    let pillRect = NSRect(
      x: visible.midX - pillWidth / 2,
      y: visible.maxY - pillHeight - 18,
      width: pillWidth,
      height: pillHeight
    )
    floatingWindow = NSWindow(
      contentRect: pillRect,
      styleMask: [.borderless],
      backing: .buffered,
      defer: false
    )
    floatingWindow.isOpaque = false
    floatingWindow.backgroundColor = .clear
    floatingWindow.hasShadow = false
    floatingWindow.isMovableByWindowBackground = true
    floatingWindow.level = .floating
    floatingWindow.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]

    webView = WKWebView(frame: window.contentView!.bounds, configuration: config)
    webView.autoresizingMask = [.width, .height]
    webView.navigationDelegate = self
    webView.uiDelegate = self
    webView.customUserAgent =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"
    webView.setValue(false, forKey: "drawsBackground")

    window.contentView?.addSubview(webView)
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)

    self.edgeGlow = ScreenEdgeGlowController()

    NotificationCenter.default.addObserver(
      self,
      selector: #selector(syncWallpaperScreenFrame),
      name: NSApplication.didChangeScreenParametersNotification,
      object: nil
    )

    if let url = URL(string: "http://127.0.0.1:5173/") {
      webView.load(URLRequest(url: url))
    }
  }

  @objc private func syncWallpaperScreenFrame() {
    if let screen = NSScreen.main ?? NSScreen.screens.first {
      wallpaperWindow.setFrame(screen.frame, display: true)
      if currentMode == .wallpaper, let cv = wallpaperWindow.contentView {
        webView.frame = cv.bounds
      }
    }
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
    return currentMode == .normal && !playToWakeEnabled
  }

  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
    if !flag || currentMode == .wallpaper {
      switchWindowMode(.normal)
    }
    return true
  }

  func applicationWillTerminate(_ notification: Notification) {
    NotificationCenter.default.removeObserver(self)
    autoHideWorkItem?.cancel()
    edgeGlow?.turnOff()
    if #available(macOS 13.0, *) {
      (sysAudioTapStorage as? SystemAudioTapController)?.stop()
    }
    lanServer?.stop()
    server?.stop()
  }

  // MARK: - Native Fullscreen, Menu Bar Ticker, Window Modes & Edge Glow Sync
  func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
    guard let body = message.body as? [String: Any],
          let action = body["action"] as? String else { return }

    switch action {
    case "toggleFullscreen":
      if currentMode == .normal {
        window.toggleFullScreen(nil)
      }
    case "setWindowMode":
      if let raw = body["mode"] as? String, let mode = StageWindowMode(rawValue: raw) {
        switchWindowMode(mode)
      }
    case "styleChanged":
      if let styleId = body["styleId"] as? String {
        updateStyleMenuCheckmarks(activeId: styleId)
      }
    case "lyricUpdate":
      let line = (body["line"] as? String) ?? ""
      let track = (body["track"] as? String) ?? ""
      let playing = (body["isPlaying"] as? Bool) ?? false
      updateMenuBarTicker(line: line, track: track, isPlaying: playing)
      handlePlayToWake(isPlaying: playing)
    case "edgePulse":
      let primary = (body["primary"] as? String) ?? "#b8ff00"
      let secondary = (body["secondary"] as? String) ?? "#00f0ff"
      let tlHex = body["topLeft"] as? String
      let trHex = body["topRight"] as? String
      let brHex = body["bottomRight"] as? String
      let blHex = body["bottomLeft"] as? String
      let durationMs = (body["durationMs"] as? Double) ?? 400
      let intensity = (body["intensity"] as? Double) ?? 1.0
      let isPlaying = (body["isPlaying"] as? Bool) ?? true
      edgeGlow?.pulse(
        primaryHex: primary,
        secondaryHex: secondary,
        tlHex: tlHex,
        trHex: trHex,
        brHex: brHex,
        blHex: blHex,
        durationMs: durationMs,
        intensity: intensity,
        isPlaying: isPlaying
      )
    case "edgeOff":
      edgeGlow?.turnOff()
    case "toggleSystemAudio":
      toggleSystemAudioCapture()
    case "startVjLan":
      startVjLanServer()
    case "stopVjLan":
      stopVjLanServer()
    case "saveClip":
      if let b64 = body["base64"] as? String,
         let rawName = body["filename"] as? String {
        saveClipToDownloads(base64: b64, filename: rawName)
      }
    default:
      break
    }
  }

  @available(macOS 13.0, *)
  private func getOrCreateSysAudioTap() -> SystemAudioTapController {
    if let existing = sysAudioTapStorage as? SystemAudioTapController {
      return existing
    }
    let tap = SystemAudioTapController()
    tap.onAudioSample = { [weak self] energy, bass in
      self?.webView.evaluateJavaScript(
        String(
          format: "window.dispatchEvent(new CustomEvent('lyric-canvas-system-audio', { detail: { energy: %.3f, bass: %.3f } }))",
          energy,
          bass
        )
      )
    }
    tap.onStatusChanged = { [weak self] active, errorMsg in
      self?.sysAudioMenuItem?.state = active ? .on : .off
      let escapedErr = (errorMsg ?? "")
        .replacingOccurrences(of: "\\", with: "\\\\")
        .replacingOccurrences(of: "'", with: "\\'")
      self?.webView.evaluateJavaScript(
        "window.dispatchEvent(new CustomEvent('lyric-canvas-system-audio-status', { detail: { active: \(active ? "true" : "false"), error: '\(escapedErr)' } }))"
      )
    }
    sysAudioTapStorage = tap
    return tap
  }

  @objc private func toggleSystemAudioCapture() {
    guard #available(macOS 13.0, *) else {
      webView.evaluateJavaScript(
        "window.dispatchEvent(new CustomEvent('lyric-canvas-system-audio-status', { detail: { active: false, error: 'Requires macOS 13.0 or later' } }))"
      )
      return
    }
    let tap = getOrCreateSysAudioTap()
    if tap.isActive() {
      tap.stop()
    } else {
      tap.start()
    }
  }

  private func startVjLanServer() {
    if lanServer == nil,
       let webDir = Bundle.main.resourceURL?.appendingPathComponent("web"),
       FileManager.default.fileExists(atPath: webDir.path) {
      for candidatePort: UInt16 in [5174, 5175, 5176] {
        let srv = LocalWebServer(rootDir: webDir, port: candidatePort, bindAnyAddress: true, vjHub: vjHub)
        if srv.start() {
          lanServer = srv
          lanPort = candidatePort
          break
        }
      }
    }
    let ip = getLocalWiFiIPv4() ?? "127.0.0.1"
    webView.evaluateJavaScript(
      "window.dispatchEvent(new CustomEvent('lyric-canvas-vj-lan', { detail: { active: \(lanServer != nil ? "true" : "false"), url: 'http://\(ip):\(lanPort)/?vj=1' } }))"
    )
  }

  private func stopVjLanServer() {
    lanServer?.stop()
    lanServer = nil
    webView.evaluateJavaScript(
      "window.dispatchEvent(new CustomEvent('lyric-canvas-vj-lan', { detail: { active: false, url: '' } }))"
    )
  }

  private func saveClipToDownloads(base64: String, filename: String) {
    let safeName = (filename as NSString).lastPathComponent
    guard !safeName.isEmpty,
          let data = Data(base64Encoded: base64),
          let downloads = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first else {
      return
    }
    let targetURL = downloads.appendingPathComponent(safeName)
    do {
      try data.write(to: targetURL, options: .atomic)
      let escapedName = safeName
        .replacingOccurrences(of: "\\", with: "\\\\")
        .replacingOccurrences(of: "'", with: "\\'")
      DispatchQueue.main.async { [weak self] in
        self?.webView.evaluateJavaScript(
          "window.dispatchEvent(new CustomEvent('lyric-canvas-clip-saved', { detail: { filename: '\(escapedName)' } }))"
        )
      }
    } catch {
      let escapedErr = error.localizedDescription
        .replacingOccurrences(of: "\\", with: "\\\\")
        .replacingOccurrences(of: "'", with: "\\'")
      DispatchQueue.main.async { [weak self] in
        self?.webView.evaluateJavaScript(
          "window.dispatchEvent(new CustomEvent('lyric-canvas-clip-error', { detail: { error: '\(escapedErr)' } }))"
        )
      }
    }
  }

  private func switchWindowMode(_ mode: StageWindowMode) {
    guard mode != currentMode else {
      if mode == .normal {
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
      }
      return
    }

    if currentMode == .normal && window.styleMask.contains(.fullScreen) {
      window.toggleFullScreen(nil)
    }

    currentMode = mode
    modeNormalItem?.state = mode == .normal ? .on : .off
    modeWallpaperItem?.state = mode == .wallpaper ? .on : .off
    modeFloatingItem?.state = mode == .floating ? .on : .off

    let targetWin: NSWindow
    switch mode {
    case .normal:
      targetWin = window
      wallpaperWindow.orderOut(nil)
      floatingWindow.orderOut(nil)
    case .wallpaper:
      syncWallpaperScreenFrame()
      targetWin = wallpaperWindow
      window.orderOut(nil)
      floatingWindow.orderOut(nil)
    case .floating:
      targetWin = floatingWindow
      window.orderOut(nil)
      wallpaperWindow.orderOut(nil)
    }

    if let contentView = targetWin.contentView {
      webView.removeFromSuperview()
      webView.frame = contentView.bounds
      contentView.addSubview(webView)
    }

    switch mode {
    case .normal:
      window.makeKeyAndOrderFront(nil)
      NSApp.activate(ignoringOtherApps: true)
    case .wallpaper:
      wallpaperWindow.orderFrontRegardless()
    case .floating:
      floatingWindow.orderFrontRegardless()
      floatingWindow.makeKey()
    }

    webView.evaluateJavaScript(
      "window.dispatchEvent(new CustomEvent('lyric-canvas-window-mode', { detail: { mode: '\(mode.rawValue)' } }))"
    )
  }

  private func setupStatusItem() {
    let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    item.button?.title = "♫ Lyric Canvas"

    let menu = NSMenu()
    let header = NSMenuItem(title: "Not Playing", action: nil, keyEquivalent: "")
    header.isEnabled = false
    menu.addItem(header)
    self.trackMenuItem = header

    menu.addItem(NSMenuItem.separator())

    let mNormal = NSMenuItem(title: "Standard Stage Window", action: #selector(selectNormalMode), keyEquivalent: "")
    mNormal.state = .on
    menu.addItem(mNormal)
    self.modeNormalItem = mNormal

    let mFloat = NSMenuItem(title: "Floating Mini-Lyrics Pill (P)", action: #selector(selectFloatingMode), keyEquivalent: "")
    menu.addItem(mFloat)
    self.modeFloatingItem = mFloat

    let mWall = NSMenuItem(title: "Desktop Wallpaper Mode (W)", action: #selector(selectWallpaperMode), keyEquivalent: "")
    menu.addItem(mWall)
    self.modeWallpaperItem = mWall

    menu.addItem(NSMenuItem.separator())

    // Lyric Style Submenu (works in Wallpaper, Floating, & Normal modes)
    let styleSubmenuItem = NSMenuItem(title: "Lyric Style / Layout", action: nil, keyEquivalent: "")
    let styleMenu = NSMenu(title: "Lyric Style / Layout")
    let styleOptions: [(String, String)] = [
      ("auto", "Auto (Per Song)"),
      ("director", "Director Mode (Auto-Cut)"),
      ("-", "-"),
      ("bold-pop", "1. Bold Pop"),
      ("editorial-highlight", "2. Editorial Highlight"),
      ("kinetic-stack", "3. Kinetic Stack"),
      ("glitch-pulse", "4. Glitch Pulse"),
      ("mask-reveal", "5. Mask Reveal"),
      ("scale-to-fill", "6. Scale to Fill"),
      ("hyper-orbit", "7. Hyper Orbit"),
      ("liquid-prism", "8. Liquid Prism"),
      ("brutalist-poster", "9. Brutalist Poster"),
      ("warp-tunnel", "0. Warp Tunnel"),
      ("quantum-shatter", "Q. Quantum Shatter"),
      ("kinetic-cylinder", "C. Kinetic Cylinder"),
      ("laser-oscilloscope", "L. Laser Oscilloscope"),
      ("cd-deck", "V. CD Recorder (Calm)"),
      ("cassette-tape", "R. Cassette Walkman"),
      ("split-flap", "X. Split-Flap Board"),
      ("sharpie-3d", "K. 3D Sharpie Ink"),
      ("ai-code-art", "I. AI Code-Art Scene"),
      ("rhyme-xray", "N. Rhyme-Scheme X-Ray"),
      ("physics-stage", "Z. Zero-G Physics Stage"),
      ("concert-jumbotron", "U. Concert Jumbotron"),
      ("spider-verse", "H. Spider-Verse Ink"),
    ]
    for (id, label) in styleOptions {
      if id == "-" {
        styleMenu.addItem(NSMenuItem.separator())
        continue
      }
      let sItem = NSMenuItem(title: label, action: #selector(selectStyleFromMenu(_:)), keyEquivalent: "")
      sItem.representedObject = id
      styleMenu.addItem(sItem)
      styleMenuItems[id] = sItem
    }
    styleSubmenuItem.submenu = styleMenu
    menu.addItem(styleSubmenuItem)

    menu.addItem(withTitle: "Next Lyric Style", action: #selector(nextStyleFromMenu), keyEquivalent: "")
    menu.addItem(withTitle: "Toggle Border Ambilight", action: #selector(toggleBorderFromMenu), keyEquivalent: "")

    let sysAudioItem = NSMenuItem(
      title: "Internal Spotify Audio Tap (AirPods Safe)",
      action: #selector(toggleSystemAudioCapture),
      keyEquivalent: ""
    )
    sysAudioItem.state = .off
    menu.addItem(sysAudioItem)
    self.sysAudioMenuItem = sysAudioItem

    menu.addItem(NSMenuItem.separator())

    let ptw = NSMenuItem(
      title: "Play-to-Wake (Auto-Hide When Paused)",
      action: #selector(togglePlayToWake),
      keyEquivalent: ""
    )
    ptw.state = playToWakeEnabled ? .on : .off
    menu.addItem(ptw)
    self.playToWakeItem = ptw

    menu.addItem(NSMenuItem.separator())
    menu.addItem(withTitle: "Quit Lyric Canvas", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")

    item.menu = menu
    self.statusItem = item
  }

  @objc private func selectNormalMode() { switchWindowMode(.normal) }
  @objc private func selectFloatingMode() { switchWindowMode(.floating) }
  @objc private func selectWallpaperMode() { switchWindowMode(.wallpaper) }

  @objc private func selectStyleFromMenu(_ sender: NSMenuItem) {
    guard let styleId = sender.representedObject as? String else { return }
    updateStyleMenuCheckmarks(activeId: styleId)
    webView.evaluateJavaScript(
      "window.dispatchEvent(new CustomEvent('lyric-canvas-select-style', { detail: { styleId: '\(styleId)' } }))"
    )
  }

  @objc private func nextStyleFromMenu() {
    webView.evaluateJavaScript(
      "window.dispatchEvent(new CustomEvent('lyric-canvas-next-style'))"
    )
  }

  @objc private func toggleBorderFromMenu() {
    webView.evaluateJavaScript(
      "window.dispatchEvent(new CustomEvent('lyric-canvas-toggle-border'))"
    )
  }

  private func updateStyleMenuCheckmarks(activeId: String) {
    for (id, item) in styleMenuItems {
      item.state = id == activeId ? .on : .off
    }
  }

  private func updateMenuBarTicker(line: String, track: String, isPlaying: Bool) {
    let trimmed = line.trimmingCharacters(in: .whitespacesAndNewlines)
    if trimmed.isEmpty {
      statusItem?.button?.title = isPlaying ? "♫ Playing" : "♫ Lyric Canvas"
    } else {
      let clipped = trimmed.count > 34 ? String(trimmed.prefix(33)) + "…" : trimmed
      statusItem?.button?.title = "♫ \(clipped)"
    }
    trackMenuItem?.title = track.isEmpty ? "Not Playing" : track
  }

  private func handlePlayToWake(isPlaying: Bool) {
    guard playToWakeEnabled, currentMode == .normal else { return }
    autoHideWorkItem?.cancel()
    if isPlaying {
      if !window.isVisible {
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
      }
    } else {
      let work = DispatchWorkItem { [weak self] in
        guard let self = self, self.playToWakeEnabled, self.currentMode == .normal else { return }
        if !self.window.styleMask.contains(.fullScreen) {
          self.window.orderOut(nil)
        }
      }
      autoHideWorkItem = work
      DispatchQueue.main.asyncAfter(deadline: .now() + 5.0, execute: work)
    }
  }

  @objc private func togglePlayToWake() {
    playToWakeEnabled.toggle()
    UserDefaults.standard.set(playToWakeEnabled, forKey: "lyric_canvas_play_to_wake")
    playToWakeItem?.state = playToWakeEnabled ? .on : .off
    if !playToWakeEnabled {
      autoHideWorkItem?.cancel()
    }
  }

  // Grant microphone capture inside 127.0.0.1 WebView for Live Bass Sync (M)
  func webView(
    _ webView: WKWebView,
    requestMediaCapturePermissionFor origin: WKSecurityOrigin,
    initiatedByFrame frame: WKFrameInfo,
    type: WKMediaCaptureType,
    decisionHandler: @escaping (WKPermissionDecision) -> Void
  ) {
    if origin.host == "127.0.0.1" || origin.host == "localhost" {
      decisionHandler(.grant)
    } else {
      decisionHandler(.prompt)
    }
  }

  func windowDidEnterFullScreen(_ notification: Notification) {
    webView.evaluateJavaScript(
      "window.dispatchEvent(new CustomEvent('lyric-canvas-fullscreen', { detail: { isFullscreen: true } }))"
    )
  }

  func windowDidExitFullScreen(_ notification: Notification) {
    webView.evaluateJavaScript(
      "window.dispatchEvent(new CustomEvent('lyric-canvas-fullscreen', { detail: { isFullscreen: false } }))"
    )
  }

  // Retry once shortly if provisional navigation fails during socket startup
  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    let nsErr = error as NSError
    if nsErr.domain == NSURLErrorDomain && nsErr.code == NSURLErrorCancelled { return }
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
      if let url = URL(string: "http://127.0.0.1:5173/"), webView.url == nil {
        webView.load(URLRequest(url: url))
      }
    }
  }

  // Handle target=_blank or OAuth popups in the same window
  func webView(
    _ webView: WKWebView,
    createWebViewWith configuration: WKWebViewConfiguration,
    for navigationAction: WKNavigationAction,
    windowFeatures: WKWindowFeatures
  ) -> WKWebView? {
    if navigationAction.targetFrame == nil, let url = navigationAction.request.url {
      webView.load(URLRequest(url: url))
    }
    return nil
  }

  @objc private func reloadStage() {
    webView.reload()
  }

  private func setupMenus() {
    let mainMenu = NSMenu()

    let appMenuItem = NSMenuItem()
    mainMenu.addItem(appMenuItem)
    let appMenu = NSMenu()
    appMenu.addItem(withTitle: "About Lyric Canvas", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
    appMenu.addItem(NSMenuItem.separator())
    appMenu.addItem(withTitle: "Hide Lyric Canvas", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    appMenu.addItem(withTitle: "Quit Lyric Canvas", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    appMenuItem.submenu = appMenu

    let editMenuItem = NSMenuItem()
    mainMenu.addItem(editMenuItem)
    let editMenu = NSMenu(title: "Edit")
    editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
    editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
    editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
    editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
    editMenuItem.submenu = editMenu

    let viewMenuItem = NSMenuItem()
    mainMenu.addItem(viewMenuItem)
    let viewMenu = NSMenu(title: "View")
    viewMenu.addItem(withTitle: "Reload", action: #selector(reloadStage), keyEquivalent: "r")
    let fsItem = NSMenuItem(title: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
    fsItem.keyEquivalentModifierMask = [.command, .control]
    viewMenu.addItem(fsItem)
    viewMenuItem.submenu = viewMenu

    NSApp.mainMenu = mainMenu
  }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.setActivationPolicy(.regular)
app.delegate = delegate
app.run()
