import { useState } from "react";
import { auth, db } from "../../firebase";
import {
    collection,
    addDoc,
    query,
    where,
    getDocs,
    doc,
    getDoc,
    updateDoc,
    increment,
} from "firebase/firestore";

export default function RegisterButton({ event, onRegistered }) {
    const [loading, setLoading] = useState(false);

    const handleRegister = async () => {
        const user = auth.currentUser;
        if (!user) {
            alert("Please log in first to register for a drive.");
            return;
        }

        if (event.spotsAvailable <= 0) {
            alert("Sorry, no spots are left for this drive.");
            return;
        }

        setLoading(true);
        try {
            // 1. Fetch all active registrations for this volunteer
            const regQuery = query(
                collection(db, "registrations"),
                where("userId", "==", user.uid)
            );
            const regSnap = await getDocs(regQuery);

            for (const regDoc of regSnap.docs) {
                const regData = regDoc.data();

                // Check duplicate registration for the exact same event
                if (regData.eventId === event.id) {
                    alert("You are already registered for this event!");
                    setLoading(false);
                    return;
                }

                // 2. Check schedule overlap on the same date (ignoring rejected registrations)
                if (
                    regData.status !== "rejected" &&
                    regData.date === event.date &&
                    event.startTime &&
                    event.endTime &&
                    regData.startTime &&
                    regData.endTime
                ) {
                    // Two time intervals overlap if: newStart < existingEnd AND newEnd > existingStart
                    if (event.startTime < regData.endTime && event.endTime > regData.startTime) {
                        alert(
                            `Schedule Conflict! You are already registered for "${regData.eventTitle}" on ${regData.date} (${regData.startTime} - ${regData.endTime}).`
                        );
                        setLoading(false);
                        return;
                    }
                }
            }

            // 3. Get volunteer's display name from users collection
            const userSnap = await getDoc(doc(db, "users", user.uid));
            const userName = userSnap.exists() ? userSnap.data().name : user.email;

            // 4. Save registration with schedule & hour details for MyEvents and Admin approval
            await addDoc(collection(db, "registrations"), {
                eventId: event.id,
                eventTitle: event.title,
                date: event.date,
                startTime: event.startTime || "09:00",
                endTime: event.endTime || "12:00",
                durationHours: Number(event.durationHours) || 2,
                userId: user.uid,
                userName,
                status: "registered", // Flow: "registered" -> "pending_approval" -> "approved" / "rejected"
                proofPhoto: "",
            });

            // 5. Deduct 1 spot from the event
            await updateDoc(doc(db, "events", event.id), {
                spotsAvailable: increment(-1),
            });

            alert("Successfully registered!");
            if (onRegistered) onRegistered();
        } catch (err) {
            alert("Error registering: " + err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <button
            onClick={handleRegister}
            disabled={loading || event.spotsAvailable <= 0}
            style={{
                padding: "8px 16px",
                background: event.spotsAvailable <= 0 ? "#94a3b8" : "#2563eb",
                color: "#fff",
                border: "none",
                borderRadius: "6px",
                cursor: event.spotsAvailable <= 0 ? "not-allowed" : "pointer",
            }}
        >
            {loading
                ? "Checking schedule..."
                : event.spotsAvailable <= 0
                    ? "Full"
                    : "Register as Volunteer"}
        </button>
    );
}