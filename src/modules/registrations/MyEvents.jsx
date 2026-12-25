import { useState, useEffect } from "react";
import { auth, db } from "../../firebase";
import {
    collection,
    query,
    where,
    getDocs,
    doc,
    updateDoc,
    serverTimestamp,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";

export default function MyEvents() {
    const [user, setUser] = useState(null);
    const [myRegistrations, setMyRegistrations] = useState([]);
    const [verifiedHours, setVerifiedHours] = useState(0);
    const [uploadingId, setUploadingId] = useState(null);

    const loadData = async (uid) => {
        const q = query(collection(db, "registrations"), where("userId", "==", uid));
        const snap = await getDocs(q);
        const allRegs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

        const total = allRegs
            .filter((reg) => reg.status === "approved")
            .reduce((sum, reg) => sum + (Number(reg.durationHours) || 0), 0);

        setVerifiedHours(Number(total.toFixed(1)));
        setMyRegistrations(allRegs.filter((reg) => reg.status !== "approved"));
    };

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
            if (currentUser) {
                loadData(currentUser.uid);
            } else {
                setMyRegistrations([]);
                setVerifiedHours(0);
            }
        });
        return () => unsubscribe();
    }, []);

    const compressImageToBase64 = (file) =>
        new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement("canvas");
                    const maxWidth = 450;
                    const scale = Math.min(1, maxWidth / img.width);
                    canvas.width = img.width * scale;
                    canvas.height = img.height * scale;
                    const ctx = canvas.getContext("2d");
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL("image/jpeg", 0.65));
                };
                img.onerror = reject;
                img.src = event.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });

    // Step 1: Arrival Check-In
    const handleCheckIn = async (regId, file) => {
        if (!file || !user) return;
        setUploadingId(regId);
        try {
            const compressedBase64 = await compressImageToBase64(file);
            await updateDoc(doc(db, "registrations", regId), {
                checkInPhoto: compressedBase64,
                proofPhoto: compressedBase64,
                checkInTime: serverTimestamp(),
                checkInMillis: Date.now(),
                status: "checked_in",
            });
            alert("Checked In! Timer started. Remember to Check Out when leaving.");
            loadData(user.uid);
        } catch (err) {
            alert("Error checking in: " + err.message);
        } finally {
            setUploadingId(null);
        }
    };

    // Step 2: Departure Check-Out & Auto-Calculate Elapsed Hours
    const handleCheckOut = async (reg, file) => {
        if (!file || !user) return;
        setUploadingId(reg.id);
        try {
            const compressedBase64 = await compressImageToBase64(file);
            const checkInMs = reg.checkInMillis || Date.now();
            const elapsedHours = (Date.now() - checkInMs) / (1000 * 60 * 60);
            const calculatedHours = Math.max(0.1, Number(elapsedHours.toFixed(1)));

            await updateDoc(doc(db, "registrations", reg.id), {
                checkOutPhoto: compressedBase64,
                proofPhoto: compressedBase64,
                checkOutTime: serverTimestamp(),
                durationHours: calculatedHours,
                status: "pending_approval",
            });
            alert(`Checked Out! Logged ${calculatedHours} hrs. Sent to NGO Admin for verification.`);
            loadData(user.uid);
        } catch (err) {
            alert("Error checking out: " + err.message);
        } finally {
            setUploadingId(null);
        }
    };

    if (!user) {
        return <p>Please log in as a Volunteer to view your registered drives and service hours.</p>;
    }

    let badge = "Community Starter";
    let nextGoal = `${Math.max(0, 5 - verifiedHours).toFixed(1)} hrs to Bronze`;
    if (verifiedHours >= 20) {
        badge = "Gold Impact Leader";
        nextGoal = "Max Tier Reached!";
    } else if (verifiedHours >= 10) {
        badge = "Silver Changemaker";
        nextGoal = `${(20 - verifiedHours).toFixed(1)} hrs to Gold`;
    } else if (verifiedHours >= 5) {
        badge = "Bronze Volunteer";
        nextGoal = `${(10 - verifiedHours).toFixed(1)} hrs to Silver`;
    }

    return (
        <div style={{ display: "grid", gap: "20px", maxWidth: "700px" }}>
            <div style={{ padding: "18px", border: "1px solid #cbd5e1", borderRadius: "8px", background: "#f8fafc" }}>
                <h3 style={{ margin: "0 0 8px" }}>My Volunteer Impact</h3>
                <p style={{ margin: "0 0 6px" }}>
                    Verified Service Hours: <strong>{verifiedHours} hrs</strong>
                </p>
                <p style={{ margin: 0 }}>
                    Current Reward Tier:{" "}
                    <span style={{ background: "#0284c7", color: "#fff", padding: "3px 10px", borderRadius: "12px", fontWeight: "bold", fontSize: "0.9rem" }}>
                        {badge}
                    </span>{" "}
                    <span style={{ color: "#64748b", fontSize: "0.85rem" }}>({nextGoal})</span>
                </p>
            </div>

            <h3>My Registered Drives</h3>
            {myRegistrations.length === 0 ? (
                <p>No active or pending volunteer drives right now.</p>
            ) : (
                myRegistrations.map((reg) => (
                    <div key={reg.id} style={{ padding: "16px", border: "1px solid #cbd5e1", borderRadius: "8px" }}>
                        <h4 style={{ margin: "0 0 6px" }}>{reg.eventTitle}</h4>
                        <p style={{ margin: "0 0 8px", fontSize: "0.9rem", color: "#475569" }}>
                            <strong>Date:</strong> {reg.date || "TBD"} | <strong>Scheduled:</strong> {reg.startTime || "09:00"} – {reg.endTime || "12:00"} |{" "}
                            <strong>Logged Duration:</strong> {reg.durationHours || 0} hrs
                        </p>
                        <p style={{ margin: "0 0 10px" }}>
                            <strong>Status:</strong>{" "}
                            <span
                                style={{
                                    fontWeight: "bold",
                                    color:
                                        reg.status === "pending_approval"
                                            ? "#d97706"
                                            : reg.status === "checked_in"
                                                ? "#16a34a"
                                                : reg.status === "rejected"
                                                    ? "#dc2626"
                                                    : "#2563eb",
                                }}
                            >
                                {reg.status.replace("_", " ").toUpperCase()}
                            </span>
                        </p>

                        {(reg.checkInPhoto || reg.checkOutPhoto) && (
                            <div style={{ display: "flex", gap: "12px", marginBottom: "12px" }}>
                                {reg.checkInPhoto && (
                                    <div>
                                        <p style={{ margin: "0 0 4px", fontSize: "0.8rem", color: "#475569" }}>Arrival Proof:</p>
                                        <img
                                            src={reg.checkInPhoto}
                                            alt="Check-in proof"
                                            style={{ width: "140px", height: "95px", objectFit: "cover", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                                        />
                                    </div>
                                )}
                                {reg.checkOutPhoto && (
                                    <div>
                                        <p style={{ margin: "0 0 4px", fontSize: "0.8rem", color: "#475569" }}>Departure Proof:</p>
                                        <img
                                            src={reg.checkOutPhoto}
                                            alt="Check-out proof"
                                            style={{ width: "140px", height: "95px", objectFit: "cover", borderRadius: "6px", border: "1px solid #cbd5e1" }}
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        {(reg.status === "registered" || reg.status === "rejected") && (
                            <label style={{ display: "inline-block", padding: "8px 14px", background: "#16a34a", color: "#fff", borderRadius: "6px", cursor: "pointer", fontSize: "0.9rem" }}>
                                {uploadingId === reg.id ? "Checking In..." : "1. Check In (Upload Arrival Photo)"}
                                <input
                                    type="file"
                                    accept="image/*"
                                    style={{ display: "none" }}
                                    disabled={uploadingId === reg.id}
                                    onChange={(e) => handleCheckIn(reg.id, e.target.files[0])}
                                />
                            </label>
                        )}

                        {reg.status === "checked_in" && (
                            <label style={{ display: "inline-block", padding: "8px 14px", background: "#0f172a", color: "#fff", borderRadius: "6px", cursor: "pointer", fontSize: "0.9rem" }}>
                                {uploadingId === reg.id ? "Checking Out..." : "2. Check Out & Submit Proof"}
                                <input
                                    type="file"
                                    accept="image/*"
                                    style={{ display: "none" }}
                                    disabled={uploadingId === reg.id}
                                    onChange={(e) => handleCheckOut(reg, e.target.files[0])}
                                />
                            </label>
                        )}

                        {reg.status === "pending_approval" && (
                            <span style={{ fontSize: "0.85rem", color: "#d97706", fontStyle: "italic" }}>
                                Submitted ({reg.durationHours} hrs) — Awaiting NGO Admin review
                            </span>
                        )}
                    </div>
                ))
            )}
        </div>
    );
}