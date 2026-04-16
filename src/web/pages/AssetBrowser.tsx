import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type {
  ConferenceSummary,
  EventSummary,
  SpeakerSummary,
  PosterSummary,
  PosterStyleSummary,
  ArtworkSummary,
} from "../../shared/api-types.js";

export const AssetBrowser: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [conferences, setConferences] = useState<ConferenceSummary[]>([]);
  const [selectedConference, setSelectedConference] = useState<string | null>(
    searchParams.get("conference")
  );
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [speakers, setSpeakers] = useState<SpeakerSummary[]>([]);
  const [posters, setPosters] = useState<PosterSummary[]>([]);
  const [artwork, setArtwork] = useState<ArtworkSummary[]>([]);
  const [posterStyles, setPosterStyles] = useState<PosterStyleSummary[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [tab, setTab] = useState<"events" | "speakers" | "posters" | "artwork" | "styles">("events");
  const [activeTiers, setActiveTiers] = useState<Set<string>>(new Set(["headline"]));

  const toggleTier = (tier: string) => {
    setActiveTiers((prev) => {
      const next = new Set(prev);
      if (next.has(tier)) next.delete(tier);
      else next.add(tier);
      return next;
    });
  };

  const filteredEvents = events.filter((e) => activeTiers.has(e.tier));

  // Sync conference to URL
  useEffect(() => {
    const params: Record<string, string> = {};
    if (selectedConference) params.conference = selectedConference;
    setSearchParams(params, { replace: true });
  }, [selectedConference]);

  useEffect(() => {
    fetch("/api/assets/conferences")
      .then((r) => r.json())
      .then((data: ConferenceSummary[]) => {
        setConferences(data);
        // If URL has a conference param, use it; otherwise auto-select
        if (selectedConference && data.some((c) => c.id === selectedConference)) {
          return; // already set from URL
        }
        const today = new Date().toISOString().slice(0, 10);
        const pastOrCurrent = data
          .filter((c) => c.startDate && c.startDate <= today)
          .sort((a, b) => b.startDate.localeCompare(a.startDate));
        if (pastOrCurrent.length > 0) {
          setSelectedConference(pastOrCurrent[0].id);
        } else if (data.length > 0) {
          const upcoming = data
            .filter((c) => c.startDate)
            .sort((a, b) => a.startDate.localeCompare(b.startDate));
          if (upcoming.length > 0) setSelectedConference(upcoming[0].id);
        }
      })
      .catch(console.error);
    fetch("/api/assets/poster-styles")
      .then((r) => r.json())
      .then(setPosterStyles)
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!selectedConference) return;
    Promise.all([
      fetch(`/api/assets/conferences/${selectedConference}/events`).then((r) => r.json()),
      fetch(`/api/assets/conferences/${selectedConference}/speakers`).then((r) => r.json()),
      fetch(`/api/assets/conferences/${selectedConference}/posters`).then((r) => r.json()),
      fetch(`/api/assets/conferences/${selectedConference}/artwork`).then((r) => r.json()),
    ]).then(([ev, sp, po, ar]) => {
      setEvents(ev);
      setSpeakers(sp);
      setPosters(po);
      setArtwork(ar);
    });
  }, [selectedConference]);

  const handleSync = async () => {
    if (!selectedConference) return;
    setSyncing(true);
    try {
      const result = await fetch(`/api/assets/conferences/${selectedConference}/sync`, {
        method: "POST",
      }).then((r) => r.json());
      alert(`Synced: ${result.downloaded} downloaded, ${result.cached} cached`);
    } catch (err) {
      alert(`Sync failed: ${err}`);
    } finally {
      setSyncing(false);
    }
  };

  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: "8px 16px",
    cursor: "pointer",
    color: active ? "#FFDC47" : "#888",
    fontWeight: active ? 600 : 400,
    fontSize: 14,
    background: "none",
    border: "none",
    borderBottomWidth: 2,
    borderBottomStyle: "solid",
    borderBottomColor: active ? "#FFDC47" : "transparent",
  });

  const gridStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
    gap: 16,
    marginTop: 16,
  };

  const cardStyle: React.CSSProperties = {
    background: "#16213e",
    borderRadius: 8,
    overflow: "hidden",
    border: "1px solid #1a1a3e",
  };

  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>Asset Browser</h2>

      {/* Conference selector */}
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 24 }}>
        <select
          value={selectedConference ?? ""}
          onChange={(e) => setSelectedConference(e.target.value || null)}
          style={{
            background: "#16213e",
            color: "#e0e0e0",
            border: "1px solid #1a1a3e",
            borderRadius: 6,
            padding: "8px 12px",
            fontSize: 14,
          }}
        >
          <option value="">Select conference...</option>
          {conferences.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.city} {c.year})
            </option>
          ))}
        </select>
        {selectedConference && (
          <button
            onClick={handleSync}
            disabled={syncing}
            style={{
              background: "#FFDC47",
              color: "#0a0a1a",
              border: "none",
              borderRadius: 6,
              padding: "8px 16px",
              fontWeight: 600,
              cursor: syncing ? "not-allowed" : "pointer",
              opacity: syncing ? 0.6 : 1,
            }}
          >
            {syncing ? "Syncing..." : "Sync Assets"}
          </button>
        )}
      </div>

      {!selectedConference && (
        <p style={{ color: "#666" }}>Select a conference to browse assets.</p>
      )}

      {selectedConference && (
        <>
          {/* Tabs */}
          <div style={{ display: "flex", gap: 0, borderBottom: "1px solid #1a1a3e", marginBottom: 16 }}>
            <button style={tabStyle(tab === "events")} onClick={() => setTab("events")}>Events ({filteredEvents.length})</button>
            <button style={tabStyle(tab === "speakers")} onClick={() => setTab("speakers")}>Speakers ({speakers.length})</button>
            <button style={tabStyle(tab === "posters")} onClick={() => setTab("posters")}>Posters ({posters.length})</button>
            <button style={tabStyle(tab === "artwork")} onClick={() => setTab("artwork")}>Artwork ({artwork.length})</button>
            <button style={tabStyle(tab === "styles")} onClick={() => setTab("styles")}>Styles ({posterStyles.length})</button>
          </div>

          {/* Events grid */}
          {tab === "events" && (
            <>
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                {(["headline", "community", "vip"] as const).map((tier) => {
                  const active = activeTiers.has(tier);
                  const colors: Record<string, string> = {
                    headline: "#FFDC47",
                    community: "#4cc9f0",
                    vip: "#b5179e",
                  };
                  const count = events.filter((e) => e.tier === tier).length;
                  return (
                    <button
                      key={tier}
                      onClick={() => toggleTier(tier)}
                      style={{
                        padding: "6px 14px",
                        borderRadius: 20,
                        border: `1px solid ${colors[tier]}`,
                        background: active ? colors[tier] : "transparent",
                        color: active ? "#0a0a1a" : colors[tier],
                        fontWeight: 600,
                        fontSize: 13,
                        cursor: "pointer",
                        transition: "all 0.15s",
                      }}
                    >
                      {tier.charAt(0).toUpperCase() + tier.slice(1)} ({count})
                    </button>
                  );
                })}
              </div>
            <div style={gridStyle}>
              {filteredEvents.map((e) => (
                <div
                  key={e.id}
                  style={{ ...cardStyle, cursor: "pointer", transition: "border-color 0.2s" }}
                  onClick={() => navigate(`/preview?conference=${selectedConference}&event=${e.id}`)}
                  onMouseEnter={(ev) => (ev.currentTarget.style.borderColor = "#FFDC47")}
                  onMouseLeave={(ev) => (ev.currentTarget.style.borderColor = "#1a1a3e")}
                >
                  {e.tileImageUrl && (
                    <img src={e.tileImageUrl} style={{ width: "100%", height: 160, objectFit: "cover" }} />
                  )}
                  <div style={{ padding: 12 }}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>{e.name}</div>
                    {e.venue && <div style={{ fontSize: 12, color: "#888" }}>{e.venue}</div>}
                    {e.startTime && (
                      <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
                        {new Date(e.startTime).toLocaleDateString()}
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                      <span style={{
                        fontSize: 10,
                        padding: "2px 8px",
                        borderRadius: 10,
                        background: e.tier === "headline" ? "#FFDC4733" : e.tier === "vip" ? "#b5179e33" : "#4cc9f033",
                        color: e.tier === "headline" ? "#FFDC47" : e.tier === "vip" ? "#b5179e" : "#4cc9f0",
                        fontWeight: 600,
                        textTransform: "uppercase",
                      }}>{e.tier}</span>
                      <span style={{ fontSize: 11, color: "#FFDC47", opacity: 0.7 }}>Preview →</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            </>
          )}

          {/* Speakers grid */}
          {tab === "speakers" && (
            <div style={gridStyle}>
              {speakers.map((s) => (
                <div key={s.id} style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12, padding: 12 }}>
                  {s.imageUrl ? (
                    <img src={s.imageUrl} style={{ width: 56, height: 56, borderRadius: "50%", objectFit: "cover" }} />
                  ) : (
                    <div style={{ width: 56, height: 56, borderRadius: "50%", background: "#0f3460", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                      {s.name[0]}
                    </div>
                  )}
                  <div>
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    {s.company && <div style={{ fontSize: 12, color: "#888" }}>{s.company}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Posters grid */}
          {tab === "posters" && (
            <div style={gridStyle}>
              {posters.map((p) => (
                <div key={p.id} style={cardStyle}>
                  {p.artUrl && (
                    <img src={p.artUrl} style={{ width: "100%", height: 200, objectFit: "cover" }} />
                  )}
                  <div style={{ padding: 12 }}>
                    <div style={{ fontWeight: 600 }}>{p.title}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Artwork grid */}
          {tab === "artwork" && (
            <div style={gridStyle}>
              {artwork.map((a) => (
                <div key={a.id} style={cardStyle}>
                  {a.resultUrl && (
                    <img src={a.resultUrl} style={{ width: "100%", height: 200, objectFit: "cover" }} />
                  )}
                  <div style={{ padding: 12 }}>
                    <div style={{ fontSize: 12, color: "#FFDC47", marginBottom: 4 }}>{a.style}</div>
                    {a.prompt && <div style={{ fontSize: 12, color: "#888" }}>{a.prompt.slice(0, 80)}...</div>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Poster styles grid */}
          {tab === "styles" && (
            <div style={gridStyle}>
              {posterStyles.map((s) => (
                <div key={s.id} style={cardStyle}>
                  <img src={s.thumbUrl} style={{ width: "100%", height: 200, objectFit: "cover" }} />
                  <div style={{ padding: 12 }}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>{s.label}</div>
                    {s.artStyle && <div style={{ fontSize: 12, color: "#4cc9f0" }}>{s.artStyle}</div>}
                    {s.mood && <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>Mood: {s.mood}</div>}
                    {s.colorPalette.length > 0 && (
                      <div style={{ display: "flex", gap: 4, marginTop: 8 }}>
                        {s.colorPalette.slice(0, 6).map((c, i) => (
                          <div
                            key={i}
                            style={{ width: 20, height: 20, borderRadius: 4, background: c, border: "1px solid #333" }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
