import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";

import {
  UnsavedChangesProvider,
} from "../context/UnsavedChangesContext";

export default function Layout() {
  return (
    <UnsavedChangesProvider>
      <div className="app">
        <Navbar />

        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </UnsavedChangesProvider>
  );
}