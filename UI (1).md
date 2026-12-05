# UI.md — Editorial / Swiss Fitness Calorie App Redesign Specification

## 0. Purpose

This document defines the complete visual and interaction specification for redesigning the existing fitness / calorie-tracking application's UI to match the provided **Editorial / Swiss Minimal** reference direction.

### Primary objective

Transform the existing interface into a premium, calm, editorial fitness product with:

- warm off-white surfaces
- charcoal typography
- muted deep-green brand accents
- strong serif display typography paired with a clean sans-serif UI font
- thin separators and structured grids
- generous whitespace
- asymmetrical editorial composition
- subtle, purposeful motion
- realistic food / fitness imagery
- polished product mockups and dashboards

The result should feel like a **premium health publication + modern fitness product**, not a generic AI/SaaS template.

---

# 1. NON-NEGOTIABLE IMPLEMENTATION CONSTRAINTS

## 1.1 Preserve functionality

This is a **UI redesign only**.

Do NOT modify, remove, replace, or refactor existing:

- business logic
- API contracts
- API endpoints
- authentication / authorization
- JWT/session behavior
- database schemas
- database queries
- backend services
- calorie calculations
- macro calculations
- nutrition logic
- workout logic
- goal calculations
- recommendation logic
- state-management architecture
- Redux/Context stores
- hooks containing business logic
- form validation rules
- route behavior
- URL structure
- persistence mechanisms
- localStorage/sessionStorage behavior
- error-handling behavior
- analytics logic
- third-party integrations
- existing reusable business components unless only visual styling is being changed

Do not change data models merely to make the visual implementation easier.

## 1.2 Safe UI-layer changes

The implementation may change:

- JSX/HTML structure where necessary for presentation
- CSS / Tailwind classes
- spacing
- typography
- color tokens
- component visual hierarchy
- layout/grid structure
- responsive layout
- visual states
- icons
- illustrations
- images
- charts' visual presentation
- navigation appearance
- card appearance
- button styling
- tables' visual presentation
- hover/focus/active states
- loading skeleton appearance
- empty states
- page composition

Keep existing data flow intact wherever possible.

## 1.3 Existing functionality always wins

Where the current app and this specification conflict:

1. preserve working functionality
2. preserve current routes and data behavior
3. preserve accessibility
4. preserve responsive behavior
5. then match this design system visually

Never fake a feature simply because the reference shows it.

---

# 2. DESIGN DIRECTION

## Design name

**Editorial Swiss Fitness**

## Emotional qualities

The interface should communicate:

- healthy
- calm
- premium
- trustworthy
- modern
- sophisticated
- focused
- human
- disciplined
- motivating without being aggressive

## Avoid

Do NOT use:

- neon gradients
- purple/blue AI gradients
- glowing borders
- excessive glassmorphism
- holographic effects
- floating 3D blobs
- futuristic sci-fi elements
- excessive rounded cards
- excessive drop shadows
- noisy particle effects
- animated backgrounds
- excessive micro-animations
- giant gradient text
- generic “AI startup” visuals
- overly saturated fitness colors
- overly dark cyberpunk UI
- cartoonish health illustrations

The product should feel **quietly premium**.

---

# 3. CORE COLOR SYSTEM

The primary contrast is:

**Warm cream → charcoal → muted green → restrained secondary neutrals**

## 3.1 Primary palette

| Token | Hex | Purpose |
|---|---|---|
| `--color-bg` | `#F7F5EF` | Main page background / warm paper |
| `--color-surface` | `#FBFAF6` | Cards and raised surfaces |
| `--color-surface-muted` | `#EFEEE7` | Secondary panels / subtle fills |
| `--color-text` | `#171917` | Primary text |
| `--color-text-soft` | `#565A55` | Secondary text |
| `--color-text-muted` | `#777B74` | Metadata / helper text |
| `--color-border` | `#D9D8D0` | Main divider |
| `--color-border-light` | `#E7E5DE` | Soft borders |
| `--color-brand` | `#16563F` | Primary deep green |
| `--color-brand-dark` | `#0F4633` | Hover / active green |
| `--color-brand-soft` | `#DCE7DD` | Pale green surface |
| `--color-brand-pale` | `#EEF3EC` | Extremely subtle green background |
| `--color-white` | `#FFFFFF` | High-contrast content |
| `--color-black` | `#111311` | Strongest contrast |

## 3.2 Data visualization colors

