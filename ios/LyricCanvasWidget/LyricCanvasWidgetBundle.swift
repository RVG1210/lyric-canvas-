import SwiftUI
import WidgetKit

@main
struct LyricCanvasWidgetBundle: WidgetBundle {
  var body: some Widget {
    if #available(iOS 16.2, *) {
      LyricCanvasLiveActivity()
    }
  }
}
