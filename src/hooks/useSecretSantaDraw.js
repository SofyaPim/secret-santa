import { useState } from "react";
import { doc, writeBatch } from "firebase/firestore";
import { auth, db } from "../firebase";

// Web Crypto выдаёт 32-битное случайное число.
// Типизированный массив нужен методу getRandomValues для записи этого числа.
function randomIndex(max) {
  const range = 0x100000000;
  const limit = range - (range % max);
  const value = new Uint32Array(1);

  do {
    crypto.getRandomValues(value);
  } while (value[0] >= limit);

  return value[0] % max;
}

// Перемешивает копию списка и возвращает её, если никто не получил себя.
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

// Добавляет в адрес ID билета и имя для приветствия участника.
function makeTicketUrl(id, name) {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("ticket", id);
  url.searchParams.set("name", name);
  return url.toString();
}

export function useSecretSantaDraw({
  names,
  authReady,
  organizerAuthenticated,
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [links, setLinks] = useState([]);
  const [copyMessage, setCopyMessage] = useState(null);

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
      setCopyMessage({ url, text: "Ссылка скопирована." });
    } catch (copyError) {
      console.error("Failed to copy ticket link:", copyError);
      setCopyMessage({
        url,
        text: "Не удалось скопировать. Выделите ссылку и нажмите Ctrl+C.",
      });
    }
  }

  return { error, saving, links, copyMessage, submitGame, copyLink };
}
