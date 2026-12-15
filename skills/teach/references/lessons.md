## Philosophy

Deep learning needs:

- **Knowledge**, captured from high-trust resources.
- **Skills**, acquired through active practice and feedback.
- **Wisdom**, gained by testing skills with practitioners or communities.

Never rely on parametric memory alone for lesson claims. Ground knowledge in `RESOURCES.md` and citations.

### Fluency vs Storage Strength

Fluency strength is in-the-moment recall. Storage strength is durable retention. Prefer storage strength. Use desirable difficulty:

- closed-book retrieval practice,
- spacing,
- interleaving,
- timed broad-coverage review,
- automaticity drills for low-level skills,
- deliberate practice against specific weaknesses.

Do not confuse familiarity, lesson completion, or assisted success with mastery.

## Lessons

A lesson is a self-contained HTML file in `./lessons/`, titled `NNNN-<dash-case-name>.html`.

Each lesson teaches exactly one graph node and declares:

- the target node id,
- the prerequisites it assumes,
- older nodes it exercises as load-bearing subskills,
- the prewritten mastery bar from `TOPIC-GRAPH.md`.

Structure lessons as 2-4 minimum-effective-dose cycles:

1. short explanation or one worked example,
2. active problem,
3. immediate feedback,
4. next active problem.

The learner should spend most of the lesson solving, not reading. For beginners, use direct instruction and worked examples before problems. For practiced nodes, use problem-first practice and explain on demand. End every lesson with a closed-book mastery check.

Lessons should be beautiful, short, mission-tied, and printable. Link to relevant lessons, references, and the primary trusted source. Remind the user to ask follow-up questions.

## Review And Quizzes

At session start, run `frontier`. If mastered nodes are due or overdue, open with a short interleaved warm-up capped at about five minutes. Review must be closed-book production, not re-reading.

Generate a broad timed quiz in `./quizzes/` when:

- every fifth session is starting, or
- six or more nodes are due.

Quizzes should sample across mastered nodes, interleave topics, and surface illusions of comprehension. Use `TEACH-RESULT` write-back just like lessons.
For a multi-node quiz, reserve one primary target, list every other assessed
node in `exercised`, and list every missed secondary node in both `missed` and
`exercised`. That one immutable result then projects evidence to the complete
quiz scope without inventing a composite node ID.

## Assets

Lessons and quizzes use reusable components in `./assets/`: stylesheets, quiz widgets, timers, result-line generators, simulators, diagram helpers, and scaffolding-fade widgets.

Reuse is the default. When a lesson needs reusable behavior, extract it to `assets/` rather than inlining future duplication. A shared stylesheet is the first component every workspace earns.

## Knowledge Frontier

Do not infer the next lesson from vibes. Compute it from `TOPIC-GRAPH.md`:

1. due reviews first,
2. broad quiz if the review queue is large or the fifth-session cadence hits,
3. unlocked frontier nodes whose prerequisites are mastered, using a parallel
   frontier node when the preferred path is blocked,
4. remediation for stalled nodes once no frontier node is unlocked and their
   `next_due` retry date has arrived,
5. `wait` until the earliest `next_retry` when every retryable node is still
   cooling down,
6. `complete` when the graph is empty or every node is mastered.

Stalled nodes deliberately rank below fresh frontier work: a just-failed
node needs spacing before re-teaching, and its locked dependents shrink
the frontier until remediation surfaces on its own. Practicing and stalled
nodes with a future `next_due` are cooling down and must not be selected until
that date; use the helper's `next_retry` value rather than teaching early.

When several frontier nodes are viable, prefer mission relevance, then nodes whose practice can exercise due older nodes as subskills.

Cross-topic questions like "what do I need to practice today?" are answered by `bun "<teach-dir>/scripts/teach-graph.mjs" scan`, which aggregates due reviews, stalls, and recommended next actions across every workspace under `~/brain/learning/`.

## Knowledge

Teach only the knowledge required for the target skill. Difficulty is the enemy during initial comprehension, so explanations should be short, concrete, and cited.

Use `RESOURCES.md` to track high-trust sources. If resources are missing for a claim, find them before producing the lesson or mark the gap. Only cite URLs you have opened this session.

## Skills

Skills are made durable through practice and feedback. Difficulty is the tool during practice.

Use:

- interactive HTML lessons,
- closed-book in-chat checks,
- timed mixed quizzes,
- real-world step lists,
- automaticity drills for low-level subskills,
- remediation lessons for missed subskills.

Feedback should be tight and immediate. For quizzes, keep answer choices format-balanced so length or formatting does not hint at the answer, and vary which position holds the correct answer so order does not hint at it either.

## Acquiring Wisdom

Wisdom comes from real-world use. If the user asks a question that requires practitioner judgment, answer as far as possible, then recommend a community, class, forum, coach, or practitioner feedback loop unless the user has opted out.

## Reference Documents

Create `./reference/*.html` when a compressed artifact will be revisited: syntax sheets, algorithms, flowcharts, routines, exercise libraries, or terminology. Lessons link to reference docs; reference docs are the durable compression layer.
