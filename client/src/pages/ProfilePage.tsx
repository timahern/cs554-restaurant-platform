import { useState, FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import * as authApi from "../api/auth";

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [lastName, setLastName] = useState(user?.lastName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!user) return null;

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const updatedUser = await authApi.updateProfile({
        firstName,
        lastName,
        phone: phone || undefined,
      });
      updateUser(updatedUser);
      setEditing(false);
      setMessage("Profile updated successfully");
    } catch (err: any) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.errors?.[0]?.msg ||
          "Failed to update profile"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match");
      return;
    }

    setSubmitting(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setChangingPassword(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setMessage("Password changed successfully");
    } catch (err: any) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.errors?.[0]?.msg ||
          "Failed to change password"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const cancelEdit = () => {
    setEditing(false);
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setPhone(user.phone || "");
    setError("");
  };

  return (
    <div className="profile-page">
      <h1>My Profile</h1>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {!editing ? (
        <div className="profile-card">
          <div className="profile-field">
            <span className="label">Name</span>
            <span className="value">
              {user.firstName} {user.lastName}
            </span>
          </div>
          <div className="profile-field">
            <span className="label">Email</span>
            <span className="value">{user.email}</span>
          </div>
          <div className="profile-field">
            <span className="label">Role</span>
            <span className="value role-badge">
              {user.role === "owner" ? "Restaurant Owner" : "Customer"}
            </span>
          </div>
          {user.phone && (
            <div className="profile-field">
              <span className="label">Phone</span>
              <span className="value">{user.phone}</span>
            </div>
          )}
          <div className="profile-field">
            <span className="label">Member since</span>
            <span className="value">
              {new Date(user.createdAt).toLocaleDateString()}
            </span>
          </div>
          <div className="profile-actions">
            <button onClick={() => setEditing(true)} className="btn btn-primary">
              Edit Profile
            </button>
            <button
              onClick={() => setChangingPassword(!changingPassword)}
              className="btn btn-outline"
            >
              Change Password
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleProfileSubmit} className="profile-card">
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="firstName">First Name</label>
              <input
                id="firstName"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="lastName">Last Name</label>
              <input
                id="lastName"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="phone">Phone</label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="555-0101"
            />
          </div>
          <div className="profile-actions">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : "Save Changes"}
            </button>
            <button type="button" onClick={cancelEdit} className="btn btn-outline">
              Cancel
            </button>
          </div>
        </form>
      )}

      {changingPassword && (
        <form onSubmit={handlePasswordSubmit} className="profile-card" style={{ marginTop: "1.5rem" }}>
          <h2>Change Password</h2>
          <div className="form-group">
            <label htmlFor="currentPassword">Current Password</label>
            <input
              id="currentPassword"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="newPassword">New Password</label>
            <input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <div className="form-group">
            <label htmlFor="confirmNewPassword">Confirm New Password</label>
            <input
              id="confirmNewPassword"
              type="password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              required
            />
          </div>
          <div className="profile-actions">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Updating..." : "Update Password"}
            </button>
            <button
              type="button"
              onClick={() => {
                setChangingPassword(false);
                setCurrentPassword("");
                setNewPassword("");
                setConfirmNewPassword("");
              }}
              className="btn btn-outline"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}