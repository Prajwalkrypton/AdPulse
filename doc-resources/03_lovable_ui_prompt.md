# AdPulse — Lovable UI Generation Prompt

---

## Instructions

Copy the entire prompt below and paste it into Lovable (lovable.dev) to generate the Next.js frontend. This prompt is designed to produce a complete, stunning dark-themed dashboard UI with glass morphism, 3D elements, and professional aesthetics — without any backend logic.

---

## THE PROMPT

```
Build a Next.js 14 (App Router) application called "AdPulse" — an AI-powered marketing automation dashboard for small businesses. Use TypeScript (TSX), TailwindCSS, and shadcn/ui components throughout. This is a UI-only build — use mock/placeholder data for everything, no real API calls.

## DESIGN SYSTEM & THEME

The entire application uses a premium dark theme inspired by this vision:

"A data-driven dashboard UI that is a masterclass in functional design, blending clarity with aesthetics for seamless workflow management. The dark theme enhances focus, while strategic use of green, orange, and white accents ensures immediate data readability. Every chart and graph is crafted with precision, leveraging contrast, spacing, and hierarchy to make complex data digestible at a glance. This isn't just a dashboard — it's a command center designed for efficiency, action, and impact."

### Color Palette
- Background: Deep charcoal (#0A0A0F) with subtle gradient overlays
- Cards: Glass morphism — rgba(255, 255, 255, 0.03) with backdrop-blur-xl and 1px border of rgba(255, 255, 255, 0.06)
- Primary accent: Vibrant emerald green (#10B981 → #34D399 gradient)
- Secondary accent: Warm amber/orange (#F59E0B → #FBBF24)
- Danger/alert: Rose (#F43F5E)
- Text primary: White (#FFFFFF) at 90% opacity
- Text secondary: Gray (#9CA3AF)
- Subtle borders: rgba(255, 255, 255, 0.08)
- Glow effects: Use green and amber box-shadows for active/hover states

### Glass Morphism Rules
- Every card has: bg-white/[0.03] backdrop-blur-xl border border-white/[0.06] rounded-2xl
- Hover state adds: border-white/[0.12] shadow-lg shadow-emerald-500/5 transition-all duration-300
- Inner glow on active elements: ring-1 ring-emerald-500/20
- Nested glass: slightly higher opacity bg-white/[0.05]

### Typography
- Use Inter font (import from Google Fonts)
- Headings: font-bold tracking-tight
- Numbers/metrics: font-mono or tabular-nums for alignment
- Large KPI numbers: text-4xl or text-5xl with gradient text (bg-gradient-to-r from-white to-gray-400 bg-clip-text text-transparent)

### Animations & Micro-interactions
- Use Framer Motion for all page transitions (fade + slide up)
- Cards have subtle hover lift: transform hover:translate-y-[-2px]
- Charts animate on scroll into view
- Loading skeletons with shimmer effect for all data areas
- Smooth sidebar collapse/expand animation
- Button press: scale(0.98) active state
- Toast notifications slide in from top-right with glass styling

## PAGES TO BUILD

### 1. Landing/Marketing Page (/)
A stunning, scroll-heavy marketing page with these sections:

**Hero Section:**
- Full viewport height
- Large 3D interactive element in the center — use React Three Fiber (Three.js) to render a slowly rotating translucent sphere/torus made of interconnected glowing nodes and edges (like a neural network visualization). Use emerald green and amber particle colors.
- Headline: "Your AI Marketing Command Center" in large gradient text
- Subtitle: "Generate, publish, and optimize ads across Instagram, Facebook, and X — powered by AI that learns from every campaign."
- Two CTA buttons: "Start Free" (green gradient) and "Watch Demo" (glass outlined)
- Floating brand logos of partners/platforms (Instagram, Facebook, X, HubSpot, Google) slowly orbiting

**Scrolling Trusted By Section:**
- Horizontal auto-scrolling marquee of company logos (use placeholder logos with names like "TechNova", "GreenLeaf Co", "UrbanBrew", "SkyPetal", "DataForge", "NeonEdge", "CraftHive", "PulseMedia")
- Subtle glass rail behind the logos
- Duplicated for infinite scroll effect

**Features Section:**
- 3 large feature cards with glass styling, each with:
  - An icon (from Lucide icons)
  - Feature name
  - Description
  - A mini mockup screenshot (use colored placeholder divs styled like dashboard cards)
- Features: "AI Ad Generation", "Cross-Platform Publishing", "Self-Learning Analytics"

**Pipeline/How It Works Section:**
- GitHub-style progress checkboxes showing the pipeline:
  - [x] Connect your social accounts
  - [x] Upload product catalog
  - [x] AI generates ad variants
  - [ ] Review & publish campaigns
  - [ ] Track real-time performance
  - [ ] AI optimizes next campaign
- Each step has a brief description and a connector line between them
- Completed steps glow green, pending steps are gray

**Pricing Section:**
- Three pricing cards (Free / Pro / Enterprise)
- Free: 5 campaigns/month, 1 platform, basic analytics — $0
- Pro: Unlimited campaigns, all platforms, AI recommendations, A/B testing — ₹2,999/mo
- Enterprise: Everything + HubSpot CRM, dedicated support, custom models — ₹9,999/mo
- Pro card is highlighted with green border glow and "Most Popular" badge
- Glass card design with feature checkmarks

**Footer:**
- Dark glass footer with logo, nav links, social icons
- "Built with AI for small businesses"

### 2. Sign In Page (/sign-in)
- Centered glass card on dark background with subtle gradient
- Email + password fields with glass-styled inputs
- "Sign in with Google" and "Sign in with GitHub" OAuth buttons
- Link to sign-up
- Subtle animated background (slow-moving gradient mesh)
- AdPulse logo at top

### 3. Sign Up Page (/sign-up)
- Similar to sign-in but with name, email, password, confirm password
- Terms checkbox
- OAuth buttons
- Progress indicator (Step 1 of 2 — step 2 would be onboarding)

### 4. Dashboard Overview (/dashboard)
The main command center after login.

**Layout:**
- Collapsible sidebar (left) with navigation:
  - Overview (home icon)
  - Campaigns (megaphone icon)
  - Ad Studio (sparkles icon)
  - Products (package icon)
  - Analytics (bar-chart icon)
  - CRM / Leads (users icon)
  - Pipeline (git-branch icon)
  - Settings (settings icon)
- Top bar with:
  - Search input (glass styled)
  - Notification bell with badge
  - User avatar dropdown
  - Current store name

**Content Area:**
- Welcome banner: "Good morning, {name}. Here's your marketing pulse." with subtle gradient background
- 4 KPI cards in a row:
  - Total Campaigns (number + trend arrow + sparkline)
  - Total Reach (number + % change)
  - Average CTR (percentage + trend)
  - Revenue Impact (currency + trend)
- Each KPI card has a subtle gradient underline matching its status color (green = up, red = down)

- **Campaign Performance Chart** — Large area chart (use Recharts) showing engagement over last 30 days. Glass card container. Gradient fill under the line (emerald green → transparent). Interactive tooltip on hover.

- **Active Campaigns Grid** — 3 campaign cards showing:
  - Campaign name
  - Status badge (Active/Scheduled/Completed)
  - Platform icons (IG, FB, X)
  - Mini bar chart of variant performance
  - CTR and spend
  - "View Details" button

- **AI Recommendations Panel** — Glass card with 3 recommendations:
  - "Promote 'Summer Collection' on Instagram — predicted 4.2% CTR"
  - "Best posting time: Tuesday 6PM IST"
  - "Increase budget on Variant B — outperforming by 35%"
  - Each with Accept/Dismiss buttons

- **Recent Activity Feed** — Scrollable timeline with entries like:
  - "Campaign 'Flash Sale' published to Facebook" — 2 hours ago
  - "New lead captured: john@example.com" — 5 hours ago
  - "Model retrained — CTR accuracy improved to 87%" — 1 day ago

### 5. Campaigns Page (/dashboard/campaigns)
- Filter bar: status (All/Active/Draft/Completed), platform, date range
- Table/card toggle view
- Campaign list with columns: Name, Status, Platforms, Budget, Spent, CTR, ROAS, Actions
- "Create Campaign" button (green gradient)
- Expandable rows showing variant details

### 6. Ad Studio Page (/dashboard/ads)
- Split layout:
  - Left: Configuration panel (select product, choose tone, select platforms, brand voice settings)
  - Right: Live preview area showing mock-generated ad previews for each platform (Instagram post, Facebook ad, X tweet)
- "Generate with AI" button with sparkle animation
- Generated variants shown as cards with "Use This" / "Regenerate" buttons
- Voiceover player component (audio waveform visualization, play/pause)

### 7. Analytics Page (/dashboard/analytics)
- Date range picker at top
- Large multi-line chart: Impressions, Clicks, Conversions over time
- Platform comparison: side-by-side bar charts for IG vs FB vs X
- Audience breakdown: donut chart with segments
- Top performing campaigns table
- Sentiment analysis gauge (positive/neutral/negative arc)

### 8. CRM / Leads Page (/dashboard/crm)
- Kanban board layout with columns: New → Contacted → Qualified → Proposal → Won
- Lead cards with name, email, source campaign, lead score (colored badge)
- Drag and drop between columns (use @dnd-kit or similar)
- "Sync with HubSpot" button in header
- Lead detail drawer (slides in from right)

### 9. Pipeline Page (/dashboard/pipeline)
- Visual pipeline status showing system health:
  - Data Sync: Last sync time, success/fail status
  - Kafka Events: Events processed count, lag
  - Model Status: Last trained, accuracy metrics
  - Active Jobs: Running tasks count
- Each as a card with status indicator (green dot = healthy, amber = warning, red = error)
- Event log table (recent pipeline events with type, status, timestamp)

### 10. Settings Page (/dashboard/settings)
- Tabbed layout: Profile, Integrations, Billing, Team
- Profile: Avatar, name, email, store details
- Integrations: Cards for Instagram, Facebook, X, HubSpot — each with Connect/Disconnect toggle and status
- Billing: Current plan card, usage stats, "Upgrade" button, payment history table
- Team: Invite members, role management

## GLOBAL ELEMENTS

- All pages have smooth Framer Motion page transitions
- Loading states use skeleton shimmer (not spinners)
- Empty states have illustration placeholders with helpful text
- Responsive design: sidebar collapses to bottom nav on mobile
- All charts use the dark theme with green/amber color scheme
- Toast notifications for actions (glass styled, top-right)
- Modal/dialog components use glass styling with backdrop blur

## IMPORTANT NOTES

- This is Next.js 14 with App Router — use /app directory structure
- All components in TSX with TypeScript
- Use shadcn/ui as the component library base, customize with the glass theme
- Use Recharts for all charts and graphs
- Use React Three Fiber for the 3D hero element only
- Use Framer Motion for animations
- Use Lucide React for icons
- All data is mock/placeholder — define it as const arrays in the components
- Do NOT implement any real authentication or API calls
- Include proper TypeScript interfaces for all data types
- Make it production-quality code, well-organized with proper component separation
- The design should look absolutely stunning — like a premium SaaS product, not an AI-generated template
```

---

## POST-GENERATION NOTES

After Lovable generates the project:

1. **Download/export** the complete Next.js project
2. **Test locally:** `npm install && npm run dev`
3. **Verify** all pages render, charts display, 3D element works, animations play
4. **Do NOT modify the UI yet** — Claude Code will handle connecting it to real services
5. **Place the project** as the `frontend/` directory in your AdPulse workspace
6. The mock data constants will later be replaced with real API calls by Claude Code using Document 05

---

*This prompt is optimized for Lovable's Next.js generation. If any component fails, simplify the 3D element to a CSS-animated gradient orb and retry.*