Charts should remain restrained.

Primary:

- deep green: `#16563F`

Secondary:

- sage: `#7F9B87`
- pale sage: `#C8D7CC`
- charcoal: `#303530`
- warm gray: `#A5A79F`

Avoid rainbow charts.

Maximum recommended chart colors at once: **3–4**.

## 3.3 Semantic colors

Success:

- background: `#E4EEE5`
- foreground: `#16563F`

Warning:

- background: `#F2EBDD`
- foreground: `#7C5A22`

Error:

- background: `#F2E4E1`
- foreground: `#9A3D34`

Info:

- background: `#E7ECEA`
- foreground: `#465C56`

Semantic colors should be muted, never fluorescent.

---

# 4. COLOR CONTRAST RULES

## 4.1 General

Use a **90/7/3 visual ratio** approximately:

- 90% neutrals / warm background
- 7% charcoal / typography / structural contrast
- 3% green accent

The green accent should feel special because it is scarce.

## 4.2 Primary CTA

Primary buttons:

- background: `#16563F`
- text: `#FFFFFF`
- border: transparent

Hover:

- background: `#0F4633`

Active:

- background: `#0C3A2B`

Do not add glow.

## 4.3 Secondary CTA

Use transparent/cream backgrounds:

- background: transparent
- border: `#CFCFC6`
- text: `#171917`

Hover:

- background: `#EFEEE7`

---

# 5. TYPOGRAPHY SYSTEM

## 5.1 Typography philosophy

Use **editorial serif for major emotional statements** and **modern sans-serif for interface/product information**.

Recommended pairing:

### Display / editorial

Use a sophisticated high-contrast serif such as:

- Cormorant Garamond
- DM Serif Display
- Playfair Display
- Fraunces
- Instrument Serif

Preferred direction: **elegant but readable**, not decorative.

### UI / body

Use a clean modern sans-serif such as:

- Inter
- Geist
- Manrope
- DM Sans
- Plus Jakarta Sans

Preferred direction: **neutral and highly legible**.

## 5.2 Type scale

Desktop:

| Element | Size | Weight | Line-height |
|---|---:|---:|---:|
| Hero display | 72–88px | 400 | 0.95–1.02 |
| Page headline | 56–68px | 400 | 1.0 |
| Section headline | 44–56px | 400 | 1.02–1.08 |
| Large metric | 36–48px | 500 | 1.0 |
| Card title | 20–24px | 500 | 1.2 |
| Body large | 18–20px | 400 | 1.5 |
| Body | 15–17px | 400 | 1.5 |
| UI text | 13–15px | 500 | 1.3 |
| Metadata | 11–13px | 500 | 1.3 |
| Eyebrow | 10–12px | 600 | 1.2 |

Mobile:

- Hero display: 46–60px
- Section headline: 36–44px
- Large metric: 30–38px
- Body: 15–17px

## 5.3 Typography details

Headlines:

- use sentence case
- avoid unnecessary bold weight
- allow generous line breaks
- use strong editorial width control
- avoid centered giant blocks unless intentionally used as an editorial statement

Hero headline should generally occupy **2–4 lines**.

Body copy should never become too wide.

Maximum comfortable reading width: approximately **600–680px**.

---

# 6. SPACING SYSTEM

Use an 8px base rhythm with occasional 4px increments.

Recommended tokens:

```text
4px   micro
8px   xs
12px  sm
16px  md
24px  lg
32px  xl
40px  2xl
48px  3xl
64px  4xl
80px  5xl
96px  6xl
120px 7xl
160px 8xl
```

## Section spacing

Desktop:

- small section gap: 64px
- standard section gap: 96px
- major section gap: 120–160px

Mobile:

- standard section gap: 56–80px

Avoid cramped sections.

---

# 7. GLOBAL LAYOUT GRID

## 7.1 Desktop

Use a centered max-width container:

```text
max-width: 1440px
padding-left: 72px
padding-right: 72px
```

For very large screens:

```text
max-width: 1600px
padding-left: clamp(32px, 5vw, 96px)
padding-right: clamp(32px, 5vw, 96px)
```

## 7.2 Grid

Use a 12-column conceptual grid.

Typical hero split:

```text
columns 1–6  → editorial copy
columns 7–12 → product visual
```

Do not force every block into equal-width cards.

Asymmetry is intentional.

## 7.3 Dividers

Use 1px lines.

Default:

`#D9D8D0`

Soft:

