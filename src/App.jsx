import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "rigby-study-buddy-state";

const defaultState = {
  buddyName: "Rigby",
  todayGoal: "Finish one deep-focus study session and review flashcards.",
  reminders: [
    { id: 1, text: "Math worksheet due tomorrow", time: "7:00 PM", done: false },
    { id: 2, text: "Drink water before next Pomodoro", time: "Now", done: true },
  ],
  flashcards: [
    {
      id: 1,
      question: "What is active recall?",
      answer: "Testing your memory by pulling information out without looking at notes.",
    },
    {
      id: 2,
      question: "Why use spaced repetition?",
      answer: "It helps you review right before forgetting, which improves long-term memory.",
    },
  ],
  sources: [
    {
      id: 1,
      type: "Text",
      title: "Biology chapter notes",
      content:
        "Cells produce energy through cellular respiration. Mitochondria are responsible for ATP production. Glucose is broken down to release stored energy.",
      summary:
        "Main idea: cells use cellular respiration to turn glucose into ATP, and mitochondria are the key organelles involved.",
    },
  ],
  chat: [
    {
      id: 1,
      speaker: "buddy",
      text: "Hi bestie. I am your Rigby study buddy. I can hype you up, summarize your notes, and remind you to rest.",
    },
  ],
};

const buddyMoods = [
  {
    title: "Zoomed-In Rigby",
    quote: "Tiny chaos. Maximum motivation.",
    face: "(=^･o･^=)",
  },
  {
    title: "Bleppy Rigby",
    quote: "Tongue out means we lock in for 25 minutes.",
    face: "(=^-ω-^=)",
  },
  {
    title: "Double Rigby",
    quote: "Two cats. Double productivity.",
    face: "(=^･^=) (=^･^=)",
  },
];

const ideas = [
  "Mood-based study playlists and ambient sounds.",
  "XP, streaks, and tiny rewards when you finish sessions.",
  "Auto-generated quiz mode from uploaded notes.",
  "Exam countdown widgets for each subject.",
  "Daily check-in with energy level and a realistic study plan.",
  "Focus room where the AI buddy gently blocks distractions.",
];

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : defaultState;
  } catch {
    return defaultState;
  }
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getMonthDays() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const leading = Array.from({ length: firstDay.getDay() }, (_, index) => ({
    key: `lead-${index}`,
    value: "",
  }));
  const days = Array.from({ length: lastDay.getDate() }, (_, index) => ({
    key: `day-${index + 1}`,
    value: index + 1,
  }));
  return { year, month, days: [...leading, ...days] };
}

