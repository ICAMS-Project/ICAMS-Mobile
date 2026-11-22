export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
}

export interface VerifyOtpPayload {
  email: string;
  otp: string;
}

export interface User {
  id?: string;
  email: string;
  fullName?: string;
  role?: string;
  [key: string]: any;
}
