import SwiftUI

/**
 The page layout's live screen: the Sheet as a page, the round's coins in
 a panel below it, and a strip for hope below that.

 A trial, behind the launch setting `-ttl.layout page` (see ContentView).
 It follows the order of a paper Sheet. The Night's name and the Night's
 score are part of each Sheet's own art; the only thing the page adds is
 the Week, as a row of pips at its foot. The Season lives a level up, on
 a screen of its own that is not built yet.

 The slivers either side are the neighbouring pages -- the Night before,
 and the Season overview after. They are only drawn for now: nothing
 swipes.
 */
struct WatchPage: View {
    let snapshot: ChannelSnapshot

    /// The Sheet's height at the page's full width, measured so a tall
    /// Sheet can be shrunk to fit instead of running under the coins.
    @State private var sheetHeight: CGFloat = 0

    private static let sliver: CGFloat = 5
    private static let gap: CGFloat = 7
    private static let inset: CGFloat = 8
    private static let pipsHeight: CGFloat = 28
    private static let coinsHeight: CGFloat = 104
    /// How far the page's own edge sits in from the screen's.
    private static var margin: CGFloat { sliver + gap }

    var body: some View {
        VStack(spacing: 10) {
            VStack(spacing: 10) {
                GeometryReader { geo in page(in: geo.size) }
                coinPanel
            }
            // The coins the Sheet handed up, laid over the panel that was
            // left for them.
            .overlayPreferenceValue(DockedCoinsKey.self, alignment: .bottom) { coins in
                if let coins {
                    FitWidth(maxScale: 1.25) { coins.view }
                        .frame(height: Self.coinsHeight)
                        .padding(.horizontal, Self.margin + 12)
                }
            }
            HopeStrip()
                .padding(.horizontal, Self.margin)
        }
        .environment(\.coinsDocked, true)
    }

    // MARK: - The page

    private func page(in size: CGSize) -> some View {
        let pageWidth = size.width - 2 * Self.margin
        let sheetWidth = pageWidth - 2 * Self.inset
        let room = size.height - 2 * Self.inset - Self.pipsHeight
        let scale = sheetHeight > 0 ? min(1, room / sheetHeight) : 1

        return HStack(spacing: Self.gap) {
            neighbour(height: size.height)
            VStack(spacing: 0) {
                Spacer(minLength: 0)
                LiveSheet(snapshot: snapshot)
                    .frame(width: sheetWidth)
                    .fixedSize(horizontal: false, vertical: true)
                    .background {
                        GeometryReader { sheet in
                            Color.clear.preference(key: SheetHeightKey.self, value: sheet.size.height)
                        }
                    }
                    .scaleEffect(scale, anchor: .top)
                    .frame(width: sheetWidth, height: sheetHeight > 0 ? sheetHeight * scale : nil, alignment: .top)
                Spacer(minLength: 0)
                WeekPips(snapshot: snapshot)
                    .frame(height: Self.pipsHeight, alignment: .bottom)
            }
            .padding(Self.inset)
            .frame(width: pageWidth, height: size.height)
            .background(Palette.bg)
            .overlay(Rectangle().stroke(Palette.fg, lineWidth: 2))
            neighbour(height: size.height)
        }
        .onPreferenceChange(SheetHeightKey.self) { sheetHeight = $0 }
    }

    /// The edge of the page next door, a little shorter than this one so
    /// it reads as lying behind it.
    private func neighbour(height: CGFloat) -> some View {
        Rectangle()
            .fill(Palette.card)
            .overlay(Rectangle().stroke(Palette.fg.opacity(0.55), lineWidth: 1.5))
            .frame(width: Self.sliver + 2, height: max(0, height - 20))
            .frame(width: Self.sliver, alignment: .center)
            .clipped()
    }

    // MARK: - The coins

    /// The room the round's coins are drawn in, with the phase running
    /// along its top edge. The coin-flipping hand will live here.
    private var coinPanel: some View {
        VStack(spacing: 0) {
            PhaseLine(snapshot: snapshot)
            Palette.card.opacity(0.5)
        }
        .frame(height: Self.coinsHeight)
        .padding(.horizontal, Self.margin)
    }
}

/// Draws its content as large as `maxScale` allows, or smaller if that
/// is what it takes to fit the width: Incantation's six coins in pairs
/// are wider than the panel at the size four coins sit well at.
private struct FitWidth<Content: View>: View {
    let maxScale: CGFloat
    @ViewBuilder let content: () -> Content
    @State private var natural: CGFloat = 0

    var body: some View {
        GeometryReader { geo in
            let scale = natural > 0 ? min(maxScale, geo.size.width / natural) : 1
            content()
                .fixedSize()
                .background {
                    GeometryReader { inner in
                        Color.clear.preference(key: NaturalWidthKey.self, value: inner.size.width)
                    }
                }
                .scaleEffect(scale)
                .frame(width: geo.size.width, height: geo.size.height)
        }
        .onPreferenceChange(NaturalWidthKey.self) { natural = $0 }
    }
}

private struct NaturalWidthKey: PreferenceKey {
    static let defaultValue: CGFloat = 0

    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
        value = max(value, nextValue())
    }
}

