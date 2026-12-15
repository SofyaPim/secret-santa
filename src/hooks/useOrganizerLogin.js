import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";

export function useOrganizerLogin(setAuthError) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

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

  return {
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    signingIn,
    loginOrganizer,
  };
}