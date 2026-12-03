import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyDnie9F6kA6qk7--SqF6P8civ6fRJFdcMk",
    authDomain: "vms-proj-17.firebaseapp.com",
    projectId: "vms-proj-17",
    storageBucket: "vms-proj-17.firebasestorage.app",
    messagingSenderId: "521254000309",
    appId: "1:521254000309:web:8ab0cae3e3249d0f0e10fc",
    measurementId: "G-2X5ME73R4D"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);