function summarizeContent(source) {
  if (!source.content?.trim()) {
    return `This ${source.type.toLowerCase()} source was added to your library. Add a description or notes so the AI summary can become more specific.`;
  }

  const sentences = source.content
    .split(/[.!?]/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  const first = sentences[0] ?? "";
  const second = sentences[1] ?? "";
  return `Summary: ${first}${second ? `. Key support: ${second}.` : "."}`;
}

function getBuddyReply(message) {
  const lower = message.toLowerCase();

  if (lower.includes("stress") || lower.includes("overwhelmed")) {
    return "Okay, paws on the floor. Pick one tiny next step and I will help you finish just that.";
  }
  if (lower.includes("summary") || lower.includes("notes")) {
    return "Drop a source into the library, then press summarize. I will turn it into cleaner study notes for you.";
  }
  if (lower.includes("timer") || lower.includes("pomodoro")) {
    return "Let us do one 25-minute sprint, then a 5-minute cat stretch break.";
  }
  if (lower.includes("flashcard")) {
    return "Make the front a question, make the back short, and keep each card focused on one idea.";
  }

  return "You are doing better than you think. Want to focus, review, or get a quick pep talk?";
}

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    return false;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1;
  utterance.pitch = 1.1;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
  return true;
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [message, setMessage] = useState("");
  const [newReminder, setNewReminder] = useState("");
  const [newReminderTime, setNewReminderTime] = useState("");
  const [pomodoroSeconds, setPomodoroSeconds] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [focusMode, setFocusMode] = useState("Focus");
  const [sourceForm, setSourceForm] = useState({
    type: "Text",
    title: "",
    content: "",
  });
  const [flashcardForm, setFlashcardForm] = useState({
    question: "",
    answer: "",
  });
  const [flippedCardId, setFlippedCardId] = useState(null);
  const [moodIndex, setMoodIndex] = useState(0);
  const calendar = useMemo(getMonthDays, []);
  const today = new Date().getDate();

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setPomodoroSeconds((current) => {
        if (current <= 1) {
          window.clearInterval(timer);
          setIsRunning(false);
          setFocusMode((previous) => (previous === "Focus" ? "Break" : "Focus"));
          return focusMode === "Focus" ? 5 * 60 : 25 * 60;
        }
        return current - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [focusMode, isRunning]);

  const progress = Math.round(
    (state.reminders.filter((item) => item.done).length / Math.max(state.reminders.length, 1)) * 100,
  );

  const formattedPomodoro = `${String(Math.floor(pomodoroSeconds / 60)).padStart(2, "0")}:${String(
    pomodoroSeconds % 60,
  ).padStart(2, "0")}`;

  function updateState(updater) {
    setState((current) => {
      const nextState = typeof updater === "function" ? updater(current) : updater;
      return nextState;
    });
  }

  function sendMessage(event) {
    event.preventDefault();
    if (!message.trim()) {
      return;
    }

    const nextMessage = {
      id: Date.now(),
      speaker: "user",
      text: message.trim(),
    };
    const reply = {
      id: Date.now() + 1,
      speaker: "buddy",
      text: getBuddyReply(message),
    };

    updateState((current) => ({
      ...current,
      chat: [...current.chat, nextMessage, reply],
    }));
    setMessage("");
  }

  function addReminder(event) {
    event.preventDefault();
    if (!newReminder.trim()) {
      return;
    }

    updateState((current) => ({
      ...current,
      reminders: [
        ...current.reminders,
        {
          id: Date.now(),
          text: newReminder.trim(),
          time: newReminderTime || "Anytime",
          done: false,
        },
      ],
    }));
    setNewReminder("");
    setNewReminderTime("");
  }

  function toggleReminder(id) {
    updateState((current) => ({
      ...current,
      reminders: current.reminders.map((reminder) =>
        reminder.id === id ? { ...reminder, done: !reminder.done } : reminder,
      ),
    }));
  }

  function addSource(event) {
    event.preventDefault();
    if (!sourceForm.title.trim()) {
      return;
    }

    const source = {
      id: Date.now(),
      ...sourceForm,
      summary: summarizeContent(sourceForm),
    };

    updateState((current) => ({
      ...current,
      sources: [source, ...current.sources],
    }));
    setSourceForm({ type: "Text", title: "", content: "" });
  }

  function addFlashcard(event) {
    event.preventDefault();
    if (!flashcardForm.question.trim() || !flashcardForm.answer.trim()) {
      return;
    }

    updateState((current) => ({
      ...current,
      flashcards: [
        {
          id: Date.now(),
          question: flashcardForm.question.trim(),
          answer: flashcardForm.answer.trim(),
        },
        ...current.flashcards,
      ],
    }));
    setFlashcardForm({ question: "", answer: "" });
  }

  const featuredBuddy = buddyMoods[moodIndex];

  return (
    <div className="page-shell">
      <div className="background-orb orb-a" />
      <div className="background-orb orb-b" />

      <header className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Rigby Cats Study Space</p>
          <h1>Study with a chaotic little AI buddy who actually helps.</h1>
          <p className="hero-text">
            A playful dashboard for focus sessions, reminders, note summaries, flashcards, and a cat-themed
            companion that cheers you on.
          </p>
          <div className="hero-actions">
            <button className="primary-button" onClick={() => setMoodIndex((moodIndex + 1) % buddyMoods.length)}>
              Change Rigby mood
            </button>
            <button className="ghost-button" onClick={() => speakText(state.todayGoal)}>
              Read today&apos;s goal aloud
            </button>
          </div>
        </div>

        <section className="buddy-card">
          <div className="buddy-sticker">{featuredBuddy.face}</div>
          <p className="buddy-name">{state.buddyName} the Study Buddy</p>
          <h2>{featuredBuddy.title}</h2>
          <p>{featuredBuddy.quote}</p>
          <div className="buddy-tip">
            <span>Today&apos;s mission</span>
            <strong>{state.todayGoal}</strong>
          </div>
        </section>
      </header>

      <main className="dashboard">
        <section className="panel panel-wide">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">AI Buddy</p>
              <h2>Chat with Rigby</h2>
            </div>
            <span className="pill">Prototype AI built in</span>
          </div>

          <div className="chat-feed">
            {state.chat.map((entry) => (
              <article key={entry.id} className={`chat-bubble ${entry.speaker}`}>
                <span>{entry.speaker === "buddy" ? state.buddyName : "You"}</span>
                <p>{entry.text}</p>
              </article>
            ))}
          </div>

          <form className="chat-form" onSubmit={sendMessage}>
            <input
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Ask for motivation, summaries, or study tips..."
            />
            <button type="submit" className="primary-button">
              Send
            </button>
          </form>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">Pomodoro</p>
              <h2>{focusMode} timer</h2>
            </div>
            <span className="pill">{isRunning ? "Running" : "Paused"}</span>
          </div>

          <div className="timer-display">{formattedPomodoro}</div>
          <div className="timer-actions">
            <button className="primary-button" onClick={() => setIsRunning((current) => !current)}>
              {isRunning ? "Pause" : "Start"}
            </button>
            <button
              className="ghost-button"
              onClick={() => {
                setIsRunning(false);
                setFocusMode("Focus");
                setPomodoroSeconds(25 * 60);
              }}
            >
              Reset
            </button>
          </div>
          <p className="muted">When focus ends, the timer switches into a 5-minute break.</p>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">Planner</p>
              <h2>Mini calendar</h2>
            </div>
          </div>

          <div className="calendar-grid calendar-labels">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          <div className="calendar-grid">
            {calendar.days.map((day) => (
              <div key={day.key} className={`calendar-day ${day.value === today ? "today" : ""}`}>
                {day.value}
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">Reminders</p>
              <h2>Things to remember</h2>
            </div>
            <span className="pill">{progress}% done</span>
          </div>

          <form className="stack-form" onSubmit={addReminder}>
            <input
              value={newReminder}
              onChange={(event) => setNewReminder(event.target.value)}
              placeholder="Add a reminder"
            />
            <input value={newReminderTime} onChange={(event) => setNewReminderTime(event.target.value)} placeholder="Time" />
            <button type="submit" className="primary-button">
              Add
            </button>
          </form>

          <div className="list-stack">
            {state.reminders.map((reminder) => (
              <button key={reminder.id} className={`list-item ${reminder.done ? "done" : ""}`} onClick={() => toggleReminder(reminder.id)}>
                <div>
                  <strong>{reminder.text}</strong>
                  <span>{reminder.time}</span>
                </div>
                <span>{reminder.done ? "Done" : "Tap to complete"}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="panel panel-wide">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">Source Library</p>
              <h2>Add notes, links, PDFs, and more</h2>
            </div>
            <span className="pill">NotebookLM-inspired</span>
          </div>

          <form className="source-form" onSubmit={addSource}>
            <select
              value={sourceForm.type}
              onChange={(event) => setSourceForm((current) => ({ ...current, type: event.target.value }))}
            >
              <option>Text</option>
              <option>Link</option>
              <option>YouTube</option>
              <option>Photo</option>
              <option>PDF</option>
              <option>Upload</option>
            </select>

            <input
              value={sourceForm.title}
              onChange={(event) => setSourceForm((current) => ({ ...current, title: event.target.value }))}
              placeholder="Source title"
            />

            <textarea
              value={sourceForm.content}
              onChange={(event) => setSourceForm((current) => ({ ...current, content: event.target.value }))}
              placeholder="Paste text, a link, YouTube notes, or a short description of the file..."
              rows="4"
            />

            <button type="submit" className="primary-button">
              Save source
            </button>
          </form>

          <div className="library-grid">
            {state.sources.map((source) => (
              <article key={source.id} className="source-card">
                <div className="source-header">
                  <span className="pill">{source.type}</span>
                  <strong>{source.title}</strong>
                </div>
                <p>{source.summary}</p>
                <div className="source-actions">
                  <button className="ghost-button" onClick={() => speakText(source.summary)}>
                    Generate audio
                  </button>
                  <button
                    className="ghost-button"
                    onClick={() =>
                      updateState((current) => ({
                        ...current,
                        chat: [
                          ...current.chat,
                          {
                            id: Date.now(),
                            speaker: "buddy",
                            text: `I turned "${source.title}" into bite-sized notes: ${source.summary}`,
                          },
                        ],
                      }))
                    }
                  >
                    Send to buddy
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="panel panel-wide">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">Flashcards</p>
              <h2>Make your own decks</h2>
            </div>
          </div>

          <form className="source-form" onSubmit={addFlashcard}>
            <input
              value={flashcardForm.question}
              onChange={(event) => setFlashcardForm((current) => ({ ...current, question: event.target.value }))}
              placeholder="Question"
            />
            <textarea
              value={flashcardForm.answer}
              onChange={(event) => setFlashcardForm((current) => ({ ...current, answer: event.target.value }))}
              placeholder="Answer"
              rows="3"
            />
            <button type="submit" className="primary-button">
              Create card
            </button>
          </form>

          <div className="flashcard-grid">
            {state.flashcards.map((card) => {
              const isFlipped = flippedCardId === card.id;
              return (
                <button key={card.id} className={`flashcard ${isFlipped ? "flipped" : ""}`} onClick={() => setFlippedCardId(isFlipped ? null : card.id)}>
                  <span>{isFlipped ? "Answer" : "Question"}</span>
                  <strong>{isFlipped ? card.answer : card.question}</strong>
                </button>
              );
            })}
          </div>
        </section>

        <section className="panel panel-wide">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">Extra Ideas</p>
              <h2>Things you could add next</h2>
            </div>
          </div>

          <div className="ideas-grid">
            {ideas.map((idea) => (
              <article key={idea} className="idea-card">
                <p>{idea}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
