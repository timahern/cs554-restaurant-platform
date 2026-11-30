import api from "./client";
import {
  AuthResponse,
  LoginCredentials,
  RegisterCredentials,
  UpdateProfileData,
  ChangePasswordData,
  User,
} from "../types";

export const login = async (
  credentials: LoginCredentials
): Promise<AuthResponse> => {
  const { data } = await api.post<AuthResponse>("/auth/login", credentials);
  return data;
};

export const register = async (
  credentials: RegisterCredentials
): Promise<AuthResponse> => {
  const { data } = await api.post<AuthResponse>("/auth/register", credentials);
  return data;
};

export const logout = async (): Promise<void> => {
  await api.post("/auth/logout");
};

export const getCurrentUser = async (): Promise<User> => {
  const { data } = await api.get<{ user: User }>("/auth/me");
  return data.user;
};

export const updateProfile = async (
  profileData: UpdateProfileData
): Promise<User> => {
  const { data } = await api.put<{ user: User }>(
    "/users/profile",
    profileData
  );
  return data.user;
};

export const changePassword = async (
  passwordData: ChangePasswordData
): Promise<void> => {
  await api.put("/users/password", passwordData);
};