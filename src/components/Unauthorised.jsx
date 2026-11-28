import React from "react";

function Unauthorised() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
        backgroundColor: "#f9fafb",
        color: "#1f2937",
        textAlign: "center",
        fontFamily: "Inter, sans-serif",
        padding: "1rem",
      }}
    >
      <h1
        style={{
          fontSize: "6rem",
          fontWeight: "700",
          color: "#ef4444",
          marginBottom: "0.5rem",
        }}
      >
        403
      </h1>
      <h2
        style={{
          fontSize: "1.75rem",
          fontWeight: "600",
          marginBottom: "1rem",
        }}
      >
        Access Denied
      </h2>
      <p
        style={{
          fontSize: "1rem",
          color: "#6b7280",
          maxWidth: "400px",
          marginBottom: "2rem",
        }}
      >
        Sorry, you don’t have permission to view this page.
        <br /> If you think this is an error, please contact your administrator.
      </p>

      <button
        onClick={() => (window.location.href = "/")}
        style={{
          backgroundColor: "#3b82f6",
          color: "white",
          padding: "0.75rem 1.5rem",
          border: "none",
          borderRadius: "0.5rem",
          fontSize: "1rem",
          cursor: "pointer",
          transition: "background-color 0.3s ease",
        }}
        onMouseOver={(e) => (e.target.style.backgroundColor = "#2563eb")}
        onMouseOut={(e) => (e.target.style.backgroundColor = "#3b82f6")}
      >
        Go Home
      </button>
    </div>
  );
}

export default Unauthorised;
