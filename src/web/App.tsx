import React from "react";
import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import { AssetBrowser } from "./pages/AssetBrowser.js";
import { RenderPreview } from "./pages/RenderPreview.js";
import { OutputLibrary } from "./pages/OutputLibrary.js";
import { Storyboards } from "./pages/Storyboards.js";

const navItems = [
  { path: "/", label: "Assets" },
  { path: "/preview", label: "Preview" },
  { path: "/outputs", label: "Outputs" },
  { path: "/storyboards", label: "Storyboards" },
];

const Nav: React.FC = () => {
  const location = useLocation();
  return (
    <nav
      style={{
        display: "flex",
        gap: 24,
        padding: "16px 24px",
        borderBottom: "1px solid #1a1a3e",
        alignItems: "center",
      }}
    >
      <span style={{ fontWeight: 700, fontSize: 18, color: "#FFDC47" }}>
        DTW Content Engine
      </span>
      <div style={{ display: "flex", gap: 16, marginLeft: 32 }}>
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            style={{
              color: location.pathname === item.path ? "#FFDC47" : "#888",
              fontWeight: location.pathname === item.path ? 600 : 400,
              fontSize: 14,
            }}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Nav />
      <main style={{ padding: 24 }}>
        <Routes>
          <Route path="/" element={<AssetBrowser />} />
          <Route path="/preview" element={<RenderPreview />} />
          <Route path="/outputs" element={<OutputLibrary />} />
          <Route path="/storyboards" element={<Storyboards />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
};
