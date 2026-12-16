import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/the-girl-next-door/400.css";
import "./styles/app.css";
import "./styles/tasks.css";
import "./styles/calendar.css";
import App from "./App";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
