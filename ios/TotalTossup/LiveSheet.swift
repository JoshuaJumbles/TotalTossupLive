import SwiftUI

/**
 The Sheet being played, drawn by whichever Family's renderer this build
 has for it, or nothing at all when it has none.

 Its own view so that both layouts draw the same thing: the older
 scoreboard page and the page layout (see WatchPage) differ in what goes
 round the Sheet, never in the Sheet.
 */
struct LiveSheet: View {
    let snapshot: ChannelSnapshot

    var body: some View {
        if let night = snapshot.bestOfNight, let sheet = snapshot.bestOfSheet {
            BattleSheet(snapshot: snapshot, night: night, sheet: sheet)
        } else if let night = snapshot.teamworkNight,
                  let sheet = snapshot.teamworkSheet,
                  let art = TeamworkArt.forStyle(snapshot.sheetStyle) {
            // All six Teamwork Sheets, one renderer. The art
            // lookup is by sheetStyle, so a seventh Sheet
            // arriving before its art does falls through to
            // the scoreboard rather than crashing.
            TeamworkSheet(snapshot: snapshot, night: night, config: sheet, art: art)
                .background(gridCoins(night.currentRound.flips))
        } else if let night = snapshot.trifectaNight,
                  let sheet = snapshot.trifectaSheet,
                  let art = TrifectaArt.forStyle(snapshot.sheetStyle),
                  let marks = TrifectaMarkArt.forStyle(snapshot.sheetStyle) {
            // Trifecta needs its mark paths as well as its
            // art, so a Sheet whose marks have not been
            // extracted yet falls through to the scoreboard
            // rather than drawing a scene with no ink.
            TrifectaSheet(snapshot: snapshot, night: night, config: sheet, art: art, marks: marks)
                .background(gridCoins(night.currentRound.flips))
        } else if let night = snapshot.rpfNight, let sheet = snapshot.rpfSheet {
            RpfSheet(snapshot: snapshot, night: night, config: sheet)
        } else if let night = snapshot.creationNight,
                  let sheet = snapshot.creationSheet,
                  let art = CreationArt.forStyle(snapshot.sheetStyle),
                  let fills = CreationFillArt.forStyle(snapshot.sheetStyle) {
            // Like Trifecta, a Sheet whose fills have not been
            // generated yet falls through to the scoreboard
            // rather than showing a scene nothing fills in.
            CreationSheet(snapshot: snapshot, night: night, config: sheet, art: art, fills: fills)
                .background(gridCoins(night.currentRound.flips))
        } else if let night = snapshot.flashpointNight,
                  let sheet = snapshot.flashpointSheet,
                  let art = FlashpointArt.forStyle(snapshot.sheetStyle) {
            FlashpointSheet(snapshot: snapshot, night: night, config: sheet, art: art)
                .background(gridCoins(night.currentRound.flips))
        } else if let night = snapshot.mazeNight,
                  let art = MazeSheetArt.forStyle(snapshot.sheetStyle) {
            MazeSheet(snapshot: snapshot, night: night, art: art)
        } else if let night = snapshot.incantationNight,
                  let art = IncantationSheetArt.forStyle(snapshot.sheetStyle) {
            IncantationSheet(snapshot: snapshot, night: night, art: art)
        } else if let night = snapshot.moshpitNight,
                  let sheet = snapshot.moshpitSheet,
                  let art = MoshpitSheetArt.forSheet(snapshot.sheetId),
                  let board = MoshpitBoard(config: sheet, art: art) {
            // Moshpit's Sheets share one style and are told
            // apart by id, so that is what the art goes by. A
            // Sheet added to the coordinator since this build
            // falls through to the scoreboard.
            MoshpitSheet(snapshot: snapshot, night: night, config: sheet, board: board)
        }
    }

    /// The round's coins for a Family that shows a round on its grid and
    /// so never drew any: four flips, and only where the layout docks
    /// them (see SheetCoins).
    private func gridCoins(_ flips: [Flip]) -> some View {
        SheetCoins(dockedOnly: true) { CoinRow(flips: flips, slots: 4) }
    }
}
