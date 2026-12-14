import ActivityKit
import Foundation

@available(iOS 16.2, *)
struct LyricActivityAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    var currentLine: String
    var trackTitle: String
    var isPlaying: Bool
  }

  var stageName: String = "Lyric Canvas"
}
