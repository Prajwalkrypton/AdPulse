import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute(
  "/dashboard/twitter_analytics"
)({
  component: TwitterAnalyticsPage,
});

function TwitterAnalyticsPage() {

  const [query, setQuery] = useState("AI");
  const [mode, setMode] = useState("term");
  const [maxTweets, setMaxTweets] = useState(1);

  const fetchAnalytics = async () => {

    const response = await fetch(
      "http://localhost:8000/api/v1/twitter/analyze",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query,
          mode,
          max_tweets: maxTweets,
        }),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to fetch analytics");
    }

    return response.json();
  };

  const {
    data,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["twitter-analytics", query, mode],
    queryFn: fetchAnalytics,
    enabled: false,
  });

  

  return (
    <div className="min-h-screen p-8 space-y-8 bg-background text-foreground">

      <div>
        <h1 className="text-4xl font-bold">
          Twitter Analytics
        </h1>

        <p className="text-muted-foreground mt-2">
          AI-powered Twitter sentiment and engagement analysis
        </p>
      </div>

      <div className="bg-card border rounded-xl p-6 space-y-4">

        <div className="flex gap-4 flex-wrap">

          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search topic or username"
            className="border rounded-lg px-4 py-2 bg-background w-[300px]"
          />

          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="border rounded-lg px-4 py-2 bg-background"
          >
            <option value="term">Term</option>
            <option value="hashtag">Hashtag</option>
            <option value="user">User</option>
          </select>
          <input
            type="number"
            min={1}
            max={20}
            value={maxTweets}
            onChange={(e) => setMaxTweets(Number(e.target.value))}
            className="border rounded-lg px-4 py-2 bg-background w-[120px]"
            placeholder="Tweets"
            />

          <button
            onClick={() => refetch()}
            className="bg-primary text-primary-foreground px-6 py-2 rounded-lg"
          >
            Analyze
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="border rounded-xl p-6 bg-card">
          Loading analytics...
        </div>
      )}

      {error && (
        <div className="border border-red-500 rounded-xl p-6 bg-card text-red-500">
          Failed to fetch analytics
        </div>
      )}

      {data && (
        <div className="space-y-8">

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            <div className="bg-card border rounded-xl p-6">
              <h2 className="text-2xl font-semibold mb-4">
                AI Insights
              </h2>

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

            <div className="bg-card border rounded-xl p-6">
              <h2 className="text-2xl font-semibold mb-4">
                Trending Topics
              </h2>

              <div className="flex flex-wrap gap-3">
                {data.analysis.trending_topics?.map((topic: string, idx: number) => (
                  <div
                    key={idx}
                    className="bg-primary/10 px-3 py-2 rounded-full"
                  >
                    {topic}
                  </div>
                ))}
              </div>

              <div className="mt-6">
                <p className="font-semibold mb-2">
                  Recommendations
                </p>

                <ul className="list-disc list-inside space-y-2">
                  {data.analysis.recommendations?.map((rec: string, idx: number) => (
                    <li key={idx}>{rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="bg-card border rounded-xl p-6">
            <h2 className="text-2xl font-semibold mb-6">
              Scraped Tweets
            </h2>

            <div className="space-y-6">

              {data.tweets.map((tweet: any, idx: number) => (
                <div
                  key={idx}
                  className="border rounded-xl p-5 space-y-4"
                >

                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-lg">
                        {tweet.username}
                      </p>

                      <p className="text-sm text-muted-foreground mt-1">
                        {new Date(tweet.timestamp).toLocaleString()}
                      </p>
                    </div>

                    <a
                      href={tweet.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-500 text-sm"
                    >
                      View Tweet
                    </a>
                  </div>

                  <p className="leading-relaxed">
                    {tweet.text}
                  </p>

                  <div className="flex gap-6 text-sm text-muted-foreground">
                    <span>❤️ {tweet.likes}</span>
                    <span>🔁 {tweet.retweets}</span>
                    <span>💬 {tweet.replies}</span>
                  </div>

                  {tweet.hashtags?.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {tweet.hashtags.map((tag: string, i: number) => (
                        <div
                          key={i}
                          className="bg-primary/10 px-2 py-1 rounded-full text-sm"
                        >
                          {tag}
                        </div>
                      ))}
                    </div>
                  )}

                  {tweet.comments?.length > 0 && (
                    <div className="space-y-3 pt-4">

                      <p className="font-semibold">
                        Top Replies
                      </p>

                      {tweet.comments.slice(0, 3).map((comment: any, cIdx: number) => (
                        <div
                          key={cIdx}
                          className="bg-muted/40 rounded-lg p-3"
                        >
                          <p className="font-medium text-sm">
                            {comment.username}
                          </p>

                          <p className="text-sm text-muted-foreground mt-1">
                            {comment.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
