import Foundation

/**
 The finished Nights of the Week in progress, for leafing back through.

 The coordinator keeps each as the channel's snapshot at the moment the
 Night was won (worker/src/weekNights.ts), so each decodes with the same
 decoder as the live one and draws with the same Sheets.

 Fetched, not pushed: a finished Night never changes, and the live
 snapshot already says how many there are. `load` is called when that
 count moves, which is once a Night.

 A failure is silent and keeps whatever was there. Leafing back is an
 extra; a channel that cannot serve it is still a channel to watch.
 */
@MainActor
final class WeekNightsStore: ObservableObject {
    @Published private(set) var nights: [ChannelSnapshot] = []

    private let channelId: String

    init(channelId: String) {
        self.channelId = channelId
    }

    func load() async {
        var request = URLRequest(url: Endpoints.nights(channelId: channelId))
        // The coordinator sends `no-store`; said from this end as well,
        // as HistoryStore does and for the reason it gives.
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.timeoutInterval = 15

        guard let (data, response) = try? await URLSession.shared.data(for: request),
              let http = response as? HTTPURLResponse, http.statusCode == 200,
              let week = try? JSONDecoder().decode(WeekNights.self, from: data)
        else { return }
        nights = week.nights
    }
}

private struct WeekNights: Decodable {
    let nights: [ChannelSnapshot]

    private enum CodingKeys: String, CodingKey { case nights }
    private struct Unread: Decodable {}

    init(from decoder: Decoder) throws {
        var list = try decoder.container(keyedBy: CodingKeys.self).nestedUnkeyedContainer(forKey: .nights)
        var nights: [ChannelSnapshot] = []
        while !list.isAtEnd {
            // A Night this build cannot read is skipped, not fatal: the
            // others are still worth showing.
            if let night = try? list.decode(ChannelSnapshot.self) {
                nights.append(night)
            } else {
                _ = try? list.decode(Unread.self)
            }
        }
        self.nights = nights
    }
}
