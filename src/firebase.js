// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from 'firebase/auth'

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCrzymmJ94XYb3Yd16k-Lxqqz12njDsFFc",
  authDomain: "secretsanta-3f11d.firebaseapp.com",
  projectId: "secretsanta-3f11d",
  storageBucket: "secretsanta-3f11d.firebasestorage.app",
  messagingSenderId: "75817109560",
  appId: "1:75817109560:web:d4500b34c2dafc25467ecd",
  measurementId: "G-ZVYYYN18FF",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app)