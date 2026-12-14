import { BrowserRouter, Routes, Route } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";

import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";

import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ProfilePage from "./pages/ProfilePage";
import RestaurantsPage from "./pages/RestaurantsPage";
import RestaurantDetailPage from "./pages/RestaurantDetailPage";
import MyReservationsPage from "./pages/MyReservationsPage";

import DashboardLayout from "./components/dashboard/DashboardLayout";
import OverviewPage from "./pages/dashboard/OverviewPage";
import DashboardPlaceholder from "./pages/dashboard/DashboardPlaceholder";
import CreateRestaurantPage from "./pages/dashboard/CreateRestaurantPage";
import RestaurantSettingsPage from "./pages/dashboard/RestaurantSettingsPage";
import TableManagementPage from "./pages/dashboard/TableManagementPage";
import AnalyticsPage from "./pages/dashboard/AnalyticsPage";
import ReservationsPage from "./pages/dashboard/ReservationsPage";
import MyWaitlistPage from "./pages/MyWaitlistPage";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/restaurants" element={<RestaurantsPage />} />
            <Route
              path="/restaurants/:restaurantId"
              element={<RestaurantDetailPage />}
            />

            <Route
              path="/reservations"
              element={
                <ProtectedRoute roles={["customer"]}>
                  <MyReservationsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/waitlist"
              element={
                <ProtectedRoute roles={["customer"]}>
                  <MyWaitlistPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute roles={["owner"]}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<OverviewPage />} />

              <Route path="create" element={<CreateRestaurantPage />} />

              <Route path="settings" element={<RestaurantSettingsPage />} />

              <Route path="tables" element={<TableManagementPage />} />

              <Route path="reservations" element={<ReservationsPage />} />

              <Route
                path="waitlist"
                element={<DashboardPlaceholder title="Waitlist" />}
              />

              <Route path="analytics" element={<AnalyticsPage />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
