import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/tanstack-react-start";

export const Route = createFileRoute("/dashboard/twitter_analytics")({
  component: TwitterAnalyticsPage,
});

function TwitterAnalyticsPage() {
  const { getToken } = useAuth();
  const [maxTweets, setMaxTweets] = useState(5);
  const [tone, setTone] = useState("professional");
  const [captionDraft, setCaptionDraft] = useState("");
  const [captionMeta, setCaptionMeta] = useState<{ hashtags?: string[]; cta?: string; posting_note?: string } | null>(null);
  const [captionError, setCaptionError] = useState("");
  const [captionLoading, setCaptionLoading] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);

  const fetchAnalytics = async () => {
    const token = await getToken();
    if (!token) {
      throw new Error("Sign in to run Twitter analytics.");
    }

    const response = await fetch("http://localhost:8000/api/v1/twitter/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ max_tweets: maxTweets }),
    });

    if (!response.ok) {
      throw new Error("Failed to fetch analytics");
    }

    return response.json();
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["twitter-analytics", maxTweets],
    queryFn: fetchAnalytics,
    enabled: false,
  });

  const generateCaption = async () => {
    if (!data) {
      setCaptionError("Run analytics first.");
      return;
    }

    setCaptionLoading(true);
    setCaptionError("");

    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Sign in to generate captions.");
      }

      const response = await fetch("http://localhost:8000/api/v1/twitter/caption", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          topic: data.profile?.platform_username || data.profile?.name || "Connected Twitter account",
          analysis: data.analysis,
          tweets: data.tweets,
          tone,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate caption");
      }

      const draft = await response.json();
      const hashtagLine = draft.hashtags?.length ? `\n\n${draft.hashtags.join(" ")}` : "";
      setCaptionDraft(`${draft.caption}${hashtagLine}`.trim());
      setCaptionMeta(draft);
    } catch (err: any) {
      setCaptionError(err.message || "Failed to generate caption");
    } finally {
      setCaptionLoading(false);
    }
  };

  const publishCaption = async () => {
    if (!captionDraft.trim()) {
      setCaptionError("Generate or enter a caption first.");
      return;
    }

    setPublishLoading(true);
    setCaptionError("");

    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Sign in to publish to Twitter.");
      }

      const response = await fetch("http://localhost:8000/api/v1/twitter/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content: captionDraft }),
      });

      if (!response.ok) {
        throw new Error("Failed to publish to Twitter");
      }

      const result = await response.json();
      alert(`Posted to Twitter${result.tweet_url ? `\n\n${result.tweet_url}` : ""}`);
    } catch (err: any) {
      setCaptionError(err.message || "Failed to publish to Twitter");
    } finally {
      setPublishLoading(false);
    }
  };

  return (
    <div className="min-h-screen p-8 space-y-8 bg-background text-foreground">
      <div>
        <h1 className="text-4xl font-bold">Twitter Analytics</h1>
        <p className="text-muted-foreground mt-2">AI-powered analytics for your connected Twitter/X account</p>
      </div>

      <div className="bg-card border rounded-xl p-6 space-y-4">
        <div className="flex gap-4 flex-wrap items-center">
          <input
            type="number"
            min={1}
            max={20}
            value={maxTweets}
            onChange={(e) => setMaxTweets(Number(e.target.value))}
            className="border rounded-lg px-4 py-2 bg-background w-[140px]"
            placeholder="Tweets"
          />

          <button
            onClick={() => refetch()}
            className="bg-primary text-primary-foreground px-6 py-2 rounded-lg"
          >
            Analyze connected account
          </button>
        </div>
      </div>

      {isLoading && <div className="border rounded-xl p-6 bg-card">Loading analytics...</div>}
      {error && <div className="border border-red-500 rounded-xl p-6 bg-card text-red-500">Failed to fetch analytics</div>}

      {data && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-card border rounded-xl p-6">
              <h2 className="text-2xl font-semibold mb-4">Connected Profile</h2>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground">Name</p>
                  <p className="font-semibold">{data.profile?.name || data.profile?.platform_username || "Connected account"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Username</p>
                  <p className="font-semibold">{data.profile?.platform_username ? `@${data.profile.platform_username}` : "—"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Description</p>
                  <p>{data.profile?.description || "No profile bio available."}</p>
                </div>
              </div>
            </div>

            <div className="bg-card border rounded-xl p-6">
              <h2 className="text-2xl font-semibold mb-4">Account Metrics</h2>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border bg-background p-3">
                  <p className="text-muted-foreground">Followers</p>
                  <p className="text-lg font-semibold">{data.audience?.followers ?? 0}</p>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <p className="text-muted-foreground">Following</p>
                  <p className="text-lg font-semibold">{data.audience?.following ?? 0}</p>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <p className="text-muted-foreground">Tweets</p>
                  <p className="text-lg font-semibold">{data.audience?.tweet_count ?? 0}</p>
                </div>
                <div className="rounded-lg border bg-background p-3">
                  <p className="text-muted-foreground">Listed</p>
                  <p className="text-lg font-semibold">{data.audience?.listed_count ?? 0}</p>
                </div>
              </div>
            </div>

            <div className="bg-card border rounded-xl p-6">
              <h2 className="text-2xl font-semibold mb-4">AI Insights</h2>
              <div className="space-y-4">
                <div>
                  <p className="font-semibold">Sentiment</p>
                  <p>{data.analysis.sentiment_overview}</p>
                </div>
                <div>
                  <p className="font-semibold">Audience Sentiment</p>
                  <p>{data.analysis.audience_sentiment}</p>
                </div>
                <div>
                  <p className="font-semibold">Engagement Insights</p>
                  <p>{data.analysis.engagement_insights}</p>
                </div>
                <div>
                  <p className="font-semibold">Best Posting Strategy</p>
                  <p>{data.analysis.best_posting_strategy}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-card border rounded-xl p-6">
              <h2 className="text-2xl font-semibold mb-4">Trending Topics</h2>
              <div className="flex flex-wrap gap-3">
                {data.analysis.trending_topics?.map((topic: string, idx: number) => (
                  <div key={idx} className="bg-primary/10 px-3 py-2 rounded-full">
                    {topic}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-card border rounded-xl p-6">
              <h2 className="text-2xl font-semibold mb-4">Recommendations</h2>
              <ul className="list-disc list-inside space-y-2">
                {data.analysis.recommendations?.map((rec: string, idx: number) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="bg-card border rounded-xl p-6 space-y-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="text-2xl font-semibold">Caption Draft</h2>
                <p className="text-sm text-muted-foreground mt-1">Generate a post-ready tweet from the connected account analytics result.</p>
              </div>

              <div className="flex gap-3 flex-wrap">
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="border rounded-lg px-4 py-2 bg-background"
                >
                  <option value="professional">Professional</option>
                  <option value="casual">Casual</option>
                  <option value="bold">Bold</option>
                  <option value="playful">Playful</option>
                </select>

                <button
                  onClick={generateCaption}
                  disabled={captionLoading}
                  className="bg-primary text-primary-foreground px-6 py-2 rounded-lg disabled:opacity-60"
                >
                  {captionLoading ? "Generating..." : "Generate caption"}
                </button>

                <button
                  onClick={publishCaption}
                  disabled={publishLoading}
                  className="bg-emerald-500 text-black px-6 py-2 rounded-lg disabled:opacity-60"
                >
                  {publishLoading ? "Publishing..." : "Post to Twitter"}
                </button>
              </div>
            </div>

            <textarea
              value={captionDraft}
              onChange={(e) => setCaptionDraft(e.target.value)}
              placeholder="Your generated caption will appear here. You can edit it before posting."
              className="min-h-[150px] w-full rounded-xl border bg-background px-4 py-3 text-sm"
            />

            <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
              <span>Characters: {captionDraft.length}</span>
              <span>Topic: {data.profile?.platform_username || data.profile?.name || "Connected Twitter account"}</span>
              {captionMeta?.posting_note ? <span>Note: {captionMeta.posting_note}</span> : null}
            </div>

            {captionMeta?.cta ? <p className="text-sm text-muted-foreground">CTA: {captionMeta.cta}</p> : null}
            {captionError ? <p className="text-sm text-red-500">{captionError}</p> : null}
          </div>

          <div className="bg-card border rounded-xl p-6">
            <h2 className="text-2xl font-semibold mb-6">Recent Tweets</h2>
            <div className="space-y-6">
              {data.tweets.map((tweet: any, idx: number) => (
                <div key={idx} className="border rounded-xl p-5 space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-lg">{tweet.username}</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {tweet.created_at ? new Date(tweet.created_at).toLocaleString() : "—"}
                      </p>
                    </div>

                    <a
                      href={tweet.id && data.profile?.platform_username ? `https://x.com/${data.profile.platform_username}/status/${tweet.id}` : "#"}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-500 text-sm"
                    >
                      View Tweet
                    </a>
                  </div>

                  <p className="leading-relaxed">{tweet.text}</p>

                  <div className="flex gap-6 text-sm text-muted-foreground">
                    <span>❤️ {tweet.likes}</span>
                    <span>🔁 {tweet.retweets}</span>
                    <span>💬 {tweet.replies}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
