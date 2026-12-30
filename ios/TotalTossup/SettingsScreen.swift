import SwiftUI

/**
 The viewer's own settings, as a sheet over whatever they were watching.

 A sheet and not a tab: these are set once and left, and the tab bar is
 for places to be. Colour is the only one so far. Sound will be the next,
 and is the reason this is a screen and not a single switch.
 */
struct SettingsScreen: View {
    let dismiss: () -> Void

    /// Read so the sheet redraws when the scheme changes. The palette is
    /// what is actually switched -- see Palette.
    @AppStorage(Palette.key) private var schemeName = Scheme.classic.name

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack {
                Text("SETTINGS")
                    .font(.system(.title2, design: .rounded).weight(.black))
                Spacer()
                Button(action: dismiss) {
                    Text("DONE")
                        .font(.caption.weight(.black))
                        .foregroundStyle(Palette.bg)
                        .fixedSize()
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(Palette.fg)
                }
                .buttonStyle(.plain)
            }

            VStack(alignment: .leading, spacing: 10) {
                Text("COLOR")
                    .font(.system(size: 11, design: .rounded).weight(.black))
                    .foregroundStyle(Palette.fg.opacity(0.6))
                HStack(spacing: 12) {
                    ForEach(Scheme.all) { scheme in
                        Button {
                            Palette.use(scheme)
                            schemeName = scheme.name
                        } label: {
                            Swatch(scheme: scheme, chosen: scheme == Palette.scheme)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(scheme.name)
                        .accessibilityAddTraits(scheme == Palette.scheme ? .isSelected : [])
                    }
                }
            }

            Spacer(minLength: 0)
        }
        .padding(20)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Palette.bg.ignoresSafeArea())
        .foregroundStyle(Palette.fg)
        .id(schemeName)
        .preferredColorScheme(Palette.scheme.isDark ? .dark : .light)
    }
}

/// A scheme shown as a scrap of its own page: its paper, its ink, a
/// mark from each side.
private struct Swatch: View {
    let scheme: Scheme
    let chosen: Bool

    var body: some View {
        VStack(spacing: 8) {
            VStack(spacing: 8) {
                HStack(spacing: 8) {
                    Circle().fill(scheme.humans).frame(width: 18, height: 18)
                    Circle().fill(scheme.demons).frame(width: 18, height: 18)
                }
                RoundedRectangle(cornerRadius: 1).fill(scheme.fg).frame(width: 52, height: 4)
                RoundedRectangle(cornerRadius: 1).fill(scheme.card).frame(width: 52, height: 10)
                    .overlay(Rectangle().stroke(scheme.fg, lineWidth: 1.5))
            }
            .frame(maxWidth: .infinity)
            .frame(height: 92)
            .background(scheme.bg)
            // The frame is drawn in the sheet's ink, not the swatch's, so
            // a dark swatch still has an edge on a dark sheet.
            .overlay(Rectangle().stroke(Palette.fg, lineWidth: chosen ? 4 : 1.5))

            Text(scheme.name.uppercased())
                .font(.system(size: 12, design: .rounded).weight(.black))
                .foregroundStyle(Palette.fg.opacity(chosen ? 1 : 0.55))
        }
    }
}