`#E7E5DE`

Lines should be subtle and structural, not decorative.

---

# 8. NAVIGATION

## Desktop

Height: approximately 72–84px.

Layout:

```text
[Brand]      [Primary navigation centered]      [Sign in] [CTA]
```

Recommended links for a fitness app:

- Home
- Features
- How It Works
- Progress
- Pricing

Keep navigation visually quiet.

### Brand

Brand name should use:

- serif type
- approximately 28–34px
- charcoal or deep green
- medium visual weight

### Navigation links

- 13–15px
- medium weight
- charcoal
- subtle hover transition

Active page:

Use either:

- small bottom rule
- subtle green underline
- or deep-green text

Do not use pill-shaped active tabs unless the existing product already depends on them.

### CTA

Compact dark-green rectangular button.

Recommended radius: **7–10px**.

The reference direction should NOT use oversized pill buttons.

---

# 9. HERO SECTION

The hero is the most important part of the redesign.

## 9.1 Hero composition

Use an editorial two-part composition:

```text
┌────────────────────────────────────────────────────────────┐
│                                                            │
│  EYEBROW                   PRODUCT / PHONE / DASHBOARD     │
│                                                            │
│  LARGE SERIF HEADLINE      VISUAL                         │
│                                                            │
│  Supporting copy                                            │
│                                                            │
│  CTA     Secondary CTA                                      │
│                                                            │
│  Trust metrics                                               │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

## 9.2 Hero background

Main background:

`#F7F5EF`

Optionally use a very subtle photography panel on the right, but do not make the whole hero a giant photo background.

## 9.3 Hero eyebrow

Format:

```text
— YOUR HEALTH, SIMPLIFIED
```

or similarly concise copy.

Use:

- 10–12px
- uppercase
- letter-spacing: 0.10–0.16em
- muted gray
- a small horizontal rule before it

## 9.4 Hero headline

Suggested structure:

```text
Track your
calories.
Build a healthier you.
```

Important:

- first phrase: charcoal
- key phrase may use deep green
- do not use a gradient
- use serif display face
- preserve strong line breaks

## 9.5 Hero supporting copy

Target width: 520–620px.

Example visual rhythm:

```text
Log your meals, track calories, and get personalized
insights to reach your fitness goals — without the
complexity.
```

Use muted charcoal gray.

## 9.6 Hero actions

Primary:

```text
Get Started →
```

Secondary:

```text
◉  Watch Demo
```

or a play icon inside a thin outlined circle.

Avoid multiple bright CTAs.

## 9.7 Hero metrics

Use 3 small editorial metric blocks.

Example:

```text
50K+             4.8 ★             95%
Active Users     App Rating        Meet Their Goals
```

Each block separated by a thin vertical divider.

Metrics should feel like facts, not promotional badges.

---

# 10. FITNESS PRODUCT VISUAL

The visual area should communicate the actual product.

## Preferred visual language

Use:

- clean smartphone mockup
- calorie ring
- macro breakdown
- meal list
- progress analytics
- food thumbnails
- workout / dumbbell / healthy food photography

Avoid:

- generic AI robot imagery
- abstract futuristic objects
- fake 3D holograms
- glowing interfaces

## 10.1 Phone UI

Phone screen should visually contain:

### Greeting

```text
Good morning, Mani 👋
Let's stay consistent today.
```

### Calorie summary

Large circular progress indicator with:

```text
1,250
calories left
```

### Macro summary

```text
180g Carbs
70g Protein
40g Fat
```

### Meals

Each meal row should show:

- food thumbnail
- meal name
- calorie value
- add action

Example:

```text
Oats with Berries      320 cal
Grilled Chicken Bowl   450 cal
Protein Shake          180 cal
```

## 10.2 Analytics card

Place a floating/adjacent progress panel containing:

- weekly calories
- protein / carb / fat tabs
- subtle chart
- goal indicator
- weight trend
- streak

Use very soft shadows.

---

# 11. IMAGERY DIRECTION

Images should look **real, premium, warm, natural, editorial**.

## Suitable imagery

- overhead healthy meals
- salads
- grilled chicken
- berries
- oats
- smoothies
- subtle gym equipment
- dumbbells
- running shoes
- natural outdoor fitness moments
- healthy lifestyle scenes

## Composition

Photography should leave negative space where UI can breathe.

Preferred characteristics:

- natural sunlight
- cream / beige environments
- muted greens
- soft shadows
- premium editorial photography
- realistic textures

