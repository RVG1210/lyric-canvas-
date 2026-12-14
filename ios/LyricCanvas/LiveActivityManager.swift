import ActivityKit
import Foundation

@available(iOS 16.2, *)
final class LiveActivityManager {
  static let shared = LiveActivityManager()
  private var currentActivity: Activity<LyricActivityAttributes>?
  private var lastLine: String = ""
  private var lastTrack: String = ""
  private var lastPlaying: Bool = false

  private init() {}

  func update(line: String, track: String, isPlaying: Bool) {
    let trimmedLine = line.trimmingCharacters(in: .whitespacesAndNewlines)
    let trimmedTrack = track.trimmingCharacters(in: .whitespacesAndNewlines)

    if trimmedTrack.isEmpty {
      end()
      return
    }

    if trimmedLine == lastLine && trimmedTrack == lastTrack && isPlaying == lastPlaying {
      return
    }
    lastLine = trimmedLine
    lastTrack = trimmedTrack
    lastPlaying = isPlaying

    let state = LyricActivityAttributes.ContentState(
      currentLine: trimmedLine.isEmpty ? "Listening on Spotify..." : trimmedLine,
      trackTitle: trimmedTrack,
      isPlaying: isPlaying
    )

    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }

    if let active = currentActivity ?? Activity<LyricActivityAttributes>.activities.first {
      currentActivity = active
      Task {
        await active.update(ActivityContent(state: state, staleDate: nil))
      }
      return
    }

    let attributes = LyricActivityAttributes()
    do {
      currentActivity = try Activity.request(
        attributes: attributes,
        content: ActivityContent(state: state, staleDate: nil),
        pushType: nil
      )
    } catch {
      // Live Activity unavailable or permission denied
    }
  }

  func end() {
    lastLine = ""
    lastTrack = ""
    lastPlaying = false
    guard let active = currentActivity ?? Activity<LyricActivityAttributes>.activities.first else {
      return
    }
    currentActivity = nil
    Task {
      await active.end(nil, dismissalPolicy: .immediate)
    }
  }
}
