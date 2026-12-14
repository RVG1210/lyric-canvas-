import ActivityKit
import SwiftUI
import WidgetKit

@available(iOS 16.2, *)
struct LyricCanvasLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: LyricActivityAttributes.self) { context in
      // Lock Screen / StandBy Live Activity Banner
      VStack(alignment: .leading, spacing: 6) {
        HStack {
          Image(systemName: context.state.isPlaying ? "waveform" : "pause.circle.fill")
            .foregroundColor(Color(red: 0.72, green: 1.0, blue: 0.0))
          Text(context.state.trackTitle)
            .font(.caption.weight(.semibold))
            .foregroundColor(.white.opacity(0.75))
            .lineLimit(1)
          Spacer()
          Text("LYRIC CANVAS")
            .font(.system(size: 9, weight: .bold, design: .monospaced))
            .foregroundColor(Color(red: 0.72, green: 1.0, blue: 0.0))
        }

        Text(context.state.currentLine)
          .font(.title3.weight(.heavy))
          .foregroundColor(.white)
          .lineLimit(2)
          .minimumScaleFactor(0.8)
      }
      .padding(.horizontal, 16)
      .padding(.vertical, 14)
      .activityBackgroundTint(Color(red: 0.04, green: 0.04, blue: 0.06))
      .activitySystemActionForegroundColor(Color(red: 0.72, green: 1.0, blue: 0.0))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Image(systemName: "music.note")
            .foregroundColor(Color(red: 0.72, green: 1.0, blue: 0.0))
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(context.state.isPlaying ? "LIVE" : "PAUSED")
            .font(.caption2.monospaced().bold())
            .foregroundColor(.white.opacity(0.7))
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(spacing: 4) {
            Text(context.state.currentLine)
              .font(.headline.bold())
              .foregroundColor(.white)
              .lineLimit(2)
              .multilineTextAlignment(.center)
            Text(context.state.trackTitle)
              .font(.caption2)
              .foregroundColor(.white.opacity(0.6))
              .lineLimit(1)
          }
        }
      } compactLeading: {
        Image(systemName: "waveform")
          .foregroundColor(Color(red: 0.72, green: 1.0, blue: 0.0))
      } compactTrailing: {
        Text(context.state.currentLine)
          .font(.caption2.bold())
          .lineLimit(1)
          .frame(maxWidth: 96)
      } minimal: {
        Image(systemName: "music.note")
          .foregroundColor(Color(red: 0.72, green: 1.0, blue: 0.0))
      }
    }
  }
}
