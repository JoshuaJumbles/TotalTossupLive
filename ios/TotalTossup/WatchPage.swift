import SwiftUI

/**
 The page layout's live screen: a booklet of pages to leaf through, the
 round's coins in a panel below it, and a strip for hope below that.

 A trial, behind the launch setting `-ttl.layout page` (see ContentView).

 The pages are the Week as a booklet. The Night being played is the one
 in front; behind it to the left are the Week's finished Nights, each as
 it stood when it was won, and after it to the right is the Season (see
 SeasonPage). The edge of the page either side shows, and a swipe or a
 tap on that edge turns to it.

 Each Sheet page follows the order of a paper Sheet. The Night's name and
 the Night's score are part of the Sheet's own art; the only thing the
 page adds is the Week's score, at its foot.

 The coins and hope stay put while the pages turn, and stay live. On
 paper the coin is in your hand, not on the page, and here it is what
 says a Night is still being played while you look back at another.
 */
struct WatchPage: View {
    let snapshot: ChannelSnapshot
    /// The page in front, or nil to follow the channel. Owned above, so
    /// the Watch tab can bring the live Night back.
    @Binding var leaf: Leaf?

    @StateObject private var finished: WeekNightsStore

    init(snapshot: ChannelSnapshot, leaf: Binding<Leaf?>) {
        self.snapshot = snapshot
        _leaf = leaf
        _finished = StateObject(wrappedValue: WeekNightsStore(channelId: snapshot.channelId))
    }

    private static let coinsHeight: CGFloat = 136
    /// How far a page's own edge sits in from the screen's.
    private static var margin: CGFloat { Leaves<EmptyView>.peek + Leaves<EmptyView>.gap }

    /// The Week's finished Nights that lie behind the one in front.
    private var past: [ChannelSnapshot] {
        finished.nights.filter {
            $0.seasonNumber == snapshot.seasonNumber
                && $0.weekNumber == snapshot.weekNumber
                && $0.nightNumber < snapshot.nightNumber
        }
    }

    private var live: Leaf { .night(snapshot.nightNumber) }

    private var leaves: [Leaf] {
        past.map { .night($0.nightNumber) } + [live, .season]
    }

    /// Where the channel itself is: on a Night, or between Weeks, looking
    /// at how the Season stands.
    private var following: Leaf {
        switch snapshot.phase {
        case .seasonOverview, .seasonLaunch: return .season
        default: return live
        }
    }

    private var current: Leaf {
        if let leaf, leaves.contains(leaf) { return leaf }
        return following
    }

    var body: some View {
        VStack(spacing: 10) {
            VStack(spacing: 10) {
                Leaves(leaves: leaves, current: current, turn: turn) { leaf, near in
                    page(leaf, near: near)
                }
                coinPanel
            }
            // The coins the live Sheet handed up, laid over the panel that
            // was left for them.
            .overlayPreferenceValue(DockedCoinsKey.self, alignment: .bottom) { coins in
                if let coins {
                    Fit { coins.view }
                        // Clear of the phase line along the panel's top.
                        .frame(height: Self.coinsHeight - 6)
                        .padding(.horizontal, Self.margin + 8)
                }
            }
            HopeStrip()
                .padding(.horizontal, Self.margin)
        }
        .environment(\.coinsDocked, true)
        .environment(\.flipClock, snapshot.flipClock)
        // Once a Night: the count of finished Nights is the only thing
        // that can add one.
        .task(id: FinishedKey(snapshot)) {
            if !snapshot.completedNights.isEmpty { await finished.load() }
        }
        // A page held in front is held by its Night's number, and that
        // number means another page once the Night or the Week moves on.
        .onChange(of: snapshot.nightNumber) { old, _ in
            if leaf == .night(old) { leaf = nil }
        }
        .onChange(of: snapshot.weekNumber) {
            if leaf != .season { leaf = nil }
        }
    }

    private func turn(to leaf: Leaf) {
        self.leaf = leaf == following ? nil : leaf
    }

    // MARK: - The pages

    @ViewBuilder
    private func page(_ leaf: Leaf, near: Bool) -> some View {
        switch leaf {
        case .season:
            Paper { if near { SeasonPage(snapshot: snapshot) } }
        case .night(let number) where number == snapshot.nightNumber:
            // Always drawn, however far away: its coins are the ones in
            // the panel.
            SheetPage(snapshot: snapshot)
        case .night(let number):
            Group {
                if near, let night = past.first(where: { $0.nightNumber == number }) {
                    SheetPage(snapshot: night)
                } else {
                    Paper {}
                }
            }
            // A finished Night has coins too, and they are not the ones
            // being tossed.
            .transformPreference(DockedCoinsKey.self) { $0 = nil }
        }
    }

    // MARK: - The coins

