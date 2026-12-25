import { useState, useEffect } from "react";
import { auth, db } from "../../firebase";
import {
    collection,
    getDocs,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    increment,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";

export default function AdminDashboard() {
    const [userRole, setUserRole] = useState(null);
    const [loadingRole, setLoadingRole] = useState(true);
    const [registrations, setRegistrations] = useState([]);
    const [processingId, setProcessingId] = useState(null);

    const fetchRegistrations = async () => {
        const snap = await getDocs(collection(db, "registrations"));
        setRegistrations(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    };

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                const snap = await getDoc(doc(db, "users", user.uid));
                setUserRole(snap.exists() ? snap.data().role : "volunteer");
            } else {
                setUserRole(null);
            }
            setLoadingRole(false);
        });
        fetchRegistrations();
        return () => unsubscribe();
    }, []);

    const handleDecision = async (reg, decision) => {
        setProcessingId(reg.id);
        try {
            await updateDoc(doc(db, "registrations", reg.id), {
                status: decision,
            });

            if (decision === "approved" && reg.status !== "approved") {
                const hoursToAdd = Number(reg.durationHours) || 2;
                await setDoc(
                    doc(db, "users", reg.userId),
                    {
                        uid: reg.userId,
                        name: reg.userName,
                        role: "volunteer",
                        totalApprovedHours: increment(hoursToAdd),
                    },
                    { merge: true }
                );
            }

            alert(
                decision === "approved"
                    ? `Approved! Added ${reg.durationHours || 2} verified hours to ${reg.userName}.`
                    : `Submission rejected. ${reg.userName} can re-upload proof.`
            );
            fetchRegistrations();
        } catch (err) {
            alert("Error updating status: " + err.message);
        } finally {
            setProcessingId(null);
        }
    };

    const handleDownloadCSV = () => {
        const headers = ["Volunteer Name", "Event Title", "Date", "Time Slot", "Hours", "Status"];
        const rows = registrations.map((r) => [
            `"${r.userName || ""}"`,
            `"${r.eventTitle || ""}"`,
            `"${r.date || ""}"`,
            `"${(r.startTime || "") + " - " + (r.endTime || "")}"`,
            r.durationHours || 2,
            `"${r.status || ""}"`,
        ]);

        const csvContent =
            "data:text/csv;charset=utf-8," +
            [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "community_pulse_volunteer_report.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    if (loadingRole) {
        return <p>Checking permissions...</p>;
    }

    if (userRole !== "admin") {
        return (
            <div style={{ padding: "18px", border: "1px solid #fecaca", background: "#fef2f2", borderRadius: "8px", maxWidth: "480px" }}>
                <h3 style={{ margin: "0 0 6px", color: "#dc2626" }}>Access Restricted</h3>
                <p style={{ margin: 0 }}>
                    Only accounts registered with the <strong>NGO Admin</strong> role can access attendance verification and participation reports.
                </p>
            </div>
        );
    }

    const totalApprovedHours = registrations
        .filter((r) => r.status === "approved")
        .reduce((sum, r) => sum + (Number(r.durationHours) || 2), 0);

    return (
        <div style={{ display: "grid", gap: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                <div>
                    <h2 style={{ margin: "0 0 4px" }}>NGO Admin Dashboard — Attendance & Impact</h2>
                    <p style={{ margin: 0, color: "#475569" }}>
                        Total Registrations: <strong>{registrations.length}</strong> | Total Approved Volunteer Hours: <strong>{totalApprovedHours} hrs</strong>
                    </p>
                </div>

                <button
                    onClick={handleDownloadCSV}
                    disabled={registrations.length === 0}
                    style={{
                        padding: "10px 16px",
                        background: "#0f172a",
                        color: "#fff",
                        border: "none",
                        borderRadius: "6px",
                        cursor: registrations.length === 0 ? "not-allowed" : "pointer",
                    }}
                >
                    Download Report (CSV)
                </button>
            </div>

            {registrations.length === 0 ? (
                <p>No volunteer registrations recorded yet.</p>
            ) : (
                <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                        <thead>
                            <tr style={{ background: "#f1f5f9", borderBottom: "2px solid #cbd5e1" }}>
                                <th style={{ padding: "10px" }}>Volunteer</th>
                                <th style={{ padding: "10px" }}>Drive & Schedule</th>
                                <th style={{ padding: "10px" }}>Hours</th>
                                <th style={{ padding: "10px" }}>Proof Photo</th>
                                <th style={{ padding: "10px" }}>Status</th>
                                <th style={{ padding: "10px" }}>Verification Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {registrations.map((reg) => (
                                <tr key={reg.id} style={{ borderBottom: "1px solid #e2e8f0" }}>
                                    <td style={{ padding: "10px" }}>{reg.userName}</td>
                                    <td style={{ padding: "10px" }}>
                                        <strong>{reg.eventTitle}</strong>
                                        <div style={{ fontSize: "0.85rem", color: "#475569" }}>
                                            {reg.date || "TBD"} ({reg.startTime || "09:00"} - {reg.endTime || "12:00"})
                                        </div>
                                    </td>
                                    <td style={{ padding: "10px" }}>{reg.durationHours || 2} hrs</td>
                                    <td style={{ padding: "10px" }}>
                                        {reg.proofPhoto ? (
                                            <img
                                                src={reg.proofPhoto}
                                                alt="Proof"
                                                style={{ width: "90px", height: "65px", objectFit: "cover", borderRadius: "4px", border: "1px solid #cbd5e1" }}
                                            />
                                        ) : (
                                            <span style={{ color: "#94a3b8", fontSize: "0.85rem" }}>No photo yet</span>
                                        )}
                                    </td>
                                    <td style={{ padding: "10px", textTransform: "uppercase", fontWeight: "bold", fontSize: "0.85rem" }}>
                                        {reg.status.replace("_", " ")}
                                    </td>
                                    <td style={{ padding: "10px" }}>
                                        {reg.status === "pending_approval" ? (
                                            <div style={{ display: "flex", gap: "8px" }}>
                                                <button
                                                    disabled={processingId === reg.id}
                                                    onClick={() => handleDecision(reg, "approved")}
                                                    style={{ padding: "6px 12px", background: "#059669", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
                                                >
                                                    Approve
                                                </button>
                                                <button
                                                    disabled={processingId === reg.id}
                                                    onClick={() => handleDecision(reg, "rejected")}
                                                    style={{ padding: "6px 12px", background: "#dc2626", color: "#fff", border: "none", borderRadius: "4px", cursor: "pointer" }}
                                                >
                                                    Reject
                                                </button>
                                            </div>
                                        ) : (
                                            <span style={{ color: "#64748b", fontSize: "0.85rem" }}>
                                                {reg.status === "approved" ? "Verified" : "Awaiting upload"}
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}