Avoid:

- stock-photo smiles
- hyper-saturated gym photography
- bodybuilding clichés
- blue neon gym lighting
- cheesy motivational imagery
- exaggerated athletic poses

---

# 12. FEATURE SECTION

The reference uses a strong editorial feature section.

## Structure

Use a horizontal divider above the section.

Then:

```text
FEATURES

Everything you need
for a healthier lifestyle.

──────────────────────────────────────────────────────────

[1] Track Meals      [2] Visualize Progress      [3] Reach Goals
```

## Feature layout

On desktop:

- left column: headline
- right 3 columns: features

Use vertical dividers between feature columns.

## Feature card styling

NO heavy cards.

Instead:

- transparent background
- vertical separator
- small icon circle or simple line icon
- title
- concise description
- text link

Example:

```text
◉
Track Meals Easily

Log your food in seconds and
get accurate calorie counts.

Learn more →
```

---

# 13. CARDS

Cards should feel like **paper panels**, not floating SaaS tiles.

## Card rules

Default:

- background: `#FBFAF6`
- border: `1px solid #E0DED6`
- radius: 10–14px
- shadow: extremely subtle
- padding: 20–28px

Avoid:

- 24–32px giant rounded corners everywhere
- dark cards on cream pages
- glowing edges
- heavy shadows

Use cards only when they improve information grouping.

Not every piece of content should be placed inside a card.

---

# 14. DASHBOARD UI

The product dashboard should inherit the editorial visual system.

## Dashboard shell

Recommended:

```text
┌──────────────┬─────────────────────────────────────────────┐
│              │                                             │
│  Sidebar     │ Main content                                │
│              │                                             │
│  Home        │ Header                                      │
│  Meals       │                                             │
│  Progress    │ Main metrics                                │
│  Goals       │                                             │
│  Profile     │ Charts / Meals / Insights                  │
│              │                                             │
└──────────────┴─────────────────────────────────────────────┘
```

## Sidebar

Background should be close to main background, not a dramatically different color.

Use:

- compact navigation
- simple icons
- thin separators
- subtle active background

Active state:

```text
background: #E8EDE7
text: #16563F
```

## Dashboard header

Prefer:

```text
Good morning, Mani.
Here's your progress today.
```

Large serif greeting + compact UI actions.

---

# 15. CALORIE SUMMARY COMPONENT

This should be one of the strongest visual anchors inside the app.

## Layout

```text
Calories

1,850 / 2,200 kcal

[ circular progress ring ]

350 kcal remaining
```

Ring styling:

- track: `#DCE3DB`
- progress: `#16563F`
- no gradients
- no glow
- stroke width: 8–12px depending on size

## Supporting macros

Use three horizontal metrics:

```text
Protein       Carbs        Fat
128g          192g         61g
```

---

# 16. MEAL LOGGING UI

Food logging should feel efficient and visually calm.

## Meal group

```text
BREAKFAST

Oats with berries                320 kcal
Banana                           105 kcal
Greek yogurt                     120 kcal

+ Add food
```

Use thin dividers instead of boxed rows.

Food thumbnail:

- 36–48px
- rounded 8px
- realistic photography

## Add button

Use subtle outlined button or simple plus icon.

Avoid huge floating buttons unless required by existing UX.

---

# 17. PROGRESS / ANALYTICS

Analytics should resemble an editorial financial dashboard.

## Chart rules

- generous chart whitespace
- thin grid lines
- no unnecessary axis decoration
- muted labels
- deep-green data series
- one highlighted metric

Example chart composition:

```text
Calories
────────────────────────────────────

        ╭───╮
    ╭───╯   ╰──╮
╭───╯           ╰───╮

Mon Tue Wed Thu Fri Sat Sun
```

Prefer bar charts / line charts depending on existing data.

Do not introduce chart types solely for visual novelty.

---

# 18. BUTTON SYSTEM

## Primary button

```text
background: #16563F
text: #FFFFFF
border-radius: 8px
height: 44–48px
padding: 0 18–22px
font-size: 14–15px
font-weight: 500
```

Hover:

- slightly darker green
- translateY(-1px) at most

## Secondary button

```text
background: transparent
border: 1px solid #CFCFC6
color: #171917
```

## Text button

No background.

Example:

```text
Learn more →
```

Use underline only on hover or focus.

---

# 19. INPUTS / FORMS