    /// The room the round's coins are tossed in (see CoinToss), with the
    /// phase running along its top edge.
    private var coinPanel: some View {
        VStack(spacing: 0) {
            PhaseLine(snapshot: snapshot)
            Palette.card.opacity(0.5)
        }
        .frame(height: Self.coinsHeight)
        .padding(.horizontal, Self.margin)
    }
}

/// One page of the booklet.
enum Leaf: Hashable {
    /// A Night of the Week in progress, by its number.
    case night(Int)
    case season
}

/// What the finished Nights are fetched against: it changes when there is
/// another one, and when the Week they belong to does.
private struct FinishedKey: Equatable {
    let season: Int
    let week: Int
    let finished: Int

    init(_ snapshot: ChannelSnapshot) {
        season = snapshot.seasonNumber
        week = snapshot.weekNumber
        finished = snapshot.completedNights.count
    }
}

/**
 Pages side by side, one in front and the edges of its neighbours showing.

 The page in front is centred whatever is beside it. Which one that is
 belongs to the caller, by name and not by position, so a page added
 behind the one being read does not move it.

 A hand-rolled pager, where a paging scroll view was the obvious thing:
 a scroll view keeps an offset, and an offset is exactly what goes wrong
 when the Night ends and a page appears to the left of the one in front.
 */
private struct Leaves<Page: View>: View {
    let leaves: [Leaf]
    let current: Leaf
    let turn: (Leaf) -> Void
    /// The page for a leaf, and whether it is in front or next to it:
    /// only those can be seen, so only those need drawing.
    @ViewBuilder let page: (Leaf, Bool) -> Page

    @GestureState(resetTransaction: Transaction(animation: .snappy(duration: 0.35)))
    private var drag: CGFloat = 0

    /// How much of a neighbour shows.
    static var peek: CGFloat { 12 }
    static var gap: CGFloat { 8 }

    var body: some View {
        GeometryReader { geo in
            let inset = Self.peek + Self.gap
            let width = max(0, geo.size.width - 2 * inset)
            let step = width + Self.gap
            let index = leaves.firstIndex(of: current) ?? 0
            let pull = resisted(drag, at: index)

            HStack(spacing: Self.gap) {
                ForEach(Array(leaves.enumerated()), id: \.element) { i, leaf in
                    // 0 in front, 1 a whole page away.
                    let away = step > 0 ? min(1, abs(CGFloat(i - index) * step + pull) / step) : 0
                    page(leaf, abs(i - index) <= 1)
                        .frame(width: width, height: geo.size.height)
                        // A page not in front lies a little behind.
                        .scaleEffect(1 - 0.05 * away)
                        .contentShape(Rectangle())
                        .onTapGesture { if leaf != current { turn(leaf) } }
                        .accessibilityHidden(leaf != current)
                }
            }
            .offset(x: inset - CGFloat(index) * step + pull)
            .frame(width: geo.size.width, height: geo.size.height, alignment: .leading)
            .animation(.snappy(duration: 0.4), value: current)
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 15)
                    .updating($drag) { value, drag, _ in drag = value.translation.width }
                    .onEnded { value in
                        // Where the swipe was heading, so a flick turns
                        // the page without being dragged half across.
                        let heading = value.predictedEndTranslation.width
                        let by = heading < -step / 3 ? 1 : heading > step / 3 ? -1 : 0
                        let target = min(max(index + by, 0), leaves.count - 1)
                        if target != index { turn(leaves[target]) }
                    }
            )
        }
        .clipped()
    }

    /// A drag past the first or last page gives, but only a little.
    private func resisted(_ drag: CGFloat, at index: Int) -> CGFloat {
        let pastStart = index == 0 && drag > 0
        let pastEnd = index == leaves.count - 1 && drag < 0
        return pastStart || pastEnd ? drag / 4 : drag
    }
}

/// A sheet of paper the size of a page, with whatever is printed on it.
struct Paper<Content: View>: View {
    @ViewBuilder let content: () -> Content

    static var inset: CGFloat { 8 }

    var body: some View {
        ZStack { content() }
            .padding(Self.inset)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Palette.bg)
            .overlay(Rectangle().stroke(Palette.fg, lineWidth: 2))
    }
}

/// A Night's Sheet as a page: the Sheet, shrunk if it is too tall to fit,
/// and the Week's score at the foot.
private struct SheetPage: View {
    let snapshot: ChannelSnapshot

    /// The Sheet's height at the page's full width, measured so a tall
    /// Sheet can be shrunk to fit instead of running off the page.
    @State private var sheetHeight: CGFloat = 0

    private static let scoreHeight: CGFloat = 32

