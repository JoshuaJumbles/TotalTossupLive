import Foundation

/// Where the coordinator is.
///
/// One place rather than three, which is the whole content of this file.
/// The app's socket, the widget's REST read and the digest POST were all
/// building the same string by hand, and the origin is the one thing in
/// this project that is certain to need changing for a staging channel.
enum Endpoints {
    static let live = "api.totaltossup.live"

    /// The live coordinator, unless a launch argument names another:
    /// `-ttl.origin localhost:8799` points a simulator at `wrangler dev`.
    static var origin: String {
        UserDefaults.standard.string(forKey: "ttl.origin") ?? live
    }

    /// A coordinator on this machine speaks plain HTTP; nothing else may.
    private static var secure: Bool {
        !(origin.hasPrefix("localhost") || origin.hasPrefix("127.0.0.1"))
    }

    private static var http: String { secure ? "https" : "http" }

    static func socket(channelId: String) -> URL {
        URL(string: "\(secure ? "wss" : "ws")://\(origin)/channels/\(channelId)/ws")!
    }

    static func snapshot(channelId: String) -> URL {
        URL(string: "\(http)://\(origin)/channels/\(channelId)/snapshot")!
    }

    static func digest(channelId: String) -> URL {
        URL(string: "\(http)://\(origin)/channels/\(channelId)/digest")!
    }

    static func recent(channelId: String) -> URL {
        URL(string: "\(http)://\(origin)/channels/\(channelId)/recent")!
    }

    /// The finished Nights of the Week in progress.
    static func nights(channelId: String) -> URL {
        URL(string: "\(http)://\(origin)/channels/\(channelId)/nights")!
    }

    static func devices(channelId: String) -> URL {
        URL(string: "\(http)://\(origin)/channels/\(channelId)/devices")!
    }

    /// The channel directory. Not under /channels/:id -- it is a property
    /// of the deployed code rather than of any one channel, and no
    /// Durable Object is woken to serve it.
    static var channels: URL {
        URL(string: "\(http)://\(origin)/channels")!
    }

    static func start(channelId: String) -> URL {
        URL(string: "\(http)://\(origin)/channels/\(channelId)/start")!
    }
}
