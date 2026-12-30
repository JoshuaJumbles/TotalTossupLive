import SwiftUI

/**
 The Season, as a page of its own after the Night being played: a level
 up from a Sheet, the way the cover of a booklet is.

 A Sheet page shows a Night and where it sits in its Week. This one shows
 the Weeks and where they sit in the Season: the Season's score large at
 the top, then a row a Week, each with a pip for every Night in the
 colour of whoever won it and a box at the end for who took the Week.
 The boxes down the right are the Season's score, counted out.

 All of it is read off the live snapshot. A Week's Night-by-Night pips
 come from `WeekResult.nights`, which a Week that closed before the
 coordinator kept them does not have; such a Week shows its winner and
 blank pips.
 */
struct SeasonPage: View {
    let snapshot: ChannelSnapshot

    private var toWin: Int { snapshot.weeksPerSeason / 2 + 1 }

    var body: some View {
        VStack(spacing: 0) {
            Text("SEASON \(snapshot.seasonNumber)")
                .font(.system(size: 15, design: .rounded).weight(.black))
                .frame(maxWidth: .infinity, alignment: .leading)

            Spacer(minLength: 8)
            score
            Spacer(minLength: 12)

            VStack(spacing: 9) {
                ForEach(1...max(1, snapshot.weeksPerSeason), id: \.self) { week in
                    WeekRow(week: week, state: state(of: week), nightsPerWeek: snapshot.nightsPerWeek)
                }
            }

            Spacer(minLength: 12)
            allTime
        }
        .padding(.horizontal, 6)
        .padding(.top, 4)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(
            "Season \(snapshot.seasonNumber). Humans \(snapshot.seasonScore.humans), Demons \(snapshot.seasonScore.demons), first to \(toWin) Weeks."
        )
    }

    /// The Season's score, the one large thing on the page.
    private var score: some View {
        VStack(spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: 14) {
                Text("\(snapshot.seasonScore.humans)")
                    .foregroundStyle(Palette.humans)
                Text(":")
                    .font(.system(size: 44, design: .rounded).weight(.black))
                    .baselineOffset(8)
                Text("\(snapshot.seasonScore.demons)")
                    .foregroundStyle(Palette.demons)
            }
            .font(.system(size: 76, design: .rounded).weight(.black))
            .monospacedDigit()
            HStack(spacing: 8) {
                Text("HUMANS")
                Text("FIRST TO \(toWin)")
                    .foregroundStyle(Palette.fg.opacity(0.55))
                Text("DEMONS")
            }
            .font(.system(size: 11, design: .rounded).weight(.black))
        }
    }

    /// One level further up, kept small: every Season there has been.
    private var allTime: some View {
        HStack(spacing: 6) {
            Text("ALL TIME")
                .foregroundStyle(Palette.fg.opacity(0.55))
            Text("\(snapshot.lifetimeRecord.humans) : \(snapshot.lifetimeRecord.demons)")
                .monospacedDigit()
        }
        .font(.system(size: 11, design: .rounded).weight(.black))
        .frame(height: 20, alignment: .bottom)
    }

    private func state(of week: Int) -> WeekRow.State {
        if let done = snapshot.completedWeeks.first(where: { $0.weekNumber == week }) {
            return .won(by: done.winner, nights: done.nights ?? [])
        }
        if week == snapshot.weekNumber {
            // Between a Week being won and the next beginning, the Week
            // number is still the won one's, and it is in completedWeeks.
            return .playing(nights: snapshot.completedNights, night: snapshot.nightNumber)
        }
        return .ahead
    }
}

/// A Week of the Season: its number, a pip a Night, and who took it.
private struct WeekRow: View {
    enum State {
        case won(by: Side?, nights: [Side])
        case playing(nights: [Side], night: Int)
        case ahead
    }

    let week: Int
    let state: State
    let nightsPerWeek: Int

    private static let pip: CGFloat = 15

    private var nights: [Side] {
        switch state {
        case .won(_, let nights), .playing(let nights, _): return nights
        case .ahead: return []
        }
    }

    private var winner: Side? {
        if case .won(let side, _) = state { return side }
        return nil
    }

    /// The Night being played, counted from 0, in the Week being played.
    private var playing: Int? {
        if case .playing(let nights, let night) = state, night - 1 >= nights.count { return night - 1 }
        return nil
    }

    private var isAhead: Bool {
        if case .ahead = state { return true }
        return false
    }

    var body: some View {
        HStack(spacing: 6) {
            Text("WEEK \(week)")
                .font(.system(size: 11, design: .rounded).weight(.black))
                .frame(width: 50, alignment: .leading)
            HStack(spacing: 5) {
                ForEach(0..<nightsPerWeek, id: \.self) { i in
                    let side = i < nights.count ? nights[i] : nil
                    Circle()
                        .fill(side.map(Palette.side) ?? Palette.bg)
                        .overlay(
                            Circle().stroke(
                                Palette.fg.opacity(side != nil || playing == i ? 1 : 0.3),
                                lineWidth: playing == i ? 2.5 : 1.5
                            )
                        )
                        .frame(width: Self.pip, height: Self.pip)
                }
            }
            Spacer(minLength: 6)
            // Who took the Week. Down the page these add up to the score
            // at the top.
            Rectangle()
                .fill(winner.map(Palette.side) ?? Palette.bg)
                .overlay(Rectangle().stroke(Palette.fg.opacity(winner != nil ? 1 : 0.3), lineWidth: 2))
                .frame(width: 26, height: 20)
        }
        .opacity(isAhead ? 0.55 : 1)
    }
}