    var body: some View {
        Paper {
            GeometryReader { geo in
                let room = geo.size.height - Self.scoreHeight
                let scale = sheetHeight > 0 ? min(1, room / sheetHeight) : 1
                VStack(spacing: 0) {
                    Spacer(minLength: 0)
                    LiveSheet(snapshot: snapshot)
                        .frame(width: geo.size.width)
                        .fixedSize(horizontal: false, vertical: true)
                        .background {
                            GeometryReader { sheet in
                                Color.clear.preference(key: SheetHeightKey.self, value: sheet.size.height)
                            }
                        }
                        .scaleEffect(scale, anchor: .top)
                        .frame(width: geo.size.width, height: sheetHeight > 0 ? sheetHeight * scale : nil, alignment: .top)
                    Spacer(minLength: 0)
                    WeekScore(snapshot: snapshot)
                        .frame(height: Self.scoreHeight, alignment: .bottom)
                }
                .frame(width: geo.size.width, height: geo.size.height)
            }
        }
        .onPreferenceChange(SheetHeightKey.self) { sheetHeight = $0 }
    }
}

/// Draws its content at the largest size that fits, keeping its shape.
/// The coins are laid out at the size they were drawn at, and this is
/// what makes a row of four and a row of six both fill the panel.
private struct Fit<Content: View>: View {
    @ViewBuilder let content: () -> Content
    @State private var natural = CGSize.zero

    var body: some View {
        GeometryReader { geo in
            let scale = natural.width > 0 && natural.height > 0
                ? min(geo.size.width / natural.width, geo.size.height / natural.height)
                : 1
            content()
                .fixedSize()
                .background {
                    GeometryReader { inner in
                        Color.clear.preference(key: NaturalSizeKey.self, value: inner.size)
                    }
                }
                .scaleEffect(scale)
                .frame(width: geo.size.width, height: geo.size.height)
        }
        .onPreferenceChange(NaturalSizeKey.self) { natural = $0 }
    }
}

private struct NaturalSizeKey: PreferenceKey {
    static let defaultValue = CGSize.zero

    static func reduce(value: inout CGSize, nextValue: () -> CGSize) {
        let next = nextValue()
        value = CGSize(width: max(value.width, next.width), height: max(value.height, next.height))
    }
}

private struct SheetHeightKey: PreferenceKey {
    static let defaultValue: CGFloat = 0

    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) {
        value = max(value, nextValue())
    }
}

/**
 The Week's score, set out the way it is printed on a paper Sheet: the
 two sides named at either end, and between them a pip for each Night a
 side needs, filled from the outside in.

 Whoever's pips reach the middle first has the Week, so who is ahead and
 whether this Night could settle it both read at a glance.

 Nights won earlier are inked black and the latest one is in its
 winner's colour, the way a new mark goes on in coloured pen over the
 printed score. It keeps the colour until the next Night is won: a
 Night's result is only up for a moment, too short to carry it alone.
 */
private struct WeekScore: View {
    let snapshot: ChannelSnapshot

    private static let pip: CGFloat = 13

    /// A Week goes to the first side with more than half its Nights.
    private var toWin: Int { snapshot.nightsPerWeek / 2 + 1 }

    /// Who won the latest finished Night of this Week, if any has been.
    private var fresh: Side? { snapshot.completedNights.last }

    var body: some View {
        VStack(spacing: 3) {
            Text("WEEK \(snapshot.weekNumber)")
                .font(.system(size: 9, design: .rounded).weight(.black))
                .foregroundStyle(Palette.fg.opacity(0.55))
            HStack(spacing: 8) {
                name("HUMANS")
                pips(.humans)
                Text(":")
                    .font(.system(size: 13, design: .rounded).weight(.black))
                    .padding(.bottom, 2)
                pips(.demons)
                name("DEMONS")
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(
            "Week \(snapshot.weekNumber). Humans \(snapshot.weekScore.humans), Demons \(snapshot.weekScore.demons), first to \(toWin)."
        )
    }

    private func name(_ text: String) -> some View {
        Text(text)
            .font(.system(size: 11, design: .rounded).weight(.black))
            .fixedSize()
    }

    private func pips(_ side: Side) -> some View {
        let won = min(snapshot.weekScore[side], toWin)
        return HStack(spacing: 5) {
            ForEach(0..<toWin, id: \.self) { slot in
                // Counted from the outside: Humans from the left edge,
                // Demons from the right.
                let rank = side == .humans ? slot : toWin - 1 - slot
                let filled = rank < won
                let isFresh = filled && rank == won - 1 && fresh == side
                Circle()
                    .fill(filled ? (isFresh ? Palette.side(side) : Palette.fg) : Palette.bg)
                    .overlay(Circle().stroke(Palette.fg, lineWidth: 1.5))
                    .frame(width: Self.pip, height: Self.pip)
            }
        }
        .animation(.easeOut(duration: 0.3), value: snapshot.completedNights.count)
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
    /// Called when the tab already in front is tapped again.
    var again: () -> Void = {}

    var body: some View {
        HStack(spacing: 0) {
            ForEach(PageTab.allCases, id: \.self) { item in
                Button { if tab == item { again() } else { tab = item } } label: {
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