Inputs should feel like refined editorial controls.

Default:

```text
height: 44–48px
background: #FBFAF6
border: 1px solid #D7D5CC
border-radius: 7–9px
```

Focus:

- border: `#16563F`
- subtle 0 0 0 2px green-pale ring

Placeholder:

`#8A8D86`

Labels:

- 13–14px
- medium weight
- charcoal

Avoid oversized input fields.

---

# 20. ICONOGRAPHY

Use a consistent line-icon family.

Preferred appearance:

- 1.5–2px stroke
- compact
- simple geometry
- no colorful illustrations

Examples:

- Home
- Utensils
- Chart
- Target
- Calendar
- User
- Settings
- Plus
- Search
- Arrow right
- Check

Do not mix icon styles.

---

# 21. BORDER RADIUS SYSTEM

Use restrained radii.

```text
4px   tiny control
6px   compact item
8px   buttons / inputs
10px  standard card
12px  prominent panel
16px  large media
999px only for circular indicators / avatar / intentional pills
```

Do not apply `rounded-3xl` to everything.

---

# 22. SHADOW SYSTEM

Shadows must be almost invisible.

Preferred:

```css
box-shadow: 0 8px 24px rgba(23, 25, 23, 0.05);
```

For stronger floating product mockups:

```css
box-shadow:
  0 24px 60px rgba(23, 25, 23, 0.10),
  0 4px 16px rgba(23, 25, 23, 0.04);
```

Avoid:

- dark black shadows
- colorful shadows
- neon shadows

---

# 23. MOTION / ANIMATION

Motion should be subtle and useful.

## Timing

Fast UI transition:

`150–180ms`

Standard:

`200–260ms`

Large reveal:

`350–500ms`

Easing:

```text
cubic-bezier(0.2, 0.7, 0.2, 1)
```

## Recommended motion

- button hover: slight color change + -1px vertical movement
- nav underline: subtle width transition
- cards: tiny lift, 1–2px
- chart entrance: opacity + small vertical reveal
- sections: optional fade-up

## Avoid

- perpetual animations
- bouncing cards
- huge parallax effects
- flashy page transitions
- unnecessary hover transformations

Respect `prefers-reduced-motion`.

---

# 24. RESPONSIVE DESIGN

The design must not simply shrink the desktop version.

## Desktop >= 1200px

Use full editorial composition.

Hero:

- two columns
- product visual prominent
- large typography
- metrics horizontal

## Tablet 768–1199px

- reduce hero size
- maintain two-column composition where possible
- reduce navigation density
- feature layout can become 2 + 1
- reduce side padding

## Mobile <= 767px

Use a single-column editorial flow.

Order:

1. navigation
2. eyebrow
3. hero headline
4. supporting copy
5. primary CTA
6. secondary CTA
7. phone / product visual
8. trust metrics
9. features

Hero typography:

```text
46–60px
```

Navigation:

- brand left
- menu trigger right
- CTA optional inside menu

Do not let the mobile hero become excessively tall.

---

# 25. MOBILE SPACING

Horizontal padding:

```text
16–24px
```

Section spacing:

```text
56–80px
```

Cards:

```text
16–20px padding
```

Images:

Use large but controlled media blocks.

Avoid tiny screenshots that become unreadable.

---

# 26. ACCESSIBILITY

Maintain or improve accessibility during redesign.

Requirements:

- sufficient text contrast
- visible keyboard focus states
- semantic headings
- accessible buttons
- accessible form labels
- alt text for informative imagery
- decorative imagery marked appropriately
- no information conveyed by color alone
- touch targets approximately 44px or larger where practical

Do not sacrifice accessibility for visual matching.

---

# 27. UX STATES

Every existing screen that has these states must receive a visual treatment consistent with the theme.

## Loading

Use:

- soft skeleton blocks
- low-contrast shimmer only if necessary
- warm-gray background

Avoid animated rainbow skeletons.

## Empty state

Use:

- large serif heading
- short explanation
- one relevant CTA
- minimal line illustration or photography where helpful

Example:

```text
No meals logged yet.
Start your day by adding your first meal.

[ Add a meal → ]
```

## Error state

Keep calm and factual.

Example:

```text
We couldn't load your progress.
Please try again.

[ Try again ]
```

Avoid alarming red-heavy screens.

---

# 28. LANDING PAGE SECTION ORDER

The landing page should generally follow this structure:

### Section 01 — Navigation

Minimal editorial header.

