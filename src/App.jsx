import { useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc, writeBatch } from "firebase/firestore";
import "./App.css";
import { auth, db } from "./firebase";
import santaHat from "./assets/santa-hat.png";
import giftBox from "./assets/gift-box.png";

const ticketId = new URLSearchParams(window.location.search).get("ticket");
const giverName = new URLSearchParams(window.location.search).get("name") ?? "";

function randomIndex(max) {
  const range = 0x100000000;
  const limit = range - (range % max);
  const value = new Uint32Array(1);

  do {
    crypto.getRandomValues(value);
  } while (value[0] >= limit);

  return value[0] % max;
}

function createRecipients(participants) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const shuffled = [...participants];

    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const otherIndex = randomIndex(index + 1);
      [shuffled[index], shuffled[otherIndex]] = [
        shuffled[otherIndex],
        shuffled[index],
      ];
    }

    if (
      shuffled.every((recipient, index) => recipient !== participants[index])
    ) {
      return shuffled;
    }
  }

  return null;
}

function makeTicketUrl(id, name) {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("ticket", id);
  url.searchParams.set("name", name);
  return url.toString();
}

function App() {
  const [names, setNames] = useState(["", ""]);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [links, setLinks] = useState([]);
  const [copyMessage, setCopyMessage] = useState("");
  const [recipient, setRecipient] = useState("");
  const [ticketMessage, setTicketMessage] = useState("Загружаем результат...");
  const [organizerAuthenticated, setOrganizerAuthenticated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!active) return;

      if (ticketId) {
        if (user) {
          setAuthReady(true);
          setAuthError("");
          return;
        }

        setAuthReady(false);
        signInAnonymously(auth).catch((signInError) => {
          console.error("Firebase anonymous sign-in failed:", signInError);
          if (active) setAuthError("Не удалось подключиться к Firebase.");
        });
        return;
      }

      if (user?.isAnonymous) {
        setAuthReady(false);
        setOrganizerAuthenticated(false);
        signOut(auth).catch((signOutError) => {
          console.error("Anonymous sign-out failed:", signOutError);
          if (active) setAuthError("Не удалось подготовить вход организатора.");
        });
        return;
      }

      setAuthReady(true);
      setOrganizerAuthenticated(Boolean(user));
      if (user) setAuthError("");
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!ticketId || !authReady) return;

    let active = true;

    getDoc(doc(db, "tickets", ticketId))
      .then((snapshot) => {
        if (!active) return;

        if (!snapshot.exists()) {
          setTicketMessage("Билет не найден. Проверьте ссылку.");
          return;
        }

        const value = snapshot.data().recipient;

        if (typeof value !== "string" || value.length === 0) {
          setTicketMessage("В билете нет корректного результата.");
          return;
        }

        setRecipient(value);
      })
      .catch((readError) => {
        console.error("Failed to read Secret Santa ticket:", readError);
        if (active) {
          setTicketMessage(
            "Не удалось загрузить результат. Проверьте подключение.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [authReady]);

  function updateName(index, value) {
    setNames((current) =>
      current.map((name, nameIndex) => (nameIndex === index ? value : name)),
    );
  }

  function addParticipant() {
    setNames((current) => [...current, ""]);
  }

  function removeParticipant(index) {
    setNames((current) =>
      current.filter((_, nameIndex) => nameIndex !== index),
    );
  }

  async function submitGame(event) {
    event.preventDefault();
    setError("");

    const participants = names.map((name) => name.trim()).filter(Boolean);

    if (
      !authReady ||
      !organizerAuthenticated ||
      auth.currentUser?.isAnonymous
    ) {
      setError("Сначала войдите как организатор.");
      return;
    }

    if (participants.length < 2) {
      setError("Нужно добавить минимум двух участников.");
      return;
    }

    if (participants.length > 500) {
      setError("За одну жеребьёвку можно добавить не более 500 участников.");
      return;
    }

    if (participants.some((name) => name.length > 80)) {
      setError("Волшебное имя должно быть не длиннее 80 символов.");
      return;
    }

    const uniqueNames = new Set(participants.map((name) => name.toLowerCase()));

    if (uniqueNames.size !== participants.length) {
      setError("Каждое волшебное имя должно быть уникальным.");
      return;
    }

    const recipients = createRecipients(participants);

    if (!recipients) {
      setError("Не удалось создать распределение. Попробуйте ещё раз.");
      return;
    }

    setSaving(true);

    try {
      const batch = writeBatch(db);
      const newLinks = participants.map((name, index) => {
        const id = crypto.randomUUID();
        batch.set(doc(db, "tickets", id), {
          recipient: recipients[index],
        });

        return { name, url: makeTicketUrl(id, name) };
      });

      await batch.commit();
      setLinks(newLinks);
    } catch (saveError) {
      console.error("Failed to save Secret Santa draw:", saveError);
      setError("Не удалось сохранить жеребьёвку. Проверьте правила Firestore.");
    } finally {
      setSaving(false);
    }
  }

  async function copyLink(url) {
    try {
      await navigator.clipboard.writeText(url);
      setCopyMessage("Ссылка скопирована.");
    } catch (copyError) {
      console.error("Failed to copy ticket link:", copyError);
      setCopyMessage(
        "Не удалось скопировать. Выделите ссылку и нажмите Ctrl+C.",
      );
    }
  }
  async function loginOrganizer(event) {
    event.preventDefault();
    setAuthError("");
    setSigningIn(true);

    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword("");
      setShowPassword(false);
    } catch (loginError) {
      console.error("Organizer sign-in failed:", loginError);
      setAuthError("Не удалось войти. Проверьте email и пароль.");
    } finally {
      setSigningIn(false);
    }
  }
  if (ticketId) {
    return (
      <main className="app">
        <section className="panel">
          <img
            className="santa-hat"
            src={santaHat}
            alt=""
          />

          {authError ? (
            <p
              className="error"
              role="alert"
            >
              {authError}
            </p>
          ) : recipient ? (
            <>
              <p className="greeting">Привет, {giverName || "Даритель"}!</p>
              <p className="eyebrow result-brand">Ты теперь Тайный Санта</p>
              <p className="recipient-caption"> И твой одаряемый</p>
              <h1 className="recipient-name">{recipient}</h1>
              <img
                className="gift-box"
                src={giftBox}
                alt=""
              />
              <p className="subtitle">
                Запомни его имя хорошенько
                <br />
                <small>
                  Хотя, если уж совсем закрутишься, то по этой ссылке результат
                  можно открыть повторно.
                </small>
              </p>
            </>
          ) : (
            <>
              <p className="greeting">Привет, {giverName || "Даритель"}!</p>
              <p
                className="subtitle"
                role="status"
              >
                {ticketMessage}
              </p>
            </>
          )}
        </section>
      </main>
    );
  }
  if (!organizerAuthenticated) {
    return (
      <main className="app">
        <section className="panel">
          <img
            className="santa-hat"
            src={santaHat}
            alt=""
          />
          <p className="eyebrow">Тайный Санта</p>
          <h1>Вход организатора</h1>
          <p className="subtitle">Войдите, чтобы создать жеребьёвку.</p>

          {!authReady && (
            <p
              className="firebase-status"
              role="status"
            >
              Проверяем подключение...
            </p>
          )}

          {authError && (
            <p
              className="error"
              role="alert"
            >
              {authError}
            </p>
          )}

          <form
            className="login-form"
            onSubmit={loginOrganizer}
          >
            <label>
              Email
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <div>
  <label htmlFor="organizer-password">Пароль</label>
  <input
    id="organizer-password"
    type={showPassword ? 'text' : 'password'}
    autoComplete="current-password"
    value={password}
    onChange={(event) => setPassword(event.target.value)}
    required
  />
  <label className="password-visibility">
    <input
      type="checkbox"
      checked={showPassword}
      onChange={(event) => setShowPassword(event.target.checked)}
    />
    <span>Показать пароль</span>
  </label>
</div>
            <button
              className="primary-button"
              type="submit"
              disabled={!authReady || signingIn}
            >
              {signingIn ? "Входим..." : "Войти"}
            </button>
          </form>
        </section>
      </main>
    );
  }
  return (
    <main className="app">
      <section className="panel">
        <img
          className="santa-hat"
          src={santaHat}
          alt=""
        />
        <p className="eyebrow">Тайный Санта</p>
        <h1>Кто участвует?</h1>
        <p className="subtitle">
          Введите волшебные имена, включая своё. Настоящие имена не нужны.
        </p>

        <p
          className="firebase-status"
          role="status"
        >
          {authError ||
            (authReady ? "Firebase подключён" : "Подключаем Firebase...")}
        </p>

        <form onSubmit={submitGame}>
          <div className="participants">
            {names.map((name, index) => (
              <div
                className="participant-row"
                key={index}
              >
                <input
                  type="text"
                  value={name}
                  onChange={(event) => updateName(index, event.target.value)}
                  placeholder={`Участник ${index + 1}`}
                  aria-label={`Имя участника ${index + 1}`}
                />

                {names.length > 2 && (
                  <button
                    type="button"
                    className="remove-button"
                    onClick={() => removeParticipant(index)}
                    aria-label={`Удалить участника ${index + 1}`}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          {error && (
            <p
              className="error"
              role="alert"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            className="secondary-button"
            onClick={addParticipant}
            disabled={saving || links.length > 0}
          >
            + Добавить участника
          </button>

          <button
            type="submit"
            className="primary-button"
            disabled={!authReady || saving || links.length > 0}
          >
            {saving ? "Сохраняем жеребьёвку..." : "Подготовить игру"}
          </button>
        </form>

        {links.length > 0 && (
          <section className="links-section">
            <h2>Личные ссылки</h2>
            <p className="subtitle">
              Отправьте каждому только его ссылку в личном чате. Не публикуйте
              весь список.
            </p>

            {links.map(({ name, url }) => (
              <div
                className="link-card"
                key={name}
              >
                <h2 className="eyebrow result-brand">{name}</h2>
                <input
                  type="url"
                  value={url}
                  readOnly
                  aria-label={`Личная ссылка участника ${name}`}
                  onFocus={(event) => event.currentTarget.select()}
                />
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => copyLink(url)}
                >
                  Копировать ссылку
                </button>
              </div>
            ))}

            {copyMessage && (
              <p
                className="firebase-status"
                role="status"
              >
                {copyMessage}
              </p>
            )}
            <p className="subtitle">
              Не обновляйте эту страницу, пока не отправите все ссылки.
            </p>
          </section>
        )}
      </section>
    </main>
  );
}

export default App;
