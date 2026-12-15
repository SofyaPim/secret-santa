import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

export function useTicket(ticketId, authReady) {
  const [recipient, setRecipient] = useState("");
  const [ticketMessage, setTicketMessage] = useState("Загружаем результат...");

  useEffect(() => {
    // Читаем билет, только если ссылка содержит его ID,
    // а Firebase уже завершил настройку входа.
    if (!ticketId || !authReady) return;

    let active = true;

    // doc и getDoc — методы Firestore: выбираем один документ
    // и запрашиваем его по ID из личной ссылки.
    getDoc(doc(db, "tickets", ticketId))
      .then((snapshot) => {
        // Не обновляем страницу, если запрос завершился после ухода с неё.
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

    // При уходе со страницы помечаем запрос как неактуальный.
    return () => {
      active = false;
    };
  }, [ticketId, authReady]);

  return { recipient, ticketMessage };
}