### Section 02 — Hero

Headline + copy + CTAs + fitness product visual.

### Section 03 — Trust metrics

Compact factual metrics.

### Section 04 — Features

Three editorial feature columns.

### Section 05 — Meal tracking

Large image / UI composition explaining meal logging.

### Section 06 — Progress analytics

Dashboard / charts + concise editorial copy.

### Section 07 — Goals / consistency

Target / streak / habit-oriented feature.

### Section 08 — CTA

Large calm closing statement.

### Section 09 — Footer

Minimal footer with structured links.

---

# 29. CTA SECTION

Use a strong but restrained closing section.

Suggested composition:

```text
Ready to build a healthier routine?

Track your food. Understand your progress.
Stay consistent.

[ Get Started → ]
```

Background options:

- deep green with cream text, OR
- warm cream with charcoal text

If green background is used, keep the entire section visually simple.

No gradient.

---

# 30. FOOTER

Footer should be quiet.

Suggested layout:

```text
Fittrack

Product     Company     Resources     Legal

Features    About       Blog          Privacy
Progress    Contact     Help          Terms
Goals       Careers     Docs
```

Use thin top divider.

Typography should be small but readable.

---

# 31. VISUAL HIERARCHY RULES

Every page should answer these questions in order:

1. What is this page?
2. What is the most important information?
3. What can I do next?
4. What supporting information is available?

Use visual hierarchy rather than cards and colors to communicate priority.

A good hierarchy should be achievable using:

- typography
- whitespace
- alignment
- divider lines
- restrained color
- scale

---

# 32. EDITORIAL ASYMMETRY

Do not center everything.

Preferred composition:

```text
Text-heavy left side
        +
Product imagery offset to the right
```

Other acceptable compositions:

- image extends beyond grid
- chart slightly overlaps panel
- large headline aligned to one edge
- feature grid begins lower than headline
- photography cropped asymmetrically

The asymmetry should still feel intentional and mathematically aligned.

---

# 33. IMAGE + UI COMPOSITION

For prominent product visuals, use a layered composition:

```text
Background photography
        ↓
Phone UI
        ↓
Analytics card
        ↓
Small supporting detail
```

Layering should be subtle.

Do not create excessive floating cards.

Maximum recommended prominent layers: **3–4**.

---

# 34. VISUAL BRAND CHARACTER

The final design should resemble the following mental model:

**A premium fitness journal became a modern digital product.**

It should not resemble:

- generic gym app
- generic SaaS dashboard
- AI startup landing page
- gaming interface
- cryptocurrency dashboard
- futuristic health-tech concept

---

# 35. COMPONENT REUSE

Before creating a new visual component:

1. inspect existing components
2. reuse existing functionality
3. add a visual variant where possible
4. avoid duplicate business logic
5. centralize design tokens

Prefer reusable UI primitives:

```text
Button
Card
SectionHeader
Metric
Divider
IconButton
Input
Badge
ProgressRing
ChartContainer
MealRow
StatBlock
```

These components should be presentation-focused and receive existing data as props.

---

# 36. DESIGN TOKENS RECOMMENDED IMPLEMENTATION

If the project uses CSS variables, introduce a token layer similar to:

```css
:root {
  --bg: #F7F5EF;
  --surface: #FBFAF6;
  --surface-muted: #EFEEE7;

  --text: #171917;
  --text-soft: #565A55;
  --text-muted: #777B74;

  --border: #D9D8D0;
  --border-light: #E7E5DE;

  --brand: #16563F;
  --brand-dark: #0F4633;
  --brand-soft: #DCE7DD;

  --success: #16563F;
  --warning: #7C5A22;
  --error: #9A3D34;

  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-xl: 16px;

  --shadow-soft: 0 8px 24px rgba(23, 25, 23, 0.05);
  --shadow-float: 0 24px 60px rgba(23, 25, 23, 0.10);
}
```

Adapt naming to the current project rather than replacing an existing token architecture unnecessarily.

---

# 37. DARK MODE

If the existing app already supports dark mode, preserve it.

Do not create a completely unrelated dark theme.

Dark mode should invert the same visual system:

```text
Background:      #141614
Surface:         #1B1E1A
Surface muted:   #242823
Text:            #F4F2EA
Text soft:       #C6C9C2
Border:          #343933
Brand:           #75A88A
Brand dark:      #5C9473
```

Maintain the same editorial hierarchy.

Do not use neon green.