private struct SheetHeightKey: PreferenceKey {
    static let defaultValue: CGFloat = 0

    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
        value = max(value, nextValue())
    }
}

/// The Week so far: a pip a Night, in the winner's colour once it is won,
/// with the Night being played outlined heavily.
private struct WeekPips: View {
    let snapshot: ChannelSnapshot

    var body: some View {
        HStack(spacing: 5) {
            Text("WEEK \(snapshot.weekNumber)")
                .font(.system(size: 11, design: .rounded).weight(.black))
                .foregroundStyle(Palette.fg.opacity(0.7))
                .fixedSize()
                .padding(.trailing, 3)
            ForEach(0..<snapshot.nightsPerWeek, id: \.self) { index in
                let winner = index < snapshot.completedNights.count ? snapshot.completedNights[index] : nil
                let playing = index == snapshot.nightNumber - 1 && winner == nil
                RoundedRectangle(cornerRadius: 2)
                    .fill(winner.map(Palette.side) ?? Palette.bg)
                    .overlay(
                        RoundedRectangle(cornerRadius: 2)
                            .stroke(Palette.fg.opacity(playing || winner != nil ? 1 : 0.45), lineWidth: playing ? 2.5 : 1.5)
                    )
                    .frame(height: 13)
            }
        }
    }
}

/// How far through the phase the channel is, as a hairline. The same
/// clock the old phase card ran on: two timestamps and this phone's own.
private struct PhaseLine: View {
    let snapshot: ChannelSnapshot

    var body: some View {
        TimelineView(.periodic(from: .now, by: 1.0 / 20.0)) { context in
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Palette.fg.opacity(0.15)
                    Palette.fg.frame(width: geo.size.width * snapshot.progress(at: context.date))
                }
            }
            .frame(height: 3)
        }
    }
}

/**
 A stand-in for hope, to judge the room it takes and nothing more.

 It counts a point for every ten seconds this screen has been up, which
 is the one part of the idea that is settled: watching earns. Nothing is
 kept, staked or shared, and the numbers mean nothing yet.
 */
private struct HopeStrip: View {
    @State private var since = Date.now

    var body: some View {
        TimelineView(.periodic(from: .now, by: 0.25)) { context in
            let watched = max(0, context.date.timeIntervalSince(since))
            let earned = Int(watched / 10)
            let toNext = watched.truncatingRemainder(dividingBy: 10) / 10
            VStack(spacing: 5) {
                HStack {
                    Text("HOPE")
                        .font(.system(size: 11, design: .rounded).weight(.black))
                        .foregroundStyle(Palette.fg.opacity(0.7))
                    Spacer()
                    Text("+\(earned) tonight")
                        .font(.system(size: 12, design: .rounded).weight(.heavy).monospacedDigit())
                        .foregroundStyle(Palette.humans)
                }
                GeometryReader { geo in
                    ZStack(alignment: .leading) {
                        Palette.card
                        Palette.humans.frame(width: geo.size.width * toNext)
                    }
                }
                .frame(height: 6)
                .overlay(Rectangle().stroke(Palette.fg, lineWidth: 1.5))
            }
        }
    }
}

// MARK: - The tabs

/// The page layout's destinations. Only Watch and History are real.
enum PageTab: CaseIterable {
    case watch, hope, history, booklets

    var title: String {
        switch self {
        case .watch: return "WATCH"
        case .hope: return "HOPE"
        case .history: return "HISTORY"
        case .booklets: return "BOOKLETS"
        }
    }

    var symbol: String {
        switch self {
        case .watch: return "eye"
        case .hope: return "heart"
        case .history: return "chart.line.uptrend.xyaxis"
        case .booklets: return "book"
        }
    }
}

struct PageTabBar: View {
    @Binding var tab: PageTab

    var body: some View {
        HStack(spacing: 0) {
            ForEach(PageTab.allCases, id: \.self) { item in
                Button { tab = item } label: {
                    VStack(spacing: 3) {
                        Image(systemName: item.symbol)
                            .font(.system(size: 18, weight: item == tab ? .bold : .regular))
                        Text(item.title)
                            .font(.system(size: 9, design: .rounded).weight(.black))
                    }
                    .foregroundStyle(Palette.fg.opacity(item == tab ? 1 : 0.4))
                    .frame(maxWidth: .infinity)
                    .padding(.top, 8)
                    .padding(.bottom, 2)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(item.title.capitalized)
            }
        }
        .background(Palette.bg)
        .overlay(alignment: .top) { Rectangle().fill(Palette.fg).frame(height: 2) }
    }
}

/// A destination with nothing behind it yet, so its tab has somewhere to go.
struct PlaceholderScreen: View {
    let title: String
    let note: String

    var body: some View {
        VStack(spacing: 8) {
            Text(title)
                .font(.system(.title, design: .rounded).weight(.black))
            Text(note)
                .font(.subheadline.weight(.medium))
                .multilineTextAlignment(.center)
                .foregroundStyle(Palette.fg.opacity(0.6))
                .padding(.horizontal, 40)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
