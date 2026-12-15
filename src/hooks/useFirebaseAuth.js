import { useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInAnonymously,
  signOut,
} from "firebase/auth";
import { auth } from "../firebase";

export function useFirebaseAuth(isTicketPage) {
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [organizerAuthenticated, setOrganizerAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;

    // Подписываемся на изменения входа. Firebase вызывает эту функцию
    // при запуске приложения и после входа или выхода пользователя.
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!active) return;

      // На странице билета участнику достаточно временного анонимного входа.
      if (isTicketPage) {
        if (user) {
          setAuthReady(true);
          setAuthError("");
          return;
        }

        setAuthReady(false);
        signInAnonymously(auth).catch((error) => {
          console.error("Firebase anonymous sign-in failed:", error);
          if (active) setAuthError("Не удалось подключиться к Firebase.");
        });
        return;
      }

      // Анонимная сессия участника не должна открывать экран организатора.
      if (user?.isAnonymous) {
        setAuthReady(false);
        setOrganizerAuthenticated(false);

        signOut(auth).catch((error) => {
          console.error("Anonymous sign-out failed:", error);
          if (active) {
            setAuthError("Не удалось подготовить вход организатора.");
          }
        });
        return;
      }

      // Для главной страницы считаем организатора вошедшим,
      // только если Firebase сообщил о существующем пользователе.
      setAuthReady(true);
      setOrganizerAuthenticated(Boolean(user));
      if (user) setAuthError("");
    });

    // Отписываемся при уходе со страницы, чтобы слушатель не остался работать.
    return () => {
      active = false;
      unsubscribe();
    };
  }, [isTicketPage]);

  return {
    authReady,
    authError,
    setAuthError,
    organizerAuthenticated,
  };
}