---

# 38. COPY / CONTENT STYLE

UI copy should be:

- concise
- human
- calm
- direct
- encouraging
- factual

Prefer:

```text
Track your calories.
```

instead of:

```text
Unlock the ultimate AI-powered nutrition experience!
```

Prefer:

```text
You're 350 kcal away from today's goal.
```

instead of:

```text
Amazing! You're absolutely crushing your health journey! 🔥🔥🔥
```

The product should motivate through clarity, not hype.

---

# 39. MICROCOPY STYLE

Use natural labels:

- Add meal
- Log food
- View progress
- Update goal
- See details
- View all
- Learn more
- Continue
- Save changes

Avoid verbose button labels.

---

# 40. IMPLEMENTATION WORKFLOW FOR THE MODEL

Before changing code:

### Step 1 — Analyze

Inspect the existing project structure and identify:

- app entry
- routing
- global styles
- design system
- reusable components
- existing layouts
- page-level components
- state management
- API integration boundaries
- responsive behavior

### Step 2 — Map

Map every visible screen into the new visual system.

Example:

```text
Existing Dashboard
→ Editorial Dashboard Shell

Existing Calorie Card
→ Calorie Summary Component

Existing Meal List
→ Editorial Meal List

Existing Progress Page
→ Analytics Editorial Page
```

### Step 3 — Tokenize

Implement or extend global design tokens before styling every component independently.

### Step 4 — Rebuild shell

Update:

- page background
- typography
- navigation
- container widths
- grid
- spacing

### Step 5 — Redesign reusable components

Update buttons, cards, inputs, metrics, lists, charts, and navigation first.

### Step 6 — Redesign pages

Apply the system consistently page by page.

### Step 7 — Responsive pass

Check desktop, tablet, and mobile independently.

### Step 8 — Interaction pass

Add subtle hover/focus/active transitions.

### Step 9 — Regression check

Verify that every original interaction and data flow still works.

---

# 41. STRICT DO-NOT-TOUCH LIST

Unless explicitly required for a visual bug, do NOT modify:

```text
API endpoints
Database
Models
Schemas
Authentication
Authorization
JWT handling
Sessions
Business calculations
Calorie formulas
Macro formulas
Workout calculations
Recommendation algorithms
API payload shapes
Redux actions
Redux reducers
Context logic
Service classes
Repository logic
Validation rules
Route semantics
Backend architecture
Third-party integrations
```

If a UI change appears to require changing these, find a presentation-layer solution first.

---

# 42. ACCEPTANCE CRITERIA

The redesign is successful when:

### Visual

- warm editorial cream dominates the page
- charcoal typography is highly legible
- deep green is the primary accent
- serif headlines create editorial character
- sans-serif UI text remains clean
- dividers are thin and subtle
- whitespace is generous
- layout is asymmetrical but balanced
- imagery feels real and premium
- cards are restrained
- visual hierarchy is immediately obvious

### UX

- navigation is obvious
- CTAs are clear
- calorie information is immediately understandable
- meal logging is quick to scan
- progress is visually understandable
- mobile layouts remain usable
- keyboard focus states work

### Engineering

- existing functionality continues to work
- existing API integration remains unchanged
- no unnecessary business-logic refactor occurs
- responsive behavior does not regress
- component reuse is preserved/improved

---

# 43. FINAL VISUAL TEST

Before considering the redesign finished, compare the application against this checklist:

```text
[ ] Warm cream background
[ ] Deep charcoal typography
[ ] Muted deep-green accent
[ ] Editorial serif headings
[ ] Clean sans-serif UI
[ ] Thin dividers
[ ] Large negative space
[ ] Strong asymmetry
[ ] Restrained corner radii
[ ] Minimal shadows
[ ] No neon
[ ] No excessive gradients
[ ] No excessive glassmorphism
[ ] No futuristic AI visuals
[ ] Realistic fitness / food imagery
[ ] Premium product mockups
[ ] Subtle animations
[ ] Clear calorie hierarchy
[ ] Clear macro hierarchy
[ ] Clear progress hierarchy
[ ] Responsive mobile composition
[ ] Existing functionality untouched
```

---

# 44. ONE-SENTENCE DESIGN RULE

> **Make the fitness app feel like a beautifully designed health journal that happens to be a powerful digital product.**

The final UI should be **subtle, cool, premium, editorial, human, and highly intentional** — never flashy for the sake of looking modern.
