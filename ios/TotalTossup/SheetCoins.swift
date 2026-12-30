import SwiftUI

/**
 Where a Sheet's coins are drawn.

 On paper there are no coins on a Sheet: the coin is in your hand. The
 page layout keeps that -- the Sheet is the page, and the round's coins
 sit in a panel of their own below it (see WatchPage). The older layout
 draws them straight under the Sheet's art.

 A Sheet does not need to know which. It wraps its coins in `SheetCoins`,
 which draws them in place, or, when the layout has docked them, hands
 them up to whoever reads `DockedCoinsKey` and takes no room itself.
 That keeps what the coins look like with the Family that knows --
 Incantation's stand in pairs, Maze names its bonus flip -- while the
 layout decides where they go.
 */
struct SheetCoins<Content: View>: View {
    @Environment(\.coinsDocked) private var docked
    /// For a Family whose Sheet never drew coins of its own (the round
    /// shows on its grid): nothing in place, coins only in the dock.
    var dockedOnly = false
    @ViewBuilder let content: () -> Content

    var body: some View {
        if docked {
            Color.clear
                .frame(width: 0, height: 0)
                .preference(key: DockedCoinsKey.self, value: DockedCoins(view: AnyView(content())))
        } else if !dockedOnly {
            content()
        }
    }
}

/// The coins a Sheet handed up, for the layout to place.
struct DockedCoins {
    let view: AnyView
}

struct DockedCoinsKey: PreferenceKey {
    static let defaultValue: DockedCoins? = nil

    static func reduce(value: inout DockedCoins?, nextValue: () -> DockedCoins?) {
        value = nextValue() ?? value
    }
}

private struct CoinsDockedKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    /// true when the layout draws the round's coins itself, off the Sheet.
    var coinsDocked: Bool {
        get { self[CoinsDockedKey.self] }
        set { self[CoinsDockedKey.self] = newValue }
    }
}

extension View {
    /// Padding for coins drawn under a Sheet's art, dropped when the
    /// layout has docked them: there the panel does the spacing.
    func undockedPadding(_ edges: Edge.Set, _ length: CGFloat) -> some View {
        modifier(UndockedPadding(edges: edges, length: length))
    }
}

private struct UndockedPadding: ViewModifier {
    @Environment(\.coinsDocked) private var docked
    let edges: Edge.Set
    let length: CGFloat

    func body(content: Content) -> some View {
        content.padding(edges, docked ? 0 : length)
    }
}
