import { useState, useEffect } from "react";
import { auth, db } from "../../firebase";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
} from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";

export default function AuthPage() {
    const [isSignup, setIsSignup] = useState(false);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState("volunteer");
    const [extraInfo, setExtraInfo] = useState(""); // Skills for Volunteer, Cause for NGO Admin
    const [currentUser, setCurrentUser] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                const snap = await getDoc(doc(db, "users", user.uid));
                setCurrentUser(snap.exists() ? snap.data() : { email: user.email, uid: user.uid });
            } else {
                setCurrentUser(null);
            }
        });
        return () => unsubscribe();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        try {
            if (isSignup) {
                const res = await createUserWithEmailAndPassword(auth, email, password);
                await setDoc(doc(db, "users", res.user.uid), {
                    uid: res.user.uid,
                    name,
                    email,
                    role, // "volunteer" or "admin" (NGO Admin)
                    extraInfo,
                    totalApprovedHours: 0,
                });
            } else {
                await signInWithEmailAndPassword(auth, email, password);
            }
        } catch (err) {
            setError(err.message);
        }
    };

    if (currentUser) {
        return (
            <div style={{ maxWidth: "420px", padding: "20px", border: "1px solid #cbd5e1", borderRadius: "8px" }}>
                <h3>Welcome, {currentUser.name || currentUser.email}</h3>
                <p>
                    Role:{" "}
                    <strong>{currentUser.role === "admin" ? "NGO Admin" : "Volunteer"}</strong>
                </p>
                {currentUser.extraInfo && (
                    <p>{currentUser.role === "admin" ? "NGO Cause / Focus:" : "Skills:"} {currentUser.extraInfo}</p>
                )}
                {currentUser.role !== "admin" && (
                    <p>Verified Service Hours: <strong>{currentUser.totalApprovedHours || 0} hrs</strong></p>
                )}
                <button
                    onClick={() => signOut(auth)}
                    style={{ padding: "8px 16px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}
                >
                    Log Out
                </button>
            </div>
        );
    }

    return (
        <div style={{ maxWidth: "420px" }}>
            <h2>{isSignup ? "Create Account" : "Log In"}</h2>
            {error && <p style={{ color: "red" }}>{error}</p>}
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {isSignup && (
                    <>
                        <input
                            type="text"
                            placeholder={role === "admin" ? "NGO / Admin Name" : "Full Name"}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                            style={{ padding: "8px" }}
                        />
                        <select value={role} onChange={(e) => setRole(e.target.value)} style={{ padding: "8px" }}>
                            <option value="volunteer">Volunteer</option>
                            <option value="admin">NGO Admin</option>
                        </select>
                        <input
                            type="text"
                            placeholder={
                                role === "admin"
                                    ? "NGO Cause / Focus (e.g., Education, Environment)"
                                    : "Your Skills (e.g., Teaching, First Aid)"
                            }
                            value={extraInfo}
                            onChange={(e) => setExtraInfo(e.target.value)}
                            required
                            style={{ padding: "8px" }}
                        />
                    </>
                )}
                <input
                    type="email"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    style={{ padding: "8px" }}
                />
                <input
                    type="password"
                    placeholder="Password (min 6 chars)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    style={{ padding: "8px" }}
                />
                <button
                    type="submit"
                    style={{ padding: "10px", background: "#1e293b", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}
                >
                    {isSignup ? "Sign Up" : "Log In"}
                </button>
            </form>
            <p style={{ marginTop: "12px" }}>
                {isSignup ? "Already have an account?" : "Need an account?"}{" "}
                <button
                    onClick={() => setIsSignup(!isSignup)}
                    style={{ background: "none", border: "none", color: "#2563eb", cursor: "pointer", textDecoration: "underline" }}
                >
                    {isSignup ? "Log In" : "Sign Up"}
                </button>
            </p>
        </div>
    );
}