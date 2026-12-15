import { useFirebaseAuth } from "./hooks/useFirebaseAuth";
import { useTicket } from "./hooks/useTicket";
import { useSecretSantaDraw } from "./hooks/useSecretSantaDraw";
import { useOrganizerLogin } from "./hooks/useOrganizerLogin";
import { useState } from "react";

import "./App.css";
import santaHat from "./assets/santa-hat.png";
import giftBox from "./assets/gift-box.png";


// У личной ссылки есть номер билета и имя дарителя.
// Номер нужен, чтобы найти результат в Firebase.
// Имя используется только в приветствии и само по себе ничего не подтверждает.
const ticketId = new URLSearchParams(window.location.search).get("ticket");
const giverName = new URLSearchParams(window.location.search).get("name") ?? "";

function App() {
  // Состояние экранов, авторизации, формы жеребьёвки и сообщений пользователю.
  const [names, setNames] = useState(["", ""]);
  const { authReady, authError, setAuthError, organizerAuthenticated } =
    useFirebaseAuth(Boolean(ticketId));
  const {
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    signingIn,
    loginOrganizer,
  } = useOrganizerLogin(setAuthError);

  const { recipient, ticketMessage } = useTicket(ticketId, authReady);
  const { error, saving, links, copyMessage, submitGame, copyLink } =
    useSecretSantaDraw({
      names,
      authReady,
      organizerAuthenticated,
    });

  // Обработчики редактирования списка участников организатором.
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

  // Эта проверка управляет интерфейсом; право записи окончательно проверяют Rules Firestore.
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
                type={showPassword ? "text" : "password"}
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
                {copyMessage?.url === url && (
                  <p
                    className="firebase-status"
                    role="status"
                  >
                    {copyMessage.text}
                  </p>
                )}
              </div>
            ))}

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
